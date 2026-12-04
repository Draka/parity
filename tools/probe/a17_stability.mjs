// Stability metrics from the hourly consensus (what the ranking page can show). Absolute gap vs reference unit, 30d and 90d.
import {buildAll} from './a6_gaps.mjs';import {consensus} from './rule.mjs';import {save} from './lib.mjs';
const all=buildAll();const END=Math.floor(Date.now()/3600e3)*3600;
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)))]};
const out={};
console.log('asset   |  days | hrs w/ consensus (cover%) | median gap | p5 .. p95 (bp) | max|gap| | %hrs |gap|<=10bp | stdev');
for(const D of [30,90]){for(const a of Object.keys(all)){
  const rows=all[a].filter(r=>r.t>END-D*86400);const c=consensus(rows).filter(p=>Number.isFinite(p.g));if(!c.length)continue;
  const g=c.map(p=>p.g),m=g.reduce((s,x)=>s+x)/g.length,sd=Math.sqrt(g.reduce((s,x)=>s+(x-m)**2,0)/g.length);
  const r={days:D,hours:c.length,coverage:+(c.length/(D*24)).toFixed(3),median:+q(g,.5).toFixed(1),p5:+q(g,.05).toFixed(1),p95:+q(g,.95).toFixed(1),maxAbs:+Math.max(...g.map(Math.abs)).toFixed(1),within10:+(g.filter(x=>Math.abs(x)<=10).length/g.length).toFixed(3),stdev:+sd.toFixed(1)};
  (out[a]??={})[D]=r;
  console.log(a.padEnd(8),'|',String(D).padStart(3),'|',String(r.hours).padStart(4),`(${(r.coverage*100).toFixed(0)}%)`,'|',r.median,'|',r.p5,'..',r.p95,'|',r.maxAbs,'|',(r.within10*100).toFixed(0)+'%','|',r.stdev)}}
save('tests/fixtures/_derived/stability_metrics.json',out);
