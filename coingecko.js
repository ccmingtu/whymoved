// CoinGecko API client. Works keyless (rate-limited), with a Demo key, or with
// a Pro/Analyst key (pro-api root + x-cg-pro-api-key). Set COINGECKO_API_BASE
// to override the root. Key is read from COINGECKO_API_KEY env var and never
// logged or written to disk.
const KEY = process.env.COINGECKO_API_KEY;
const BASES = process.env.COINGECKO_API_BASE
  ? [process.env.COINGECKO_API_BASE]
  : KEY
    ? ['https://pro-api.coingecko.com/api/v3', 'https://api.coingecko.com/api/v3']
    : ['https://api.coingecko.com/api/v3'];

function headersFor(base) {
  const h = { accept: 'application/json' };
  if (KEY) h[base.includes('pro-api') ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = KEY;
  return h;
}

async function get(path) {
  let lastErr;
  for (const base of BASES) {
    const res = await fetch(base + path, { headers: headersFor(base) });
    if (res.ok) return res.json();
    const body = await res.text().catch(() => '');
    lastErr = new Error(`CoinGecko ${path} -> HTTP ${res.status} ${body.slice(0, 200)}`);
    if (res.status !== 400 && res.status !== 401 && res.status !== 403) throw lastErr;
  }
  throw lastErr;
}

// Resolve a Solana mint address to a CoinGecko coin id.
export async function coinByMint(mint) {
  try {
    const d = await get(`/coins/solana/contract/${mint}`);
    return { id: d.id, symbol: d.symbol, name: d.name };
  } catch {
    return null;
  }
}

export async function searchCoin(query) {
  const d = await get(`/search?query=${encodeURIComponent(query)}`);
  const hit = (d.coins || []).find(c => c.symbol?.toLowerCase() === query.toLowerCase()) || d.coins?.[0];
  return hit ? { id: hit.id, symbol: hit.symbol, name: hit.name } : null;
}

export async function markets(ids) {
  const d = await get(`/coins/markets?vs_currency=usd&ids=${ids.join(',')}&price_change_percentage=24h,7d,30d`);
  return d;
}

export async function marketChart(id, days = 30) {
  return get(`/coins/${id}/market_chart?vs_currency=usd&days=${days}`);
}

// Onchain (GeckoTerminal) token data: pools, liquidity, 24h activity.
export async function onchainToken(mint) {
  try {
    const d = await get(`/onchain/networks/solana/tokens/${mint}`);
    return d.data?.attributes || null;
  } catch {
    return null; // needs API key on some plans; degrade gracefully
  }
}
