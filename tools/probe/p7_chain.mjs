// On-chain reads: stake pool accounts, Marinade state, Sanctum Infinity pool state, token supplies. Saves raw base64.
import {rpc,save,ASSETS,sleep} from './lib.mjs';
const ACCTS={
  JitoSOL_pool:'Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb',
  bSOL_pool:'stk9ApL5HeVAwPLr3TLhDXdZS8ptVu7zp6ov8HFDuMi',
  JupSOL_pool:'8VpRhuxa7sUUepdY3kQiTmX9rS5vx4WgaXiAnXq4KCtr',
  mSOL_marinade_state:'8szGkuLTAux9XMgZ2vtY39jVSowEcpBfFfD8hXSEqdGC',
  INF_pool_state:'AYhux5gJzCoeoc1PoJ1VxwPDe22RwcvpHviLDD1oCGvW',
};
const out={fetched:new Date().toISOString(),accounts:{},supply:{}};
for(const[k,a]of Object.entries(ACCTS)){
  const r=await rpc('getAccountInfo',[a,{encoding:'base64',commitment:'finalized'}]);
  out.accounts[k]={address:a,context:r.result?.context,owner:r.result?.value?.owner,lamports:r.result?.value?.lamports,dataLen:r.result?.value?.data?.[0]?Buffer.from(r.result.value.data[0],'base64').length:null,data:r.result?.value?.data};
  console.log(k,r.result?.value?.owner,out.accounts[k].dataLen);await sleep(300);
}
for(const[s,m]of ASSETS){
  const r=await rpc('getTokenSupply',[m,{commitment:'finalized'}]);
  out.supply[s]={mint:m,context:r.result?.context,value:r.result?.value};
  console.log(s,JSON.stringify(r.result?.value));await sleep(300);
}
save('tests/fixtures/_chain/accounts_and_supply.json',out);
