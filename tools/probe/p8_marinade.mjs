// Marinade /msol/apy/{N}d returns start_price at (now-N days): use N=1..190 to rebuild a daily mSOL SOL-value series. Not a CoinGecko call.
import {save,sleep} from './lib.mjs';
const out=[];
for(let n=1;n<=190;n+=5){
  const batch=await Promise.all(Array.from({length:5},(_,i)=>n+i).filter(x=>x<=190).map(async d=>{
    for(let a=0;a<3;a++){try{const r=await fetch(`https://api.marinade.finance/msol/apy/${d}d`);if(r.ok){const j=await r.json();return {n:d,start_time:j.start_time,start_price:j.start_price,end_time:j.end_time,end_price:j.end_price}}}catch{}await sleep(1000)}
    return {n:d,error:true}}));
  out.push(...batch);await sleep(200);
}
save('tests/fixtures/_lst_history/marinade_msol_price_by_days_ago.json',{fetched:new Date().toISOString(),rows:out});
console.log(out.length,out.filter(x=>x.error).length,out[0],out.at(-1));
