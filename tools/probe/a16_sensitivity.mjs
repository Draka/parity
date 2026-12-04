// Sensitivity: number of events over the window for threshold x min-hours, per asset (rel rule, consensus, floors 250/1000)
import {buildAll} from './a6_gaps.mjs';import {detect} from './rule.mjs';
const all=buildAll();
const TS={USDT:[15,20,25,35],PYUSD:[15,20,25,35],USDe:[15,20,25,35],USDC:[15,20,25,35],EURC:[30,40,50,75],cbBTC:[40,50,75,100],WBTC:[40,50,75,100],JitoSOL:[10,15,20,30],mSOL:[10,15,20,30],bSOL:[10,15,20,30],JupSOL:[10,15,20,30],INF:[15,25,40,60]};
console.log('window days',process.env.DAYS||90,'| cell = events for D=1h/D=2h/D=4h/D=8h');
for(const [a,ts] of Object.entries(TS)){let line=a.padEnd(8);for(const T of ts){line+=` T${T}:[`+[1,2,4,8].map(D=>detect(all[a],{T,D,rel:true}).length).join('/')+']'}console.log(line)}
