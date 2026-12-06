import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {unusedLimbs,withoutUnusedLimbs} from '../src/unusedLimbs.ts';
import {formConstruction} from '../src/formConstruction.ts';
import {formRows,type FormSolution} from '../src/modularForms.ts';
import {fromCanonical,residual,type Construction} from '../src/visual.ts';
import type {ModularSolution} from '../src/modular.ts';

const read=(name:string)=>JSON.parse(fs.readFileSync(new URL('../../data/modular/'+name,import.meta.url),'utf8'));
// every chunk listed in forms-index.json (chunk names follow the modulus ranges, so they change when constructions are added)
const all:FormSolution[]=read('forms-index.json').chunks.flatMap((c:{path:string})=>read(c.path).solutions);
const small=all.filter(s=>s.modulus<=69),middle=all.filter(s=>s.modulus>=286&&s.modulus<=728);
const find=(list:FormSolution[],prefix:string)=>list.find(s=>s.id.startsWith(prefix))!;
const holds=(s:FormSolution)=>residual({modulus:s.modulus,weights:s.weights,planes:s.planes,products:s.products.map(p=>({...p,group:null})),denominator:s.denominator} as Construction)!.every(row=>row.every(v=>v==='0'));

test('a limb of weight 0 that never reaches a product is left out with its zero plane and product',()=>{
 const raw=find(small,'awem2_9fa03837'),s=withoutUnusedLimbs(raw);
 assert.deepEqual(unusedLimbs(raw),{A:[1],B:[1]});
 assert.deepEqual(s.weights,{A:[1],B:[1]});assert.deepEqual(s.planes,{A:[[1]],B:[[1]]});assert.deepEqual(s.products,[{a:0,b:0,numerator:1}]);
 assert.deepEqual(s.plane_moduli,{A:[4],B:[4]});assert.deepEqual(s.encoding!.A,[[0],[1],[-2],[-1]]);
 assert.deepEqual(raw.weights,{A:[1,0],B:[1,0]});
 const c=formConstruction(raw);assert.equal(c.id,raw.id);assert.equal(c.products.length,1);assert.equal(c.faces_a,1);assert.equal(c.additional?.omitted_limbs,2);
 assert.ok(residual(c)!.every(row=>row.every(v=>v==='0')));
 const five=formConstruction(find(small,'awem2_50b57013'));assert.deepEqual(five.weights,{A:[1],B:[1]});assert.equal(five.products.length,1);
});
test('a limb of weight 0 that planes use is kept',()=>{
 const raw=find(middle,'awem2_a4b935b5');assert.equal(withoutUnusedLimbs(raw),raw);
 const c=formConstruction(raw);assert.deepEqual(c.weights.A,[0,1,16]);assert.equal(c.additional?.omitted_limbs,undefined);
});
test('leaving out unused limbs keeps every checked identity',()=>{
 let changed=0;
 for(const raw of [...small,...middle]){
  const s=withoutUnusedLimbs(raw);if(s===raw)continue;changed++;
  assert.deepEqual(unusedLimbs(s),{A:[],B:[]},raw.id);
  if(holds(raw))assert.ok(holds(s),raw.id);
 }
 assert.ok(changed>100);
});
test('saved FP6 constructions leave out unused limbs too',()=>{
 const fp6:ModularSolution[]=read('fp6-sets.json').solutions;
 for(const id of ['awem2_e2c6d242','awem2_6162bfa1']){
  const c=fromCanonical(fp6.find(s=>s.id.startsWith(id))!);
  assert.deepEqual(c.weights,{A:[1],B:[1]});assert.equal(c.shape,'one');assert.equal(c.additional?.omitted_limbs,2);assert.deepEqual(c.canonical!.encoding.A[1],[1]);
 }
});
test('the display indexes count every construction as the site shows it',()=>{
 const index=read('forms-index.json'),polar=JSON.parse(fs.readFileSync(new URL('../../data/visualization/polar-catalog.json',import.meta.url),'utf8')).rows;
 const forms:FormSolution[]=index.chunks.flatMap((c:{path:string})=>read(c.path).solutions);
 const records=new Map<string,FormSolution|ModularSolution>([...forms,...read('fp6-sets.json').solutions].map(s=>[s.id,s]));
 const counts=(s:FormSolution|ModularSolution)=>{const v=withoutUnusedLimbs(s);return {weights:v.weights,R:v.products.length,FA:v.planes.A.length,FB:v.planes.B.length};};
 let rows=0,powers=0;
 for(const r of polar){const s=records.get(r.id);if(!s)continue;assert.deepEqual({weights:r.weights,R:r.R,FA:r.FA,FB:r.FB},counts(s),r.id);rows++;}
 for(const f of index.prime_powers){const s=records.get(f.id);if(!s)continue;const c=counts(s);assert.deepEqual([f.products,f.planes],[c.R,[c.FA,c.FB]],f.id);powers++;}
 assert.ok(rows>11000&&powers>600);
 // The list and the polar index leave out the same rows.
 const indexed=new Set(polar.map((r:{id:string})=>r.id));
 const listed=new Set([...new Set(forms.map(s=>s.plane_sets.A[0]))].flatMap(set=>formRows(forms.filter(s=>s.plane_sets.A[0]===set),{range:'',set,holeFree:false},{}).map(r=>r.id)));
 assert.deepEqual(forms.filter(s=>listed.has(s.id)!==indexed.has(s.id)).map(s=>s.id),[]);assert.equal(forms.length-listed.size,24);
 assert.ok(index.prime_powers.every((f:{id:string;kind:string})=>f.kind==='excluded'||listed.has(f.id)));
 assert.deepEqual(index.prime_powers.filter((f:{modulus:number;value_set:string})=>f.modulus===4&&f.value_set==='8xE2M3').map((f:{products:number})=>f.products),[1]);
});
test('the list shows a construction once when leaving out unused limbs makes two rows the same',()=>{
 const rows=formRows(small,{range:'4',set:'2xE2M1',holeFree:false},{});
 assert.ok(rows.some(r=>r.id.startsWith('awem2_16fdd925')));assert.ok(!rows.some(r=>r.id.startsWith('awem2_9fa03837')));
 assert.equal(rows.find(r=>r.id.startsWith('awem2_16fdd925'))!.products,1);
});
