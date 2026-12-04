// Which unit is `volume` in when currency=token? Compare with currency=usd for the same hours.
import {cg,save,load,ASSETS} from './lib.mjs';
const mint=Object.fromEntries(ASSETS.map(a=>[a[0],a[1]]));
const res=[];
for(const [a,pool,desc] of [['EURC','2zVV22uNWdJNmkXpj5vCrMzwHGBoJdsyV7qACh29sK1w','asset=quote, partner USDC'],['WBTC','53oyyjgybx6dH7i5aGeKfBUi3xPJQDeBkaENPri57x2H','asset=quote, partner cbBTC'],['cbBTC','CeaZcxBNLpJWtxzt58qQmfMBtJY8pQLvursXTJYGQpbN','asset=base, partner SOL'],['USDe','FXPopoKVLHeXonysHMEonZZJ4nsUdFqr4RpFuAvLUvFB','asset=base, partner PYUSD']]){
  const u=await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/hour`,{limit:1000,currency:'usd'});
  const ul=new Map((u.json.data.attributes.ohlcv_list).map(c=>[c[0],c]));
  const t=load(`tests/fixtures/${a}/ohlcv_${pool.slice(0,8)}_hour.json`).list.filter(c=>ul.has(c[0])&&c[5]>0).slice(0,400);
  const ratios=t.map(c=>ul.get(c[0])[5]/c[5]).sort((x,y)=>x-y);
  const px=t.map(c=>ul.get(c[0])[4]/c[4]).sort((x,y)=>x-y);
  const m=ratios[ratios.length>>1];
  res.push({asset:a,pool,desc,n:t.length,volUsd_over_volToken_median:m,priceUsd_over_priceToken_median:px[px.length>>1]});
  console.log(a,desc,'n',t.length,'vol usd/token median',m,'price usd/token median',px[px.length>>1]);
  save(`tests/fixtures/${a}/ohlcv_${pool.slice(0,8)}_hour_usdmode_sample.json`,{pool,list:[...ul.values()].slice(0,72)});
}
save('tests/fixtures/_mech/volume_units.json',res);
