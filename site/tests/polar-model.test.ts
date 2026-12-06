import test from 'node:test';
import assert from 'node:assert/strict';
import {cost,dominance,DEFAULT_COEFFICIENTS,groupRows,componentComparison,shift,type PolarRow} from '../src/polarModel.ts';
const sample=(id:string,m=6):PolarRow=>({id,m,vs:'2xE2M1',R:3,FA:2,FB:2,hA:0,hB:0,exact:true,weights:{A:[1,2],B:[1,2]},maxK:8192,model:{E32f:[1,1,1],E32i:[1,1,1],K32f:8192,K32i:8192,encA:3,encB:3,mP:[0,0,0,0],L:1,shiftLength:null},origin:null,inCatalog:true,source:''});
test('unmatched cost metadata stays unknown, and coefficient changes can reverse the preferred form',()=>{
 const a=sample('a'),b={...sample('b'),R:2,FA:5,FB:5};
 assert.equal(cost({...a,model:null},DEFAULT_COEFFICIENTS),null);
 assert.ok(cost(a,DEFAULT_COEFFICIENTS)!<cost(b,DEFAULT_COEFFICIENTS)!);
 assert.ok(cost(a,{...DEFAULT_COEFFICIENTS,wF:0})!>cost(b,{...DEFAULT_COEFFICIENTS,wF:0})!);
 assert.equal(cost(a,{...DEFAULT_COEFFICIENTS,wF:0,wM:0,wA:0}),3);
});
test('ten-measure dominance cannot cross the checked value set or modulus',()=>{
 const a=sample('a'),better={...sample('b'),R:2};
 assert.equal(dominance([a,better],DEFAULT_COEFFICIENTS).get('a'),'b');
 assert.equal(dominance([a,{...better,vs:'8xE2M3'}],DEFAULT_COEFFICIENTS).size,0);
 assert.equal(dominance([a,{...better,m:7}],DEFAULT_COEFFICIENTS).size,0);
});
test('a missing CRT component cannot create a saving, and known component minima add',()=>{
 const a=sample('a'),p={...sample('p',2),R:2},q={...sample('q',3),R:2};
 const unknown=componentComparison(6,groupRows([a,p]),DEFAULT_COEFFICIENTS);
 assert.equal(unknown.sum,null);assert.equal(unknown.saving,null);
 const known=componentComparison(6,groupRows([a,p,q]),DEFAULT_COEFFICIENTS);
 assert.deepEqual(known.components,[2,3]);assert.equal(known.sum,4);assert.equal(known.saving,1);
});
test('a composite saves products only against its cheapest coprime split, a composite part counting as one modulus',()=>{
 const two={...sample('two',2),R:1},three={...sample('three',3),R:1},five={...sample('five',5),R:1},six={...sample('six',6),R:1};
 const tie={...sample('tie',30),R:2},fewer={...sample('fewer',30),R:1};
 const same=componentComparison(30,groupRows([tie,two,three,five,six]),DEFAULT_COEFFICIENTS);
 assert.equal(same.sum,3);assert.equal(same.split?.total,2);assert.deepEqual(same.split?.parts.map(r=>r.m).sort((x,y)=>x-y),[5,6]);assert.equal(same.saving,0);
 const less=componentComparison(30,groupRows([fewer,two,three,five,six]),DEFAULT_COEFFICIENTS);
 assert.equal(less.saving,1);assert.equal(less.shape,'range');assert.equal(same.shape,null);
});
test('a composite at the count of its largest factor fits in that range; one below the largest factor plus the others shares products',()=>{
 const two={...sample('two',2),R:1},seventeen={...sample('seventeen',17),R:3},three={...sample('three',3),R:2},five={...sample('five',5),R:2};
 const range=componentComparison(34,groupRows([{...sample('ride',34),R:3},two,seventeen]),DEFAULT_COEFFICIENTS);
 assert.equal(range.saving,1);assert.equal(range.shape,'range');
 const shared=componentComparison(15,groupRows([{...sample('share',15),R:3},three,five]),DEFAULT_COEFFICIENTS);
 assert.equal(shared.saving,1);assert.equal(shared.shape,'shared');
});
test('two-sided shifts of an even modulus use an even block length',()=>{
 const r={...sample('r',20),hA:2,hB:2};
 assert.deepEqual(shift(r),{L:6,k:2});
});
