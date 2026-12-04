// 365d daily off-chain (CoinGecko aggregated) deviations: where are the known events? Reference unit per class.
import {load} from './lib.mjs';
const L=p=>load('tests/fixtures/'+p).prices;
const day=t=>new Date(t).toISOString().slice(0,10);
const btc=new Map(L('_refs/bitcoin_usd_365d_daily.json').map(([t,p])=>[day(t),p])), sol=new Map(L('_refs/solana_usd_365d_daily.json').map(([t,p])=>[day(t),p]));
const jito=load('tests/fixtures/_lst_history/jito_kobe_stake_pool_stats_daily.json');const jf=new Map(jito.tvl.map((x,i)=>[x.date.slice(0,10),x.data/jito.supply[i].data/1e9]));
const msol=load('tests/fixtures/_lst_history/marinade_msol_price_by_days_ago.json').rows;const mf=new Map(msol.map(r=>[r.start_time.slice(0,10),r.start_price]));
const out={};
for(const a of ['USDC','USDT','PYUSD','USDe','EURC','cbBTC','WBTC','JitoSOL','mSOL','bSOL','JupSOL','INF']){
  const s=L(a+'/cg_chart_365d_daily.json');const dev=[];
  for(const [t,p] of s){const d=day(t);let r;
    if(['USDC','USDT','PYUSD','USDe','EURC'].includes(a))r=p-1;
    else if(a==='cbBTC'||a==='WBTC')r=btc.get(d)?p/btc.get(d)-1:NaN;
    else {const f=a==='JitoSOL'?jf.get(d):a==='mSOL'?mf.get(d):null;r=f&&sol.get(d)?p/(sol.get(d)*f)-1:NaN}
    if(Number.isFinite(r))dev.push([d,r*1e4])}
  out[a]=dev;
  const thr=['cbBTC','WBTC'].includes(a)?40:25;
  const big=dev.filter(x=>Math.abs(x[1])>=thr).map(x=>x[0].slice(5)+':'+x[1].toFixed(0));
  console.log(a.padEnd(8),'n',dev.length,'days>=',thr,'bp:',big.length,big.slice(0,24).join(' '));
}
