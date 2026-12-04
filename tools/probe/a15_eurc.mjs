import {buildAll} from './a6_gaps.mjs';import {detect,RULE_V1} from './rule.mjs';
const all=buildAll();const iso=t=>new Date(t*1000).toISOString().slice(0,16);
for(const T of [30,40,50,75]){const ev=detect(all.EURC,{T,rel:true});console.log('EURC rel T',T,'->',ev.length,ev.map(e=>`${iso(e.start)} ${e.peak_bp}bp(abs ${e.gap_at_peak_bp}) ${e.qualifying_hours}h pools${e.max_pools}`).join('; '))}
const g=all.EURC.map(r=>r.g).filter(Number.isFinite).sort((a,b)=>a-b);console.log('EURC close gap bp p1',g[Math.floor(g.length*.01)].toFixed(1),'p50',g[g.length>>1].toFixed(1),'p99',g[Math.floor(g.length*.99)].toFixed(1));
