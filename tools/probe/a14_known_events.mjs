// Does rule v1 catch the real events seen in CoinGecko 365d daily data, using the targeted on-chain hourly windows (tests/fixtures/_events)?
import {load} from './lib.mjs';
import {detect,RULE_V1} from './rule.mjs';
import {eurUsd} from './series.mjs';
const iso=t=>new Date(t*1000).toISOString().slice(0,16);
function rowsFrom(file,conv){const j=load('tests/fixtures/_events/'+file);return j.list.slice().sort((a,b)=>a[0]-b[0]).map(c=>({t:c[0],items:[{id:file.slice(0,8),g:conv(c[4],c[0]),v:c[5]}]}))}
function run(label,rows,cfg,common){
  const C={...RULE_V1.common,...common};
  const ev=detect(rows,cfg,C);
  console.log(label.padEnd(44),'floor $'+C.POOL_MIN_USD+'/solo $'+C.SOLO_MIN_USD,'->',ev.length,'events',ev.map(e=>`${iso(e.start)} ${e.peak_bp}bp ${e.qualifying_hours}h`).join('; '));
}
// USDe/PYUSD (orca FXPo): PYUSD ~ par (its own gap <3bp in that window)
const usde=rowsFrom('usde_feb_USDe_FXPopoKV_hour.json',c=>(c-1)*1e4);
console.log('USDe window',iso(usde[0].t),'->',iso(usde.at(-1).t),'hours',usde.length);
for(const floor of [0,50,100,250,500])run('USDe/PYUSD Dec25-Feb20, T=25',usde,{T:25},{POOL_MIN_USD:floor,SOLO_MIN_USD:floor});
// EURC/USDC (orca ArisQ): needs EUR/USD; BTC ratio only covers Jun-Dec, so use CG euro-coin eur chart? Not available for Dec/Mar => test only with USD gap vs 1.0 is wrong; skipped.
// mSOL Jun window vs Marinade exact history
const m=load('tests/fixtures/_lst_history/marinade_msol_price_by_days_ago.json').rows.map(r=>[Date.parse(r.start_time)/1000,r.start_price]).sort((a,b)=>a[0]-b[0]);
import {interp} from './series.mjs';
for(const f of ['msol_jun_mSOL_HcjZvfeS_hour.json']){
  const rows=rowsFrom(f,(c,t)=>(c/interp(m,t)-1)*1e4);
  run('mSOL/SOL meteora May14-Jul5 (rel T=15)',rows,RULE_V1.mSOL,{});
  run('mSOL/SOL meteora May14-Jul5 (rel T=15, floor 0)',rows,RULE_V1.mSOL,{POOL_MIN_USD:0,SOLO_MIN_USD:0});
}
