// Can an LST's fair-rate history be back-projected from its current exact rate + another LST's exact history? Test: mSOL (exact, Marinade) vs JitoSOL (exact, Kobe).
import {load} from './lib.mjs';
const m=load('tests/fixtures/_lst_history/marinade_msol_price_by_days_ago.json').rows;
const k=load('tests/fixtures/_lst_history/jito_kobe_stake_pool_stats_daily.json');
const J=k.tvl.map((x,i)=>({t:Date.parse(x.date),r:x.data/k.supply[i].data/1e9}));
const jAt=t=>{ // linear interpolation
  let lo=0,hi=J.length-1;if(t>=J[hi].t)return J[hi].r;while(hi-lo>1){const mid=(lo+hi)>>1;if(J[mid].t<=t)lo=mid;else hi=mid}
  const f=(t-J[lo].t)/(J[hi].t-J[lo].t);return J[lo].r+f*(J[hi].r-J[lo].r)};
const now=Date.parse(m[0].end_time),pNow=m[0].end_price,jNow=jAt(now);
const apyNow=Math.log(pNow/m.find(x=>x.n===30).start_price)/(30/365);   // trailing 30d continuous rate
const rows=m.map(x=>{const t=Date.parse(x.start_time),exact=x.start_price;
  const viaJito=pNow*jAt(t)/jNow;const viaApy=pNow*Math.exp(-apyNow*(now-t)/(365*86400e3));
  return {n:x.n,eJito:(viaJito/exact-1)*1e4,eApy:(viaApy/exact-1)*1e4}});
const sum=(f)=>{const a=rows.map(f).map(Math.abs);return {mean:(a.reduce((p,c)=>p+c)/a.length).toFixed(1),max:Math.max(...a).toFixed(1)}};
for(const N of [30,90,190]){const r=rows.filter(x=>x.n<=N);const s=f=>{const a=r.map(f).map(Math.abs);return `mean ${(a.reduce((p,c)=>p+c)/a.length).toFixed(1)}bp max ${Math.max(...a).toFixed(1)}bp`};
 console.log(`last ${N}d: via JitoSOL growth shape: ${s(x=>x.eJito)} | via constant trailing-30d rate: ${s(x=>x.eApy)}`)}
// the reverse: is mSOL daily series monotonic? step sizes
const ms=[...m].sort((a,b)=>b.n-a.n);let dec=0;for(let i=1;i<ms.length;i++)if(ms[i].start_price<ms[i-1].start_price)dec++;console.log('mSOL decreasing steps',dec,'of',ms.length-1);
// how much did mSOL's own market price move vs fair? done elsewhere
// Cross-LST: back-project mSOL using JitoSOL's trailing 30d rate, and JitoSOL using mSOL's rate (this is what we must do for bSOL/JupSOL/INF)
{const tJ=now-30*86400e3;const rJ=Math.log(jNow/jAt(tJ))/(30/365);
 const rM=apyNow;
 console.log('trailing 30d continuous rate: JitoSOL',(rJ*100).toFixed(2)+'%','mSOL',(rM*100).toFixed(2)+'%');
 for(const N of [30,90,190]){const r=m.filter(x=>x.n<=N);
  const e=r.map(x=>{const t=Date.parse(x.start_time);const est=pNow*Math.exp(-rJ*(now-t)/(365*86400e3));return Math.abs((est/x.start_price-1)*1e4)});
  const mean=(e.reduce((p,c)=>p+c)/e.length).toFixed(1),max=Math.max(...e).toFixed(1);
  const mid=(rJ+rM)/2;const e2=r.map(x=>{const t=Date.parse(x.start_time);const est=pNow*Math.exp(-rJ*(now-t)/(365*86400e3));return 0});
  console.log(`mSOL back-projected with JitoSOL's rate, last ${N}d: mean ${mean}bp max ${max}bp`)}}
