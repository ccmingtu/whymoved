#!/usr/bin/env node
// WhyMoved CLI: node src/index.js <solana-mint-address | coin-symbol>
import { writeFileSync } from 'node:fs';
import { coinByMint, searchCoin, markets, marketChart, onchainToken } from './coingecko.js';
import { mintInfo, holderConcentration } from './solana.js';
import { analyzeMove, riskFlags } from './analyze.js';
import { renderReport } from './report.js';

const query = process.argv[2];
if (!query) { console.error('Usage: node src/index.js <solana-mint-address | coin-symbol>'); process.exit(1); }

const isMint = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(query);
const fetchedAt = new Date().toISOString();

let coin = isMint ? await coinByMint(query) : null;
if (!coin) coin = await searchCoin(query);
if (!coin) { console.error(`No CoinGecko coin found for "${query}".`); process.exit(1); }

const [mkt, chart] = await Promise.all([
  markets([coin.id, 'solana']),
  marketChart(coin.id, 30),
]);
const market = mkt.find(m => m.id === coin.id);
const benchmark = mkt.find(m => m.id === 'solana');

let mint = null, holders = null, onchain = null;
if (isMint) {
  [mint, holders, onchain] = await Promise.all([
    mintInfo(query).catch(() => null),
    holderConcentration(query).catch(() => null),
    onchainToken(query),
  ]);
}

const move = analyzeMove(chart, market, benchmark);
const flags = riskFlags({ mint, holders, market, onchain });
const report = renderReport({ query, coin, market, move, mint, holders, flags, fetchedAt });

console.log(report);
const out = `whymoved-${coin.symbol}-${Date.now()}.md`;
writeFileSync(out, report);
console.error(`\nReport saved to ${out}`);
