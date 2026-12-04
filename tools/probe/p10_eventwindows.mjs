// Targeted hourly windows around events seen in CoinGecko 365d daily data, to test whether on-chain pool data (and the rule) sees them.
import {cg,save,ASSETS,stats} from './lib.mjs';
const mint=Object.fromEntries(ASSETS.map(a=>[a[0],a[1]]));
const W=[
 ['USDe','FXPopoKVLHeXonysHMEonZZJ4nsUdFqr4RpFuAvLUvFB','2026-02-20','usde_feb'],
 ['USDe','5p58XYzEUuvceAb4momaQ943rTPLgigdBXtJNdnZTDJ9','2026-02-20','usde_feb'],
 ['PYUSD','9tXiuRRw7kbejLhZXtxDxYs2REe43uH2e7k1kocgdM9B','2026-02-20','usde_feb'],
 ['USDC','BZtgQEyS6eXUXicYPHecYQ7PybqodXQMvkjUbP4R8mUU','2026-02-27','usdc_feb'],
 ['cbBTC','HxA6SKW5qA4o12fjVgTpXdq2YnZ5Zv1s7SB4FFomsyLM','2026-06-16','cbbtc_jun'],
 ['cbBTC','CeaZcxBNLpJWtxzt58qQmfMBtJY8pQLvursXTJYGQpbN','2026-06-16','cbbtc_jun'],
 ['mSOL','HcjZvfeSNJbNkfLD4eEcRBr96AD3w1GpmMppaeRZf7ur','2026-07-05','msol_jun'],
 ['mSOL','8EzbUfvcRT1Q6RL462ekGkgqbxsPmwC5FMLQZhSPMjJ3','2026-07-05','msol_jun'],
 ['EURC','ArisQNcbjXPJD7RgPRvysatX3xcfHPTbcTkfD8kDoZ9i','2025-12-24','eurc_dec'],
 ['EURC','ArisQNcbjXPJD7RgPRvysatX3xcfHPTbcTkfD8kDoZ9i','2026-03-22','eurc_mar'],
 ['JitoSOL','Hp53XEtt4S8SvPCXarsLSdGfZBuUr5mMmZmX2DRNXQKp','2026-07-05','msol_jun'],
];
for(const [a,pool,before,tag] of W){
  const r=await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/hour`,{limit:1000,currency:'token',token:mint[a],before_timestamp:Math.floor(Date.parse(before+'T00:00:00Z')/1000)});
  const l=r.json?.data?.attributes?.ohlcv_list||[];
  save(`tests/fixtures/_events/${tag}_${a}_${pool.slice(0,8)}_hour.json`,{asset:a,pool,before,list:l});
  console.log(a,pool.slice(0,8),tag,r.status,l.length,l.length&&new Date(l.at(-1)[0]*1000).toISOString().slice(0,10),'->',l.length&&new Date(l[0][0]*1000).toISOString().slice(0,10));
}
console.log(stats.calls);
