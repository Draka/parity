// For every candidate pool: day candles (limit 1000) and hourly candles paged with before_timestamp back to >=95 days (max 5 pages).
// Units: currency=token & token=<asset mint> => price of the asset in partner-token units.
import {cg,save,ASSETS,stats} from './lib.mjs';
import {POOLS} from './pools.mjs';
import fs from 'node:fs';
const mint=Object.fromEntries(ASSETS.map(a=>[a[0],a[1]]));
const only=process.argv[2];
const NOW=Math.floor(Date.now()/1000);
const P=p=>'/Volumes/Extra1G/www/solana/parity/'+p;
for(const [asset,pool,partner,dex] of POOLS){
  if(only && asset!==only) continue;
  const key=`tests/fixtures/${asset}/ohlcv_${pool.slice(0,8)}`;
  if(fs.existsSync(P(key+'_hour.json'))) continue;
  const prm={limit:1000,currency:'token',token:mint[asset]};
  const d=await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/day`,prm);
  save(key+'_day.json',{pool,asset,partner,dex,status:d.status,fetched:NOW,list:d.json?.data?.attributes?.ohlcv_list||[],meta:d.json?.meta});
  const pages=[];let list=[];let before;
  for(let p=0;p<5;p++){
    const r=await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/hour`,{...prm,...(before?{before_timestamp:before}:{})});
    const l=r.json?.data?.attributes?.ohlcv_list||[];
    pages.push({before:before||null,status:r.status,n:l.length,first:l[0]?.[0],last:l.at(-1)?.[0]});
    list=list.concat(l); if(l.length<1000) break;
    before=l.at(-1)[0]; if(NOW-before>95*86400) break;
  }
  const seen=new Set();list=list.filter(c=>!seen.has(c[0])&&seen.add(c[0]));
  save(key+'_hour.json',{pool,asset,partner,dex,fetched:NOW,pages,list});
  console.log(asset.padEnd(8),pool.slice(0,8),dex.padEnd(13),'day',(d.json?.data?.attributes?.ohlcv_list||[]).length,'hours',list.length,pages.map(p=>p.n).join('+'));
}
console.log('calls',stats.calls);
