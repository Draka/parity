// Discover candidate pools per asset: multi (top_pools) + /tokens/{m}/pools pages 1-2 (default sort = volume*liquidity).
import {cg,save,ASSETS,stats} from './lib.mjs';
const r=await cg('/onchain/networks/solana/tokens/multi/'+ASSETS.map(a=>a[1]).join(','),{include:'top_pools'});
save('tests/fixtures/_all/tokens_multi.json',r.json); console.log('multi',r.status);
for(const [s,m] of ASSETS){
  for(const page of [1,2]){
    const p=await cg(`/onchain/networks/solana/tokens/${m}/pools`,{page,include:'base_token,quote_token'});
    save(`tests/fixtures/${s}/pools_p${page}.json`,p.json);
    console.log(s,page,p.status,(p.json.data||[]).length);
  }
}
console.log(stats);
