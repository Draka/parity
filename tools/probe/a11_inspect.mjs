// Print per-pool values around chosen hours (used to explain what the rule flags or ignores).
import {buildAll} from './a6_gaps.mjs';
const all=buildAll();
const show=(a,iso,hrs=3)=>{const t0=Date.parse(iso+':00:00Z')/1000;for(const r of all[a]){if(r.t>=t0&&r.t<t0+hrs*3600)console.log(a,new Date(r.t*1000).toISOString().slice(5,13),r.items.map(i=>`${i.id}:${i.g.toFixed(0)}[lo${i.gl.toFixed(0)}/hi${i.gh.toFixed(0)}] v$${i.v.toFixed(0)}`).join(' | '))}};
show('USDC','2026-06-28T03',6);show('USDC','2026-07-04T07',3);show('USDC','2026-06-10T04',3);
show('PYUSD','2026-06-22T05',5);
show('USDe','2026-06-24T04',6);
show('EURC','2026-08-16T14',6);
