// Evaluate the recommended rule and show events, plus the wicks it ignores.
import {buildAll} from './a6_gaps.mjs';
import {H,med,wmed,eurUsd} from './series.mjs';
import {save} from './lib.mjs';
const all=buildAll();
const agg=(rows,vmin)=>{const o=[];for(const r of rows){const it=r.items.filter(i=>Number.isFinite(i.g)&&i.v>0);const tv=it.reduce((s,i)=>s+i.v,0);if(!it.length||tv<vmin)continue;o.push({t:r.t,g:wmed(it.map(i=>i.g),it.map(i=>i.v)),n:it.length,v:tv,lo:Math.min(...it.map(i=>i.gl)),hi:Math.max(...it.map(i=>i.gh))})}return o};
const baseline=s=>s.map((p,i)=>{const w=[];for(let j=i-1;j>=0&&p.t-s[j].t<=168*H;j--)w.push(s[j].g);return w.length>=24?med(w):null});
function run(series,{T,D,G=3,rel}){const b=rel?baseline(series):null;const q=[];series.forEach((p,i)=>{const dev=rel?(b[i]==null?NaN:p.g-b[i]):p.g;if(Math.abs(dev)>=T)q.push({...p,dev})});
  const ev=[];let cur=null;for(const p of q){if(cur&&(p.t-cur.last)/H<=G+1){cur.pts.push(p);cur.last=p.t}else{cur={first:p.t,last:p.t,pts:[p]};ev.push(cur)}}
  return {ev:ev.filter(e=>e.pts.length>=D).map(e=>({asset:null,start:new Date(e.first*1000).toISOString().slice(0,16),end:new Date((e.last+H)*1000).toISOString().slice(0,16),qualifying_hours:e.pts.length,peak_bp:+e.pts.reduce((a,x)=>Math.abs(x.dev)>Math.abs(a)?x.dev:a,0).toFixed(1),usd_volume:Math.round(e.pts.reduce((s,x)=>s+x.v,0)),pools:Math.max(...e.pts.map(x=>x.n))})),
    hoursOver:q.length,
    wickOnly:series.filter((p,i)=>{const dev=rel?(b[i]==null?NaN:p.g-b[i]):p.g;const devW=rel?Math.max(Math.abs(p.lo-(b[i]??0)),Math.abs(p.hi-(b[i]??0))):Math.max(Math.abs(p.lo),Math.abs(p.hi));return b!==undefined&&Math.abs(dev)<T&&devW>=T}).length}}
const RULE={USDT:{T:25,D:2,V:1000},PYUSD:{T:25,D:2,V:1000},USDe:{T:25,D:2,V:1000},USDC:{T:25,D:2,V:1000},EURC:{T:50,D:2,V:500},cbBTC:{T:75,D:2,V:1000},WBTC:{T:75,D:2,V:1000},
 JitoSOL:{T:15,D:2,V:500,rel:true},mSOL:{T:15,D:2,V:500,rel:true},bSOL:{T:15,D:2,V:250,rel:true},JupSOL:{T:15,D:2,V:250,rel:true},INF:{T:25,D:2,V:250,rel:true}};
const out=[];
for(const [a,r] of Object.entries(RULE)){const s=agg(all[a],r.V);const x=run(s,r);
  const wicks=all[a].filter(h=>Math.max(Math.abs(h.gmin),Math.abs(h.gmax))>=r.T*(r.rel?2:1)).length;
  console.log(a.padEnd(8),'qualified hrs',String(s.length).padStart(4),'| hrs over T',String(x.hoursOver).padStart(2),'| events',x.ev.length,'| hrs where only a wick (low/high) crossed T:',x.wickOnly,'| raw hrs with any pool wick>=T:',wicks);
  for(const e of x.ev){e.asset=a;out.push(e);console.log('    ',JSON.stringify(e))}}
save('tests/fixtures/_derived/events_recommended_rule_90d.json',{rule:RULE,events:out});
