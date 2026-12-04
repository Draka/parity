// Depth of hourly/minute history, before_timestamp semantics, volume units, aggregate options.
import {cg,save,stats} from './lib.mjs';
const J='Hp53XEtt4S8SvPCXarsLSdGfZBuUr5mMmZmX2DRNXQKp', H='HxA6SKW5qA4o12fjVgTpXdq2YnZ5Zv1s7SB4FFomsyLM', CB='cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij';
const out={};
// 1. deep hourly paging on JitoSOL/SOL (token units)
let before,tot=0,pages=[];
for(let p=0;p<10;p++){
  const r=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/hour`,{limit:1000,currency:'token',...(before?{before_timestamp:before}:{})});
  const l=r.json?.data?.attributes?.ohlcv_list||[];
  pages.push({p,status:r.status,n:l.length,first:l[0]&&new Date(l[0][0]*1000).toISOString(),last:l.length&&new Date(l.at(-1)[0]*1000).toISOString(),err:r.json?.status?.error_message});
  if(!l.length) break; tot+=l.length; before=l.at(-1)[0];
}
out.hourPaging=pages; console.log(pages);
// 2. before_timestamp semantics: same candle appears at end of page n and start of page n+1 (inclusive)
// 3. volume units: same hour, currency=usd vs token
const u=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/hour`,{limit:5,currency:'usd'});
const t=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/hour`,{limit:5,currency:'token'});
out.volUnits={usd:u.json.data.attributes.ohlcv_list,token:t.json.data.attributes.ohlcv_list,meta:u.json.meta};
console.log(JSON.stringify(out.volUnits).slice(0,900));
// 4. minute-level depth: page minute until empty or 6 pages (aggregate=1)
before=undefined;const mp=[];
for(let p=0;p<6;p++){
  const r=await cg(`/onchain/networks/solana/pools/${H}/ohlcv/minute`,{limit:1000,currency:'token',token:CB,...(before?{before_timestamp:before}:{})});
  const l=r.json?.data?.attributes?.ohlcv_list||[];
  mp.push({p,n:l.length,first:l[0]&&new Date(l[0][0]*1000).toISOString(),last:l.length&&new Date(l.at(-1)[0]*1000).toISOString()});
  if(!l.length) break; before=l.at(-1)[0];
}
out.minutePaging=mp;console.log(mp);
// 5. limit above 1000 / aggregate
const x=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/hour`,{limit:1500,currency:'token'});
out.limit1500={status:x.status,n:x.json?.data?.attributes?.ohlcv_list?.length,err:x.json?.status?.error_message};
const y=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/hour`,{limit:5,currency:'token',aggregate:4});
out.agg4=y.json?.data?.attributes?.ohlcv_list; 
const z=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/day`,{limit:5,currency:'token',aggregate:3});
out.dayAgg3={status:z.status,err:z.json?.status?.error_message};
console.log(out.limit1500,out.dayAgg3,JSON.stringify(out.agg4).slice(0,300));
// 6. before_timestamp past end of data
const w=await cg(`/onchain/networks/solana/pools/${J}/ohlcv/day`,{limit:1000,currency:'token',before_timestamp:Math.floor(Date.now()/1000)-190*86400});
out.dayBeforeOld={status:w.status,n:w.json?.data?.attributes?.ohlcv_list?.length};console.log(out.dayBeforeOld);
save('tests/fixtures/_mech/depth_probe.json',out);console.log(stats.calls);
