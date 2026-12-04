// Decode fair SOL-per-token rates from the saved raw accounts.
import {load} from './lib.mjs';import {b58} from './b58.mjs';
const f=load('tests/fixtures/_chain/accounts_and_supply.json');
const buf=k=>Buffer.from(f.accounts[k].data[0],'base64');
const out={};
for(const [asset,k] of [['JitoSOL','JitoSOL_pool'],['bSOL','bSOL_pool'],['JupSOL','JupSOL_pool']]){
  const b=buf(k);const tl=b.readBigUInt64LE(258),ts=b.readBigUInt64LE(266);
  // spl-stake-pool: account_type u8 @0, manager 1, staker 33, stake_deposit_authority 65, bump 97, validator_list 98, reserve_stake 130, pool_mint 162, manager_fee_account 194, token_program 226, total_lamports 258, pool_token_supply 266, last_update_epoch 274
  out[asset]={sol_per_token:Number(tl)/Number(ts),total_lamports:tl.toString(),pool_token_supply:ts.toString(),last_update_epoch:b.readBigUInt64LE(274).toString(),pool_mint:b58(b.subarray(162,194)),acct_type:b[0],ctx_slot:f.accounts[k].context.slot};
}
// Marinade state: find fields. Layout (anchor): disc 8, msol_mint 32, admin 32, operational_sol 32, treasury_msol 32, ...
{const b=buf('mSOL_marinade_state');console.log('marinade len',b.length,'msol_mint',b58(b.subarray(8,40)));
 // scan u64s: msol_supply must match getTokenSupply
 const sup=BigInt(f.supply.mSOL.value.amount);const hits=[];
 for(let o=8;o+8<=b.length;o++){const v=b.readBigUInt64LE(o);if(v>sup-sup/200n&&v<sup+sup/200n)hits.push([o,v.toString()]);}
 console.log('u64 near msol supply',hits);
 const ph=[];for(let o=8;o+8<=b.length;o++){const v=Number(b.readBigUInt64LE(o));const r=v/2**32;if(r>1.3&&r<1.6)ph.push([o,r]);}
 console.log('u64/2^32 in 1.3..1.6',ph);
 out._marinade=b;}
{const b=buf('INF_pool_state');console.log('inf len',b.length,'total_sol_value',b.readBigUInt64LE(0));
 for(let o=0;o+32<=b.length;o+=1){const s=b58(b.subarray(o,o+32));if(s==='5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm')console.log('INF mint at',o)}
 const tsv=b.readBigUInt64LE(0);out.INF={sol_per_token:Number(tsv)/Number(f.supply.INF.value.amount),total_sol_value:tsv.toString(),inf_supply:f.supply.INF.value.amount};}
delete out._marinade;
console.log(out);
