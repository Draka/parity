import {load} from './lib.mjs';import fs from 'node:fs';
const dir='tests/fixtures/_events/';
const day=t=>new Date(t*1000).toISOString().slice(0,10);
function daily(file,conv,from,to){const j=load(dir+file);const d={};
  for(const [t,o,h,l,c,v] of j.list){const k=day(t);if(k<from||k>to)continue;const g=conv(c,t)*1e4;const gl=conv(l,t)*1e4,gh=conv(h,t)*1e4;(d[k]??={hrs:0,min:1e9,max:-1e9,cmin:1e9,cmax:-1e9,v:0});const x=d[k];x.hrs++;x.v+=v;x.cmin=Math.min(x.cmin,g);x.cmax=Math.max(x.cmax,g);x.min=Math.min(x.min,gl,gh);x.max=Math.max(x.max,gl,gh)}
  console.log('--',file,from,to);for(const[k,x]of Object.entries(d))console.log(' ',k,'hrs',String(x.hrs).padStart(2),'close gap bp min/max',x.cmin.toFixed(0),'/',x.cmax.toFixed(0),'| wick min/max',x.min.toFixed(0),'/',x.max.toFixed(0),'| vol(partner units)',x.v.toFixed(0))}
const cgd=(a,k)=>{const j=load(`tests/fixtures/${a}/cg_chart_365d_daily.json`).prices.find(([t])=>day(t/1000)===k);return j&&j[1]};
daily('usde_feb_USDe_FXPopoKV_hour.json',c=>c-1,'2026-01-17','2026-01-22');
daily('usde_feb_USDe_FXPopoKV_hour.json',c=>c-1,'2026-02-08','2026-02-13');
daily('usde_feb_PYUSD_9tXiuRRw_hour.json',c=>c-1,'2026-02-08','2026-02-13');
console.log('CG USDe 2/9..2/12',[ '2026-02-09','2026-02-10','2026-02-11','2026-02-12'].map(k=>cgd('USDe',k)?.toFixed(4)).join(' '));
// cbBTC vs BTC: use CG btc daily as ref
const btc=new Map(load('tests/fixtures/_refs/bitcoin_usd_365d_daily.json').prices.map(([t,p])=>[day(t/1000),p]));
daily('cbbtc_jun_cbBTC_HxA6SKW5_hour.json',(c,t)=>c/btc.get(day(t))-1,'2026-06-01','2026-06-13');
console.log('CG cbBTC/btc',['2026-06-02','2026-06-04','2026-06-06','2026-06-10'].map(k=>(cgd('cbBTC',k)/btc.get(k)).toFixed(4)).join(' '));
const sol=new Map(load('tests/fixtures/_refs/solana_usd_365d_daily.json').prices.map(([t,p])=>[day(t/1000),p]));
const m=load('tests/fixtures/_lst_history/marinade_msol_price_by_days_ago.json').rows;const mf=new Map(m.map(r=>[r.start_time.slice(0,10),r.start_price]));
daily('msol_jun_mSOL_HcjZvfeS_hour.json',(c,t)=>c/(mf.get(day(t))||mf.get(day(t+86400))||NaN)-1,'2026-06-25','2026-07-02');
console.log('CG mSOL usd / (sol*fair)',['2026-06-26','2026-06-28','2026-06-30'].map(k=>(cgd('mSOL',k)/(sol.get(k)*mf.get(k))).toFixed(4)).join(' '));
