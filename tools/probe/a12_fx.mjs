import {REF,H,ref} from './series.mjs';
const ts=[...REF.btcUsd.keys()].sort((a,b)=>a-b);let prev=null,big=[],all=[];
for(const t of ts){const f=ref('btcUsd',t)/ref('btcEur',t);if(prev){const d=(f/prev[1]-1)*1e4;all.push(Math.abs(d));if(Math.abs(d)>25)big.push([new Date(t*1000).toISOString().slice(5,13),d.toFixed(0)])}prev=[t,f]}
all.sort((a,b)=>a-b);console.log('EURUSD hourly |change| bp: p50',all[all.length>>1].toFixed(1),'p99',all[Math.floor(all.length*.99)].toFixed(1),'max',all.at(-1).toFixed(0),'hours>25bp',big.length,big.slice(0,12).join(' '));
