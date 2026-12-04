import {buildAll} from './a6_gaps.mjs';
const all=buildAll();
for(const a of ['USDC','USDT','PYUSD','USDe','EURC','cbBTC','WBTC','JitoSOL','mSOL','bSOL','JupSOL','INF']){
  const r=[...all[a]].sort((x,y)=>Math.abs(y.g)-Math.abs(x.g)).slice(0,4);
  console.log('##',a);for(const x of r)console.log(' ',new Date(x.t*1000).toISOString().slice(0,13),'agg',x.g.toFixed(0),'bp vol$',x.v.toFixed(0),x.items.map(i=>`${i.id}:${i.g.toFixed(0)}(v$${i.v.toFixed(0)},w$${i.w.toFixed(0)})`).join(' '));
}
