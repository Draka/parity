// Reference implementation of the proposed Parity depeg-event rule (v1). The engine agent can port this 1:1.
// Input per asset: rows = [{t, items:[{id, g (close gap bp vs reference unit), v (USD volume of that pool-hour)}]}] sorted by t (hour start, unix s).
import {med,wmed,H} from './series.mjs';

export const RULE_V1={
  // T: threshold in bp; rel: measure deviation from the trailing 7d median of the hourly consensus (LST structural discount)
  USDT:{T:15,rel:true},PYUSD:{T:15,rel:true},USDe:{T:15,rel:true},USDC:{T:15,rel:true},
  EURC:{T:40,D:8,rel:true},
  cbBTC:{T:50,rel:true},WBTC:{T:50,rel:true},
  JitoSOL:{T:15,rel:true},mSOL:{T:15,rel:true},bSOL:{T:15,rel:true},JupSOL:{T:15,rel:true},INF:{T:25,rel:true},
  common:{POOL_MIN_USD:250,   // a pool-hour counts as "eligible" if it traded at least this much USD in the hour
          SOLO_MIN_USD:1000,  // if only one pool is eligible, its hour volume must be at least this
          MIN_QUALIFYING_HOURS:2,
          MAX_PLAUSIBLE_BP:1000,// pool-hours more than 10% off the reference are treated as data errors and dropped (INF/SOL manifest printed +454,000 bp once)
          CLUSTER_GAP_HOURS:3,// qualifying hours separated by <=3 non-qualifying/unknown hours belong to one event
          BASELINE_HOURS:168,BASELINE_MIN_POINTS:24}
};

// 1. hourly consensus: plain median of eligible pool closes (2 pools -> their mean, so an event then needs both to agree; see detect). Volume only decides eligibility, never the weight:
//    a pool that did 60% of the hour's volume at a bad price must not set the consensus (cbBTC 2026-11-21 19:00: one orca pool +452bp, three others within 5bp).
export function consensus(rows,C=RULE_V1.common){
  const out=[];
  for(const r of rows){
    const el=r.items.filter(i=>Number.isFinite(i.g)&&Math.abs(i.g)<=C.MAX_PLAUSIBLE_BP&&i.v>=C.POOL_MIN_USD);
    if(!el.length)continue;
    if(el.length===1&&el[0].v<C.SOLO_MIN_USD)continue;
    out.push({t:r.t,g:med(el.map(i=>i.g)),el,v:el.reduce((s,i)=>s+i.v,0)});
  }
  return out;
}
// 2. baseline = trailing 7d median of the consensus gap, computed over hours that were NOT flagged (so a persistent depeg stays flagged)
// 3. qualifying hour: consensus beyond T AND (>=2 eligible pools beyond T on the same side, or the single eligible pool with enough volume)
export function detect(rows,cfg,C=RULE_V1.common){
  const s=consensus(rows,C);
  const hist=[]; // [t,g] of non-flagged hours
  const q=[];
  for(const p of s){
    let b=0;
    if(cfg.rel){const w=hist.filter(h=>p.t-h[0]<=C.BASELINE_HOURS*H).map(h=>h[1]);if(w.length<C.BASELINE_MIN_POINTS){hist.push([p.t,p.g]);continue}b=med(w)}
    const dev=p.g-b;
    const agree=p.el.filter(i=>Math.sign(i.g-b)===Math.sign(dev)&&Math.abs(i.g-b)>=cfg.T).length;
    const flagged=Math.abs(dev)>=cfg.T&&agree>=Math.min(2,p.el.length);
    if(flagged)q.push({t:p.t,dev,v:p.v,n:p.el.length,base:b});else hist.push([p.t,p.g]);
    while(hist.length&&p.t-hist[0][0]>C.BASELINE_HOURS*H)hist.shift();
  }
  // clusters: same sign, <= CLUSTER_GAP_HOURS hours between qualifying hours
  const ev=[];let cur=null;
  for(const p of q){if(cur&&Math.sign(p.dev)===cur.sign&&(p.t-cur.last)/H<=C.CLUSTER_GAP_HOURS+1){cur.pts.push(p);cur.last=p.t}else{cur={first:p.t,last:p.t,sign:Math.sign(p.dev),pts:[p]};ev.push(cur)}}
  return ev.filter(e=>e.pts.length>=(cfg.D??C.MIN_QUALIFYING_HOURS)).map(e=>{
    const peak=e.pts.reduce((a,x)=>Math.abs(x.dev)>Math.abs(a.dev)?x:a);
    return {start:e.first,end:e.last+H,qualifying_hours:e.pts.length,span_hours:(e.last-e.first)/H+1,peak_bp:+peak.dev.toFixed(1),gap_at_peak_bp:+(peak.dev+peak.base).toFixed(1),baseline_bp:+peak.base.toFixed(1),peak_t:peak.t,usd_volume:Math.round(e.pts.reduce((s,x)=>s+x.v,0)),max_pools:Math.max(...e.pts.map(x=>x.n)),confidence:e.pts.some(x=>x.n>=2)?'multi_pool':'single_pool',direction:peak.dev<0?'below':'above'};
  });
}
