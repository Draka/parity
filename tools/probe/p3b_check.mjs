import fs from 'node:fs';import {POOLS} from './pools.mjs';import {ROOT} from './lib.mjs';
const all=new Set();for(const d of fs.readdirSync(ROOT+'/tests/fixtures'))for(const f of fs.readdirSync(ROOT+'/tests/fixtures/'+d))if(/pools_/.test(f)){for(const x of JSON.parse(fs.readFileSync(`${ROOT}/tests/fixtures/${d}/${f}`)).data)all.add(x.attributes.address)}
for(const p of POOLS)if(!all.has(p[1]))console.log('MISSING',p[0],p[1]);
