// Extend primary pools to ~180d hourly (pages 4-5 via before_timestamp) and the BTC/SOL reference series via market_chart/range.
import {cg,save,load,ASSETS,stats} from './lib.mjs';
import {POOLS} from './pools.mjs';
const mint=Object.fromEntries(ASSETS.map(a=>[a[0],a[1]]));
const PRIMARY=new Set(['BZtgQEyS','9tXiuRRw','FXPopoKV','ArisQNcb','HxA6SKW5','CeaZcxBN','7ubS3Gcc','B5EwJVDu','4kdxjt8p','Hp53XEtt','2uoKbPEi','HcjZvfeS','8EzbUfvc','8phK65jx','DtYKbQEL','8iibPkw7','23XoPQqG','4fuUiYxT']);
for(const [asset,pool] of POOLS){
  const id=pool.slice(0,8);if(!PRIMARY.has(id))continue;
  const f=`tests/fixtures/${asset}/ohlcv_${id}_hour.json`;const h=load(f);if(h.extended)continue;
  let oldest=Math.min(...h.list.map(c=>c[0])),added=0;
  for(let p=0;p<2;p++){
    const r=await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/hour`,{limit:1000,currency:'token',token:mint[asset],before_timestamp:oldest});
    const l=r.json?.data?.attributes?.ohlcv_list||[];h.pages.push({before:oldest,status:r.status,n:l.length,first:l[0]?.[0],last:l.at(-1)?.[0]});
    if(!l.length)break;const seen=new Set(h.list.map(c=>c[0]));for(const c of l)if(!seen.has(c[0])){h.list.push(c);added++}
    oldest=l.at(-1)[0];if(l.length<1000)break;
  }
  h.extended=true;save(f,h);console.log(asset,id,'added',added,'oldest',new Date(Math.min(...h.list.map(c=>c[0]))*1000).toISOString().slice(0,10));
}
const T1=Math.floor(Date.parse('2026-06-01T00:00:00Z')/1000),T2=Math.floor(Date.parse('2026-08-30T00:00:00Z')/1000);
for(const [id,vs] of [['bitcoin','usd'],['bitcoin','eur'],['solana','usd']]){
  const r=await cg(`/coins/${id}/market_chart/range`,{vs_currency:vs,from:T1,to:T2});
  save(`tests/fixtures/_refs/${id}_${vs}_range_0601_0830.json`,r.json);console.log(id,vs,r.status,r.json.prices?.length);
}
console.log('calls',stats.calls);
