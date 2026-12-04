import {load,ASSETS} from './lib.mjs';
for(const [s,m] of ASSETS){
  const rows=[];
  for(const pg of [1,2]){const j=load(`tests/fixtures/${s}/pools_p${pg}.json`);
    const inc=Object.fromEntries((j.included||[]).map(x=>[x.id,x.attributes.symbol]));
    for(const d of j.data){const a=d.attributes,r=d.relationships;
      rows.push({addr:a.address,name:a.name,dex:r.dex.data.id,liq:+a.reserve_in_usd,v24:+a.volume_usd.h24,pbase:+a.base_token_price_usd,pq:+a.quote_token_price_usd,base:r.base_token.data.id.split('_')[1].slice(0,6),created:a.pool_created_at?.slice(0,10)});}}
  rows.sort((a,b)=>b.liq-a.liq);
  console.log('\n##',s);
  for(const r of rows.slice(0,8)) console.log(r.addr.slice(0,8),r.name.padEnd(22),r.dex.padEnd(14),'liq',(r.liq/1e6).toFixed(2)+'M','v24',(r.v24/1e6).toFixed(2)+'M','base',r.base,r.pbase.toPrecision(6));
}
