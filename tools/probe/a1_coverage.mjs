import fs from 'node:fs';import {ROOT,load} from './lib.mjs';import {POOLS} from './pools.mjs';
const NOW=Math.floor(Date.now()/1000), H=3600;
const end=Math.floor(NOW/H)*H, start=end-90*24*H;
console.log('asset pool dex | hrs in 90d (of 2160) | missing | zero-vol rows | oldest hour | page overlap | median $vol/h | 90d vol $M | day rows, day oldest');
for(const [a,p,pt,dex] of POOLS){
  const h=load(`tests/fixtures/${a}/ohlcv_${p.slice(0,8)}_hour.json`), d=load(`tests/fixtures/${a}/ohlcv_${p.slice(0,8)}_day.json`);
  const l=h.list.filter(c=>c[0]>=start&&c[0]<=end), set=new Set(l.map(c=>c[0]));
  let miss=0;for(let t=start;t<=end;t+=H)if(!set.has(t))miss++;
  const z=l.filter(c=>c[5]===0).length, vs=l.map(c=>c[5]).sort((x,y)=>x-y);
  const old=h.list.length?new Date(Math.min(...h.list.map(c=>c[0]))*1000).toISOString().slice(0,10):'-';
  const dold=d.list.length?new Date(Math.min(...d.list.map(c=>c[0]))*1000).toISOString().slice(0,10):'-';
  console.log(a.padEnd(7),p.slice(0,6),dex.padEnd(12),'|',l.length,'|',miss,'|',z,'|',old,'|',(vs[vs.length>>1]||0).toFixed(0),'|',(vs.reduce((x,y)=>x+y,0)/1e6).toFixed(1),'|',d.list.length,dold);
}
