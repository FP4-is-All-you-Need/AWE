import examples from './primePowerExamples.json' with {type:'json'};
import {factors,type Construction} from './visual.ts';

type Example = {count:number;planeTuples:number;residueLimbs:boolean};
const counts:Record<string,Example> = examples;

// Find the three stored products of a two-limb Karatsuba step: two direct
// products and a product of the two corresponding linear combinations.
function karatsubaTriple(c:Construction){
 if(!c.planes||c.denominator!==1||c.products.some(p=>p.numerator===null||p.numerator%c.modulus===0)||c.products.length!==5||c.weights.A.length!==3||c.weights.B.length!==3)return;
 const support=(p:number[])=>p.flatMap((x,i)=>x?[i]:[]);
 const terms=c.products.map((p,k)=>{
  const a=c.planes!.A[p.a],b=c.planes!.B[p.b];
  return {k,a:support(a),b:support(b),unit:a.every(x=>Math.abs(x)<=1)&&b.every(x=>Math.abs(x)<=1)};
 });
 for(const mixed of terms.filter(t=>t.a.length===2&&t.b.length===2)){
  const direct=terms.filter(t=>t.unit&&t.a.length===1&&mixed.a.includes(t.a[0])&&t.b.length===1&&mixed.b.includes(t.b[0]));
  if(direct.length===2&&direct[0].a[0]!==direct[1].a[0]&&direct[0].b[0]!==direct[1].b[0])return [...direct,mixed].map(t=>t.k);
 }
}

export function primePowerDetail(c:Construction){
 const fs=factors(c.modulus);
 if(fs.length!==1||fs[0].exponent===1)return;
 const m=BigInt(c.modulus);
 const terms=c.weights.A.flatMap((wa,i)=>c.weights.B.map((wb,j)=>({wa,wb,i,j,w:BigInt(wa)*BigInt(wb)})));
 const vanished=terms.filter(t=>t.w%m===0n);
 const zero=vanished.find(t=>t.w!==0n)??vanished[0];
 // For m = 2^e, the factor left after cancelling powers of two gives the
 // exact modulus needed for the limb product in the direct expansion.
 let lowBits:{i:number;j:number;bits:number;weight:string}|undefined;
 if(fs[0].prime===2)for(const {w,i,j} of terms){
  let r=w%m,bits=fs[0].exponent;
  if(!r)continue;
  while(r%2n===0n){r/=2n;bits--;}
  if(bits<fs[0].exponent&&(!lowBits||bits<lowBits.bits))lowBits={i,j,bits,weight:String(w)};
 }
 const direct=c.planes&&c.products.every(p=>c.planes!.A[p.a].filter(Boolean).length===1&&c.planes!.B[p.b].filter(Boolean).length===1);
 const folded=c.plane_moduli&&[...c.plane_moduli.A,...c.plane_moduli.B].some(f=>f<c.modulus);
 const method=direct?'direct':folded?'folded':'linear';
 return {zero,vanished:vanished.length,total:terms.length,lowBits,triple:zero&&karatsubaTriple(c),method,example:counts[c.id]} as const;
}
