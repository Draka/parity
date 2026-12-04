// How do on-chain stable ratios compare with CoinGecko off-chain USD prices (hourly, 90d)?
import {pools,poolHours,cgHours,med,bp,H} from './series.mjs';
const cg={USDC:cgHours('tests/fixtures/USDC/cg_chart_90d.json'),USDT:cgHours('tests/fixtures/USDT/cg_chart_90d.json'),PYUSD:cgHours('tests/fixtures/PYUSD/cg_chart_90d.json'),USDe:cgHours('tests/fixtures/USDe/cg_chart_90d.json')};
const stat=(name,arr)=>{arr=arr.filter(Number.isFinite);const s=[...arr].sort((a,b)=>a-b);const q=p=>s[Math.floor(p*(s.length-1))];
 console.log(name.padEnd(34),'n',String(arr.length).padStart(4),'p1',bp(q(.01)).toFixed(1),'p50',bp(q(.5)).toFixed(1),'p99',bp(q(.99)).toFixed(1),'min',bp(s[0]).toFixed(1),'max',bp(s.at(-1)).toFixed(1),'(bp)')};
const cut=Math.floor(Date.now()/1000/H)*H-90*86400;
// 1. USDC in USDT (on-chain close) vs CG ratio usdc/usdt
for(const p of pools('USDC')){const m=poolHours('USDC',p[1]);
  const on=[],cgr=[],diff=[];
  for(const[t,c]of m){if(t<cut)continue;const r=c.c;on.push(r-1);const g=cg.USDC.get(t)/cg.USDT.get(t);cgr.push(g-1);diff.push(r-g)}
  stat(`USDC/USDT onchain ${p[3]} ${p[1].slice(0,4)}`,on);stat('   CG ratio same hours',cgr);stat('   onchain - CG ratio',diff);}
// 2. PYUSD in USDC
for(const p of pools('PYUSD')){const m=poolHours('PYUSD',p[1]);const on=[],diff=[];
  for(const[t,c]of m){if(t<cut)continue;on.push(c.c-1);diff.push(c.c-cg.PYUSD.get(t)/cg.USDC.get(t))}
  stat(`PYUSD/USDC ${p[3]}`,on);stat('   onchain - CG ratio',diff);}
for(const p of pools('USDe')){const m=poolHours('USDe',p[1]);const on=[],diff=[];const part=p[2]==='USDC'?'USDC':p[2]==='USDT'?'USDT':p[2]==='PYUSD'?'PYUSD':null;
  for(const[t,c]of m){if(t<cut)continue;on.push(c.c-1);if(part)diff.push(c.c-cg.USDe.get(t)/cg[part].get(t))}
  stat(`USDe/${p[2]} ${p[3]} ${p[1].slice(0,4)}`,on);if(diff.length)stat('   onchain - CG ratio',diff);}
