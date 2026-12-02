// Read-only Solana RPC checks. No keys, no transactions, public endpoints only.
const RPCS = [
  process.env.SOLANA_RPC_URL,
  'https://solana-rpc.publicnode.com',
  'https://api.mainnet-beta.solana.com',
].filter(Boolean);

async function rpc(method, params, { retries = 0 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    for (const url of RPCS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        });
        const d = await res.json();
        if (d.error) throw new Error(d.error.message || 'rpc error');
        return d.result;
      } catch (e) { lastErr = e; }
    }
    if (attempt < retries) await new Promise(r => setTimeout(r, 5000 * (attempt + 1)));
  }
  throw lastErr || new Error('all RPC endpoints failed');
}

// Parse an SPL mint account: authorities, supply, decimals.
export async function mintInfo(mint) {
  const r = await rpc('getAccountInfo', [mint, { encoding: 'jsonParsed' }]);
  const info = r?.value?.data?.parsed?.info;
  if (!info) return null;
  return {
    mintAuthority: info.mintAuthority ?? null,     // null = supply fixed
    freezeAuthority: info.freezeAuthority ?? null, // null = cannot freeze accounts
    supply: info.supply,
    decimals: info.decimals,
    isInitialized: info.isInitialized,
  };
}

// Top-10 holder concentration (excludes the mint itself; pool accounts included as-is).
export async function holderConcentration(mint) {
  const [largest, supply] = await Promise.all([
    rpc('getTokenLargestAccounts', [mint], { retries: 2 }),
    rpc('getTokenSupply', [mint], { retries: 2 }),
  ]);
  const total = Number(supply?.value?.uiAmount || 0);
  const accounts = (largest?.value || []).map(a => ({
    address: a.address,
    uiAmount: a.uiAmount,
    share: total > 0 ? a.uiAmount / total : 0,
  }));
  const top10Share = accounts.slice(0, 10).reduce((s, a) => s + a.share, 0);
  return { totalSupply: total, accounts, top10Share };
}
