// Off-chain references: coin ids from onchain token info, 90d auto-hourly and 365d daily market_chart per coin, BTC usd/eur, SOL usd, exchange_rates, simple/price.
import {cg,save,ASSETS,stats} from './lib.mjs';
const ids={};
for(const [s,m] of ASSETS){
  const r=await cg(`/onchain/networks/solana/tokens/${m}/info`);
  const a=r.json?.data?.attributes||{};
  save(`tests/fixtures/${s}/token_info.json`,r.json);
  ids[s]=a.coingecko_coin_id; console.log(s,r.status,a.coingecko_coin_id,a.gt_score,a.decimals,a.mint_authority,a.freeze_authority);
}
save('tests/fixtures/_all/coin_ids.json',ids);
const extra=[['bitcoin','usd'],['bitcoin','eur'],['solana','usd']];
for(const [s,id] of Object.entries(ids)){ if(!id) continue;
  const h=await cg(`/coins/${id}/market_chart`,{vs_currency:s==='EURC'?'eur':'usd',days:90});
  save(`tests/fixtures/${s}/cg_chart_90d.json`,h.json);
  const d=await cg(`/coins/${id}/market_chart`,{vs_currency:s==='EURC'?'eur':'usd',days:365,interval:'daily'});
  save(`tests/fixtures/${s}/cg_chart_365d_daily.json`,d.json);
  console.log(s,id,h.status,h.json.prices?.length,d.status,d.json.prices?.length);
}
for(const [id,vs] of extra){
  const h=await cg(`/coins/${id}/market_chart`,{vs_currency:vs,days:90});
  save(`tests/fixtures/_refs/${id}_${vs}_90d.json`,h.json);
  const d=await cg(`/coins/${id}/market_chart`,{vs_currency:vs,days:365,interval:'daily'});
  save(`tests/fixtures/_refs/${id}_${vs}_365d_daily.json`,d.json);
  console.log(id,vs,h.status,h.json.prices?.length,d.status,d.json.prices?.length);
}
save('tests/fixtures/_refs/simple_price.json',(await cg('/simple/price',{ids:'bitcoin,solana,usd-coin,tether,euro-coin',vs_currencies:'usd,eur',include_last_updated_at:true,precision:'full'})).json);
save('tests/fixtures/_refs/exchange_rates.json',(await cg('/exchange_rates')).json);
console.log(stats.calls);
