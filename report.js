const fmt$ = n => n == null ? 'n/a' : '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: n < 1 ? 6 : 2 });
const fmtPct = n => n == null ? 'n/a' : (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
const icon = { high: '🔴', medium: '🟠', ok: '🟢' };

export function renderReport({ query, coin, market, move, mint, holders, flags, fetchedAt }) {
  const L = [];
  L.push(`# WhyMoved report — ${coin.name} (${coin.symbol.toUpperCase()})`);
  L.push('');
  L.push(`Query: \`${query}\` · Generated: ${fetchedAt} · Market data: CoinGecko API · Chain data: Solana RPC (read-only)`);
  L.push('');
  L.push('## What happened');
  L.push(`- **Verdict: ${move.label}**`);
  L.push(`- Price: ${fmt$(market?.current_price)} · 24h ${fmtPct(move.chg24)} · 7d ${fmtPct(move.chg7d)}`);
  L.push(`- Market cap: ${fmt$(market?.market_cap)} · 24h volume: ${fmt$(market?.total_volume)}`);
  if (move.volMultiple != null) L.push(`- Volume vs 30d median: **${move.volMultiple.toFixed(2)}×**`);
  if (move.movePercentile != null) L.push(`- Today's |move| sits at the **${move.movePercentile}th percentile** of this token's own 30d daily moves`);
  if (move.relStrength != null) L.push(`- Relative strength vs SOL (24h): ${fmtPct(move.relStrength)} (SOL itself: ${fmtPct(move.bench24)})`);
  L.push('');
  L.push('## Onchain risk check (Solana)');
  if (mint) {
    const uiSupply = Number(mint.supply) / 10 ** mint.decimals;
    L.push(`- Supply: ${uiSupply.toLocaleString('en-US', { maximumFractionDigits: 0 })} tokens (decimals ${mint.decimals})`);
    L.push(`- Mint authority: ${mint.mintAuthority ?? 'revoked'}`);
    L.push(`- Freeze authority: ${mint.freezeAuthority ?? 'revoked'}`);
  } else L.push('- Mint account could not be parsed via RPC (not an SPL mint, or RPC error).');
  if (holders?.accounts?.length) {
    L.push('- Largest accounts:');
    for (const a of holders.accounts.slice(0, 5)) L.push(`  - \`${a.address}\` — ${(a.share * 100).toFixed(2)}%`);
  } else if (mint) {
    L.push('- Holder concentration: unavailable this run (public RPC rate-limits the indexed largest-accounts call; set SOLANA_RPC_URL to a dedicated endpoint to enable it).');
  }
  L.push('');
  L.push('## Risk flags');
  for (const f of flags) L.push(`- ${icon[f.level]} ${f.text}`);
  L.push('');
  L.push('## Method & limits');
  L.push('Move attribution compares CoinGecko 24h/7d changes, volume vs its 30d median, the token\'s own daily-move distribution, and SOL as a market benchmark. Risk checks read the SPL mint account and largest token accounts directly from Solana RPC; pool accounts are counted as holders, so concentration is an upper bound. This report presents data and flags only — it is not financial advice and makes no buy/sell recommendation.');
  L.push('');
  L.push('Data: CoinGecko (https://www.coingecko.com) · Solana mainnet RPC. Built for the Superteam × CoinGecko "Long Tail" hackathon, AI Agents track.');
  return L.join('\n');
}
