// Evaluate rule.mjs over the available hourly history (default 185d), compare variants, report wick-ignoring.
import {buildAll} from './a6_gaps.mjs';
import {detect,RULE_V1,consensus} from './rule.mjs';
import {save} from './lib.mjs';
const all=buildAll();
const iso=t=>new Date(t*1000).toISOString().slice(0,16);
const evAll=[];
console.log('asset   | hours with consensus | events | wick-only hrs ignored (a pool low/high crossed T, consensus close did not)');
for(const a of Object.keys(RULE_V1).filter(k=>k!=='common')){
  const cfg=RULE_V1[a];const rows=all[a];
  const ev=detect(rows,cfg);
  const cons=consensus(rows);
  const T=cfg.T*(cfg.rel?2:1); // coarse wick measure: absolute low/high gap crossing T (x2 for LST because of the structural discount)
  const wickHours=rows.filter(r=>r.items.some(i=>Math.max(Math.abs(i.gl),Math.abs(i.gh))>=T)).length;
  const closeHours=rows.filter(r=>r.items.some(i=>Math.abs(i.g)>=T)).length;
  console.log(a.padEnd(8),'|',String(cons.length).padStart(4),'|',ev.length,'|','hours any pool wick>=T:',wickHours,' hours any pool close>=T:',closeHours);
  for(const e of ev){const o={asset:a,...e,start_iso:iso(e.start),end_iso:iso(e.end)};evAll.push(o);console.log('     ',o.start_iso,'->',o.end_iso,`${e.direction} peak ${e.peak_bp}bp, ${e.qualifying_hours}h, $${e.usd_volume}, pools ${e.max_pools}`)}
}
save('tests/fixtures/_derived/events_rule_v1.json',{rule:RULE_V1,window_days:+process.env.DAYS||90,events:evAll});
