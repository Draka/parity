// Live-price endpoints: pools/multi (current price of every reference pool in partner units, one call) + response headers + simple/price.
import {cg,save,stats} from './lib.mjs';
import {POOLS} from './pools.mjs';
import fs from 'node:fs';
const KEY=fs.readFileSync('/Volumes/Extra1G/www/solana/.env','utf8').match(/^COINGECKO_API_KEY=(.*)$/m)[1].trim().replace(/^["']|["']$/g,'');
const ids=[...new Set(POOLS.map(p=>p[1]))];
console.log('distinct reference pools',ids.length);
const u=new URL('https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/multi/'+ids.slice(0,30).join(','));
const r=await fetch(u,{headers:{'x-cg-pro-api-key':KEY,accept:'application/json'}});
const hdr=Object.fromEntries([...r.headers].filter(([k])=>!/set-cookie|cf-ray|report-to|nel|alt-svc/i.test(k)));
const j=await r.json();
console.log('status',r.status,'pools returned',j.data?.length);
console.log('headers',JSON.stringify(hdr));
// redact: ensure the key is not in the saved headers
save('tests/fixtures/_all/pools_multi.json',j);
save('tests/fixtures/_mech/response_headers_example.json',hdr);
const a=j.data?.[0]?.attributes;console.log(Object.keys(a||{}));
console.log(JSON.stringify({name:a.name,base_token_price_usd:a.base_token_price_usd,base_token_price_native_currency:a.base_token_price_native_currency,base_token_price_quote_token:a.base_token_price_quote_token,quote_token_price_base_token:a.quote_token_price_base_token,reserve_in_usd:a.reserve_in_usd,volume_usd:a.volume_usd,price_change_percentage:a.price_change_percentage,transactions:a.transactions}));
// does it include last-trade freshness? check for any timestamp field
console.log('has updated/last fields:',Object.keys(a).filter(k=>/time|updated|last/i.test(k)));
const s=await cg('/simple/price',{ids:'bitcoin,solana,usd-coin',vs_currencies:'usd,eur',include_last_updated_at:true,precision:'full'});
console.log(JSON.stringify(s.json));
console.log(stats.calls);
