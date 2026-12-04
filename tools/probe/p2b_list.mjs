import {load,ASSETS} from './lib.mjs';
for(const [s,m] of ASSETS){
  const rows=[];
  for(const pg of [1,2,3]){let j;try{j=load(`tests/fixtures/${s}/pools_vol_p${pg}.json`)}catch{continue}
    for(const d of j.data){const a=d.attributes,r=d.relationships;
      rows.push({addr:a.address,name:a.name,dex:r.dex.data.id,liq:+a.reserve_in_usd,v24:+a.volume_usd.h24,created:a.pool_created_at?.slice(0,10)});}}
  console.log('\n##',s);
  for(const r of rows.slice(0,(s==='USDC'||s==='USDT')?25:8)) console.log(r.addr,r.name.padEnd(18),r.dex.padEnd(14),'liq',(r.liq/1e6).toFixed(2)+'M','v24',(r.v24/1e6).toFixed(2)+'M',r.created);
}
