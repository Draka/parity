import fs from 'node:fs';
const env = fs.readFileSync('/Volumes/Extra1G/www/solana/.env','utf8');
const KEY = env.match(/^COINGECKO_API_KEY=(.*)$/m)[1].trim().replace(/^["']|["']$/g,'');
export const ROOT='/Volumes/Extra1G/www/solana/parity';
export const stats={calls:0,errors:0,headers:null};
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const ASSETS=[
 ['USDC','EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v','usd'],
 ['USDT','Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB','usd'],
 ['PYUSD','2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo','usd'],
 ['USDe','DEkqHyPN7GMRJ5cArtQFAWefqbZb33Hyf6s5iCwjEonT','usd'],
 ['EURC','HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr','eur'],
 ['cbBTC','cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij','btc'],
 ['WBTC','3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh','btc'],
 ['JitoSOL','J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn','sol'],
 ['mSOL','mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So','sol'],
 ['bSOL','bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1','sol'],
 ['JupSOL','jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v','sol'],
 ['INF','5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm','sol'],
];
let last=0;
export async function cg(path,params={},{base='https://pro-api.coingecko.com/api/v3'}={}){
  const u=new URL(base+path);
  for(const[k,v]of Object.entries(params)) if(v!==undefined) u.searchParams.set(k,v);
  for(let a=0;a<4;a++){
    const w=Math.max(0,last+120-Date.now()); if(w) await sleep(w); last=Date.now();
    stats.calls++;
    const r=await fetch(u,{headers:{'x-cg-pro-api-key':KEY,accept:'application/json'}});
    if(!stats.headers) stats.headers=Object.fromEntries([...r.headers].filter(([k])=>/credit|rate|limit|remaining|cost/i.test(k)));
    if(r.status===429){await sleep(3000*(a+1));continue;}
    const t=await r.text(); let j; try{j=JSON.parse(t)}catch{j={raw:t.slice(0,300)}}
    return {status:r.status,json:j};
  }
  stats.errors++; return {status:429,json:null};
}
export async function rpc(method,params,url='https://api.mainnet-beta.solana.com'){
  for(let a=0;a<5;a++){
    const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
    if(r.status===429){await sleep(1500*(a+1));continue;}
    return r.json();
  }
}
export const save=(p,o)=>{p=p.startsWith('/')?p:ROOT+'/'+p;fs.mkdirSync(p.replace(/\/[^/]+$/,''),{recursive:true});fs.writeFileSync(p,JSON.stringify(o))};
export const load=p=>JSON.parse(fs.readFileSync(p.startsWith('/')?p:ROOT+'/'+p,'utf8'));
