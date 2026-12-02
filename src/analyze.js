// Move attribution + risk flags. Pure functions over fetched data; every number
// in the output traces back to an API response, nothing is estimated silently.

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function analyzeMove(chart, market, benchmark) {
  const vols = (chart?.total_volumes || []).map(v => v[1]);
  const prices = (chart?.prices || []).map(p => p[1]);
  const lastVol = vols.at(-1) ?? null;
  const medVol = vols.length > 3 ? median(vols.slice(0, -1)) : null;
  const volMultiple = lastVol && medVol ? lastVol / medVol : null;

  const chg24 = market?.price_change_percentage_24h_in_currency ?? market?.price_change_percentage_24h ?? null;
  const chg7d = market?.price_change_percentage_7d_in_currency ?? null;
  const bench24 = benchmark?.price_change_percentage_24h_in_currency ?? benchmark?.price_change_percentage_24h ?? null;
  const relStrength = chg24 != null && bench24 != null ? chg24 - bench24 : null;

  // Where does today's move sit vs the token's own 30d daily moves?
  let movePercentile = null;
  if (prices.length > 10 && chg24 != null) {
    const daily = [];
    for (let i = 24; i < prices.length; i += 24) daily.push((prices[i] / prices[i - 24] - 1) * 100);
    if (daily.length > 5) {
      movePercentile = Math.round((daily.filter(d => Math.abs(d) <= Math.abs(chg24)).length / daily.length) * 100);
    }
  }

  let label = 'No unusual move detected';
  if (chg24 != null && volMultiple != null) {
    if (Math.abs(chg24) >= 10 && volMultiple >= 2) label = chg24 > 0 ? 'Volume-backed breakout' : 'Volume-backed sell-off';
    else if (Math.abs(chg24) >= 10 && volMultiple < 1.2) label = 'Thin-volume move (fragile)';
    else if (volMultiple >= 3) label = 'Volume spike without large price move (watch)';
  }
  if (relStrength != null && Math.abs(relStrength) < 3 && chg24 != null && Math.abs(chg24) >= 5) {
    label = 'Mostly following the broad market (SOL benchmark)';
  }

  return { chg24, chg7d, bench24, relStrength, volMultiple, movePercentile, label };
}

export function riskFlags({ mint, holders, market, onchain }) {
  const flags = [];
  if (mint?.mintAuthority) flags.push({ level: 'high', text: `Mint authority still active (${mint.mintAuthority}) — supply can be inflated.` });
  else if (mint) flags.push({ level: 'ok', text: 'Mint authority revoked — supply is fixed.' });
  if (mint?.freezeAuthority) flags.push({ level: 'medium', text: `Freeze authority active (${mint.freezeAuthority}) — holder accounts can be frozen.` });
  else if (mint) flags.push({ level: 'ok', text: 'Freeze authority revoked.' });

  if (holders) {
    const pct = (holders.top10Share * 100).toFixed(1);
    if (holders.top10Share > 0.5) flags.push({ level: 'high', text: `Top 10 accounts hold ${pct}% of supply (pool accounts included) — extreme concentration.` });
    else if (holders.top10Share > 0.3) flags.push({ level: 'medium', text: `Top 10 accounts hold ${pct}% of supply (pool accounts included).` });
    else flags.push({ level: 'ok', text: `Top 10 accounts hold ${pct}% of supply (pool accounts included).` });
  }

  const liq = onchain?.total_reserve_in_usd ? Number(onchain.total_reserve_in_usd) : null;
  const mcap = market?.market_cap ?? null;
  if (liq != null && mcap) {
    const ratio = liq / mcap;
    if (ratio < 0.02) flags.push({ level: 'high', text: `DEX liquidity $${Math.round(liq).toLocaleString()} is only ${(ratio * 100).toFixed(1)}% of market cap — exits will slip hard.` });
    else if (ratio < 0.05) flags.push({ level: 'medium', text: `DEX liquidity $${Math.round(liq).toLocaleString()} is ${(ratio * 100).toFixed(1)}% of market cap.` });
    else flags.push({ level: 'ok', text: `DEX liquidity $${Math.round(liq).toLocaleString()} (${(ratio * 100).toFixed(1)}% of market cap).` });
  }
  if (mcap != null && mcap < 1_000_000) flags.push({ level: 'medium', text: `Market cap $${Math.round(mcap).toLocaleString()} — micro-cap, manipulation is cheap.` });
  return flags;
}
