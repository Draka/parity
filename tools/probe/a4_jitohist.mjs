import {load} from './lib.mjs';
const j=load('tests/fixtures/_lst_history/jito_kobe_stake_pool_stats_daily.json');
const t=j.tvl,s=j.supply;console.log('points',t.length,t[0].date,t.at(-1).date,'supply pts',s.length);
const r=t.map((x,i)=>[x.date,x.data/s[i].data,x.date===s[i].date]);
console.log(r[0],r[1],r.at(-1),'dates aligned',r.every(x=>x[2]));
let dec=0,big=[];for(let i=1;i<r.length;i++){if(r[i][1]<r[i-1][1]-1e-9){dec++;big.push([r[i][0],r[i-1][1],r[i][1]])}}
console.log('non-monotonic steps',dec,big.slice(0,5));
// day-over-day increments over last 120d
const d=r.slice(-121);const inc=d.slice(1).map((x,i)=>(x[1]/d[i][1]-1)*1e4);
console.log('daily growth bp: mean',(inc.reduce((a,b)=>a+b)/inc.length).toFixed(2),'min',Math.min(...inc).toFixed(2),'max',Math.max(...inc).toFixed(2));
// gaps in dates
let gaps=0;for(let i=1;i<t.length;i++){const dd=(Date.parse(t[i].date)-Date.parse(t[i-1].date))/86400e3;if(dd>1.6)gaps++}console.log('gaps >1.6d',gaps);
