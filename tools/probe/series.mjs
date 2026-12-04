import fs from 'node:fs';import {ROOT,load} from './lib.mjs';import {POOLS} from './pools.mjs';
export const H=3600;
export const pools=a=>POOLS.filter(p=>p[0]===a);
export function poolHours(a,pool){const h=load(`tests/fixtures/${a}/ohlcv_${pool.slice(0,8)}_hour.json`);const m=new Map();for(const c of h.list)m.set(c[0],{o:c[1],h:c[2],l:c[3],c:c[4],v:c[5]});return m}
export function poolDays(a,pool){const h=load(`tests/fixtures/${a}/ohlcv_${pool.slice(0,8)}_day.json`);const m=new Map();for(const c of h.list)m.set(c[0],{o:c[1],h:c[2],l:c[3],c:c[4],v:c[5]});return m}
// CG market_chart points -> map keyed by hour (floor), last point in the hour wins
export function cgHours(path){const j=load(path);const m=new Map();for(const[t,p]of j.prices)m.set(Math.floor(t/1000/H)*H,p);return m}
export const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?(s.length%2?s[s.length>>1]:(s[s.length/2-1]+s[s.length/2])/2):NaN};
export const bp=x=>(x*1e4);

// ---------- reference series (CoinGecko off-chain) ----------
const R=(...ps)=>{const m=new Map();for(const p of ps)for(const [k,v] of cgHours('tests/fixtures/_refs/'+p))m.set(k,v);return m};
export const REF={btcUsd:R('bitcoin_usd_range_0601_0830.json','bitcoin_usd_90d.json'),btcEur:R('bitcoin_eur_range_0601_0830.json','bitcoin_eur_90d.json'),solUsd:R('solana_usd_range_0601_0830.json','solana_usd_90d.json')};
const fill=(m,t)=>{for(let k=0;k<6;k++){const v=m.get(t-k*H);if(v)return v}return NaN};
export const ref=(name,t)=>fill(REF[name],t);
// CoinGecko's EUR conversion rate glitches for a few hours at a time (e.g. 2026-08-16 16:00-19:00: 1.1569 -> 1.1472 -> 1.1569),
// so EUR/USD = trailing 12h median of the hourly btc_usd/btc_eur ratio (see DATA.md)
export const eurUsdRaw=t=>ref('btcUsd',t)/ref('btcEur',t);
export const eurUsd=t=>{const a=[];for(let k=0;k<12;k++){const v=eurUsdRaw(t-k*H);if(Number.isFinite(v))a.push(v)}return med(a)};

// ---------- LST fair-rate series (SOL per token) ----------
export function lstFairHistory(asset){
  if(asset==='JitoSOL'){const k=load('tests/fixtures/_lst_history/jito_kobe_stake_pool_stats_daily.json');return {kind:'exact',pts:k.tvl.map((x,i)=>[Date.parse(x.date)/1000,x.data/k.supply[i].data/1e9])}}
  if(asset==='mSOL'){const m=load('tests/fixtures/_lst_history/marinade_msol_price_by_days_ago.json').rows;return {kind:'exact',pts:m.map(x=>[Date.parse(x.start_time)/1000,x.start_price]).concat([[Date.parse(m[0].end_time)/1000,m[0].end_price]]).sort((a,b)=>a[0]-b[0])}}
  return null}
export function interp(pts,t){let lo=0,hi=pts.length-1;if(t>=pts[hi][0])return pts[hi][1];if(t<=pts[0][0])return pts[0][1];while(hi-lo>1){const mid=(lo+hi)>>1;if(pts[mid][0]<=t)lo=mid;else hi=mid}const f=(t-pts[lo][0])/(pts[hi][0]-pts[lo][0]);return pts[lo][1]+f*(pts[hi][1]-pts[lo][1])}
export const wmed=(vals,w)=>{ // weighted median
  const a=vals.map((v,i)=>[v,w[i]]).sort((x,y)=>x[0]-y[0]);const tot=a.reduce((s,x)=>s+x[1],0);if(!(tot>0))return med(vals);let c=0;for(const [v,wi] of a){c+=wi;if(c>=tot/2)return v}};
