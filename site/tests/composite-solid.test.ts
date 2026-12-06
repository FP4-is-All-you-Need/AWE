import assert from 'node:assert/strict';
import test from 'node:test';
import {bySimplicity,permutations,planeText,solidView,subscript} from '../src/compositeSolid.ts';
import type {MoleculeSource} from '../src/moleculeModel.ts';

const both=<T>(v:T)=>({A:v,B:v});
// Modulus 7429 = 17 · 19 · 23 in 7 products (a construction of the forms catalog, data/modular/forms-*.json).
const combined:MoleculeSource={id:'m7429',modulus:7429,denominator:1,weights:both([1,4370,2737,646]),
 planes:both([[1,0,0,0],[0,1,0,0],[1,11,0,0],[0,0,1,0],[5,0,1,0],[0,0,0,1],[1,0,0,1]]),plane_moduli:both([7429,17,17,19,19,23,23]),
 products:[6209,874,1748,6647,3519,646,646].map((numerator,i)=>({a:i,b:i,numerator}))};
const karatsuba=(modulus:number,w:number,c:number[],planes=[[1,0],[0,1],[1,1]]):MoleculeSource=>({id:'m'+modulus+'w'+w,modulus,denominator:1,weights:both([1,w]),planes:both(planes),products:c.map((numerator,i)=>({a:i,b:i,numerator}))});
const parts=[[karatsuba(17,4,[-3,-5,4])],[karatsuba(19,7,[18,8,3],[[1,0],[2,1],[3,-1]]),karatsuba(19,2,[-1,2,2])],[karatsuba(23,2,[-1,2,2])]];

test('the combined construction shares one block and keeps one cell and one layer per component',()=>{
 const v=solidView(combined,[17,19,23],parts);assert.ok(v);
 assert.equal(v.before.products,9);assert.equal(v.after.products,7);
 assert.deepEqual(v.after.plates.map(p=>p.face),['top','left','right']);
 assert.deepEqual(v.after.plates.map(p=>[p.limbsA,p.weightsA]),[[[0,1],[1,4370]],[[0,2],[1,2737]],[[0,3],[1,646]]]);
 assert.deepEqual(v.after.blocks.map(b=>[b.name,b.coefficient,b.members.map(m=>[m.plate,m.rows,m.cols])]),[['T0','6209',[[0,[0,1],[0,1]],[1,[0,1],[0,1]],[2,[0,1],[0,1]]]]]);
 assert.deepEqual(v.after.plates.map(p=>[p.cells.map(c=>[c.name,c.rows,c.cols]),p.layers.map(l=>[l.name,l.rows,l.cols])]),
  [[[['T1',[1,2],[1,2]]],[['T2',[0,2],[0,2]]]],[[['T3',[1,2],[1,2]]],[['T4',[0,2],[0,2]]]],[[['T5',[1,2],[1,2]]],[['T6',[0,2],[0,2]]]]]);
});
test('each component shows its simplest construction, numbered across components',()=>{
 const v=solidView(combined,[17,19,23],parts)!;
 assert.deepEqual(v.before.plates.map(p=>p.weightsA),[[1,4],[1,2],[1,2]]);
 assert.deepEqual(v.before.plates.flatMap(p=>[...p.cells,...p.layers].map(c=>c.name+':'+c.coefficient)).sort(),['U1:−3','U2:−5','U3:4','U4:−1','U5:2','U6:2','U7:−1','U8:2','U9:2']);
 assert.equal(bySimplicity(parts[1])[0].weights.A[1],2);
 assert.deepEqual(v.before.plates.map(p=>p.products),[3,3,3]);
 assert.equal(v.before.plates.reduce((n,p)=>n+p.products,0),v.before.products);
});
test('permutations and subscripts',()=>{
 assert.deepEqual(permutations([1,2,3],2),[[1,2],[1,3],[2,1],[2,3],[3,1],[3,2]]);
 assert.equal(permutations([1,2,3]).length,6);
 assert.equal(subscript(120),'₁₂₀');
});
test('a missing list of component constructions, or an empty one, gives no view',()=>{
 assert.equal(solidView(combined,[17,19,23],[parts[0],parts[1]]),null);
 assert.equal(solidView(combined,[17,19,23],[parts[0],parts[1],[]]),null);
});
test('planes read as sums of limbs',()=>{
 assert.equal(planeText([1,11,0,0],'a'),'a₀ + 11a₁');assert.equal(planeText([3,-1],'b'),'3b₀ − b₁');assert.equal(planeText([0,0,-1],'a'),'−a₂');
});
