// Calibrate the depeg-event rule. Aggregate = plain median over pool closes whose hour volume >= VMIN (usd). Events = clusters of qualifying hours.
import {buildAll} from './a6_gaps.mjs';
import {H,med} from './series.mjs';
const all=buildAll();
const agg=(rows,vmin)=>{const o=[];for(const r of rows){const it=r.items.filter(i=>i.v>=vmin&&Number.isFinite(i.g));if(!it.length)continue;o.push({t:r.t,g:med(it.map(i=>i.g)),n:it.length,v:it.reduce((s,i)=>s+i.v,0),lo:Math.min(...it.map(i=>i.gl)),hi:Math.max(...it.map(i=>i.gh))})}return o};
// rolling 7d median baseline (past-only, 168h window, needs >=24 points)
const baseline=(s)=>{const out=[];for(let i=0;i<s.length;i++){const w=[];for(let j=i;j>=0&&s[i].t-s[j].t<=168*H;j--)if(j!==i)w.push(s[j].g);out.push(w.length>=24?med(w):null)}return out};
export function events(series,{T,D,G=3,rel=false,sign=0}){
  const base=rel?baseline(series):null;const q=[];
  series.forEach((p,i)=>{const dev=rel?(base[i]==null?NaN:p.g-base[i]):p.g;if(Math.abs(dev)>=T)q.push({...p,dev})});
  const ev=[];let cur=null;
  for(const p of q){if(cur&&(p.t-cur.last)/H<=G+1){cur.pts.push(p);cur.last=p.t}else{cur={first:p.t,last:p.t,pts:[p]};ev.push(cur)}}
  return ev.filter(e=>e.pts.length>=D).map(e=>({start:new Date(e.first*1000).toISOString().slice(0,13),hrs:e.pts.length,span:(e.last-e.first)/H+1,peak:e.pts.reduce((a,b)=>Math.abs(b.dev)>Math.abs(a)?b.dev:a,0),vol:e.pts.reduce((s,x)=>s+x.v,0)}));
}
if(process.argv[1].endsWith('a7_rules.mjs')){
const CLASS={USDT:[20,30,50],PYUSD:[20,30,50],USDe:[20,30,50],USDC:[20,30,50],EURC:[30,50,75],cbBTC:[30,50,100],WBTC:[30,50,100],JitoSOL:[30,50,75],mSOL:[30,50,75],bSOL:[30,50,75],JupSOL:[30,50,75],INF:[30,50,75]};
console.log('Event counts, abs rule, 90d. columns: T (bp) x D(h) with Vmin=$1000/pool-hour. cell = #events');
for(const [a,Ts] of Object.entries(CLASS)){
  const s=agg(all[a],1000);let line=a.padEnd(8)+` hrs=${String(s.length).padStart(4)} `;
  for(const T of Ts)for(const D of [1,2,4])line+=` T${T}/D${D}:${String(events(s,{T,D}).length).padStart(2)}`;
  console.log(line);
}
console.log('\nSame with Vmin=$0 (no volume floor)');
for(const [a,Ts] of Object.entries(CLASS)){
  const s=agg(all[a],0);let line=a.padEnd(8)+` hrs=${String(s.length).padStart(4)} `;
  for(const T of Ts)for(const D of [1,2,4])line+=` T${T}/D${D}:${String(events(s,{T,D}).length).padStart(2)}`;
  console.log(line);
}
console.log('\nRelative-to-7d-median rule (Vmin=$1000), T = 15/20/30 bp');
for(const a of Object.keys(CLASS)){const s=agg(all[a],1000);let line=a.padEnd(8);for(const T of [15,20,30])for(const D of [2,4])line+=` T${T}/D${D}:${String(events(s,{T,D,rel:true}).length).padStart(2)}`;console.log(line)}
}
