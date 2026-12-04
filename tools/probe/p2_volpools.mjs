// Pools sorted by 24h volume: the liq field is polluted by spoofed pools, volume is a better first filter.
import {cg,save,ASSETS,stats} from './lib.mjs';
for(const [s,m] of ASSETS){
  const pages = (s==='USDC'||s==='USDT')?3:1;
  for(let page=1;page<=pages;page++){
    const p=await cg(`/onchain/networks/solana/tokens/${m}/pools`,{page,sort:'h24_volume_usd_desc'});
    save(`tests/fixtures/${s}/pools_vol_p${page}.json`,p.json);
    console.log(s,page,p.status,(p.json.data||[]).length, p.json.error||'');
  }
}
console.log(stats.calls);
