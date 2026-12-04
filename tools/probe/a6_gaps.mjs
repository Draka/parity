// Hourly gap series (bp vs reference unit) per pool and aggregated (volume-weighted median over pools present that hour).
// Writes tests/fixtures/_derived/gaps.json (compact) for the rule calibration.
import {pools,poolHours,ref,eurUsd,wmed,H,lstFairHistory,interp} from './series.mjs';
import {ASSETS,save,load} from './lib.mjs';
const END=Math.floor(Date.now()/1000/H)*H, START=END-(+process.env.DAYS||90)*86400;
const chain=load('tests/fixtures/_chain/accounts_and_supply.json');
const FAIR_NOW={JitoSOL:1.3148082524769205,bSOL:1.3291402171072149,JupSOL:1.222765579016292,INF:1.4673828910577709,mSOL:1.4218135438859463};
const exact={JitoSOL:lstFairHistory('JitoSOL'),mSOL:lstFairHistory('mSOL')};
const rJ=(()=>{const p=exact.JitoSOL.pts,now=END,a=interp(p,now),b=interp(p,now-30*86400);return Math.log(a/b)/(30/365)})();
export const fairAt=(asset,t)=>exact[asset]?interp(exact[asset].pts,t):FAIR_NOW[asset]*Math.exp(-rJ*(END-t)/(365*86400));
const SOLPOOLS=new Set(['JitoSOL','mSOL','bSOL','JupSOL','INF']);
const pUsd=(p,t)=>({USDC:1,USDT:1,PYUSD:1,USDG:1,SOL:ref('solUsd',t),cbBTC:ref('btcUsd',t),WBTC:ref('btcUsd',t)})[p];
const SKIP=new Set(['2zVV22uN','EbvHdZkL','4v8ufj8H','53oyyjgy','FkATaYFh','5deKt3fk']); // thin/relative-only pools, see DATA.md
function toGap(asset,partner,price,t0,pyusdGap){const t=t0+H;
  switch(asset){
    case 'USDT':case 'PYUSD':case 'USDC':return price-1;
    case 'USDe':return price*(partner==='PYUSD'?1+(pyusdGap??0):1)-1;
    case 'EURC':return price/eurUsd(t)-1;
    case 'cbBTC':case 'WBTC':return (partner==='USDC'?price/ref('btcUsd',t):price*ref('solUsd',t)/ref('btcUsd',t))-1;
    default:return price/fairAt(asset,t)-1;}
}
export function buildAll(){
  const out={};
  const pyusd=new Map(); // PYUSD aggregate first, needed to unit-convert USDe/PYUSD
  for(const asset of ['PYUSD','USDC','USDT','USDe','EURC','cbBTC','WBTC','JitoSOL','mSOL','bSOL','JupSOL','INF']){
    const P=pools(asset).filter(p=>!SKIP.has(p[1].slice(0,8)));
    const maps=P.map(p=>({id:p[1].slice(0,8),dex:p[3],partner:p[2],m:poolHours(asset,p[1])}));
    const rows=[];
    for(let t=START;t<=END;t+=H){
      const items=[];
      for(const q of maps){const c=q.m.get(t);if(!c)continue;
        // trailing 24h USD volume as weight proxy (liquidity is not historical)
        let w=0;for(let k=0;k<24;k++){const cc=q.m.get(t-k*H);if(cc)w+=cc.v*pUsd(q.partner,t-k*H+H)}
        const pg=pyusd.get(t);
        items.push({id:q.id,dex:q.dex,g:toGap(asset,q.partner,c.c,t,pg)*1e4,gl:toGap(asset,q.partner,c.l,t,pg)*1e4,gh:toGap(asset,q.partner,c.h,t,pg)*1e4,v:c.v*pUsd(q.partner,t),w});}
      if(!items.length)continue;
      const g=wmed(items.map(i=>i.g),items.map(i=>i.w||1e-9));
      rows.push({t,g,n:items.length,v:items.reduce((s,i)=>s+i.v,0),gmin:Math.min(...items.map(i=>i.gl)),gmax:Math.max(...items.map(i=>i.gh)),items});
      if(asset==='PYUSD')pyusd.set(t,g/1e4);
    }
    out[asset]=rows;
  }
  return out;
}
if(process.argv[1].endsWith('a6_gaps.mjs')){
  const all=buildAll();
  const compact={};for(const[a,r]of Object.entries(all))compact[a]=r.map(x=>[x.t,+x.g.toFixed(2),x.n,+x.v.toFixed(0),+x.gmin.toFixed(1),+x.gmax.toFixed(1)]);
  save('tests/fixtures/_derived/gaps_90d_hourly_aggregate.json',{note:'t, agg_close_gap_bp (vol-weighted median over pools), n_pools, usd_volume_hour, min_low_gap_bp, max_high_gap_bp',rJ:rJ,START,END,series:compact});
  for(const[a,r]of Object.entries(all)){const g=r.map(x=>x.g).sort((x,y)=>x-y);const q=p=>g[Math.floor(p*(g.length-1))];
    console.log(a.padEnd(8),'hrs',String(r.length).padStart(4),'p1',q(.01).toFixed(1),'p50',q(.5).toFixed(1),'p99',q(.99).toFixed(1),'min',g[0].toFixed(1),'max',g.at(-1).toFixed(1),'| median pools/h',[...r.map(x=>x.n)].sort()[r.length>>1])}
}
