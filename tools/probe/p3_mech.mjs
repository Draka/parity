// OHLCV mechanics on JitoSOL/SOL orca (base=JitoSOL) and USDC/USDT raydium-clmm
import {cg,save,stats} from './lib.mjs';
const J='Hp53XEtt4S8SvPCXarsLSdGfZBuUr5mMmZmX2DRNXQKp', JM='J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn';
const U='BZtgQEyS6eXUXicYPHecYQ7PybqodXQMvkjUbP4R8mUU', USDC='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL='So11111111111111111111111111111111111111112';
const q=async(name,pool,tf,params)=>{const r=await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/${tf}`,params);
  save(`tests/fixtures/_mech/${name}.json`,r.json);
  const l=r.json?.data?.attributes?.ohlcv_list||[];
  console.log(name.padEnd(28),r.status,'n=',l.length,l.length?`first ${new Date(l[0][0]*1000).toISOString()} last ${new Date(l.at(-1)[0]*1000).toISOString()} c0=${l[0][4]} cl=${l.at(-1)[4]}`:JSON.stringify(r.json).slice(0,200));
  return l;};
await q('jito_day_usd',J,'day',{limit:1000,currency:'usd'});
await q('jito_day_token',J,'day',{limit:1000,currency:'token'});
await q('jito_day_token_quote',J,'day',{limit:1000,currency:'token',token:'quote'});
await q('jito_day_token_mint',J,'day',{limit:1000,currency:'token',token:JM});
await q('jito_day_token_solmint',J,'day',{limit:1000,currency:'token',token:SOL});
await q('jito_day_default',J,'day',{});
await q('jito_day_agg7',J,'day',{limit:1000,aggregate:7});
await q('jito_hour_1000',J,'hour',{limit:1000,currency:'token'});
await q('jito_hour_1000_vt',J,'hour',{limit:1000,currency:'token',include_empty_intervals:true});
const h=await q('jito_hour_default',J,'hour',{currency:'token'});
await q('jito_min_1000',J,'minute',{limit:1000,currency:'token'});
await q('jito_min_agg5',J,'minute',{limit:1000,aggregate:5,currency:'token'});
await q('jito_min_agg15',J,'minute',{limit:1000,aggregate:15,currency:'token'});
await q('jito_hour_agg4',J,'hour',{limit:1000,aggregate:4,currency:'token'});
// USDC/USDT pool, base = USDC
await q('usdcusdt_day_usd',U,'day',{limit:1000,currency:'usd'});
await q('usdcusdt_day_token',U,'day',{limit:1000,currency:'token'});
await q('usdcusdt_day_token_quote',U,'day',{limit:1000,currency:'token',token:'quote'});
console.log(stats.calls);
