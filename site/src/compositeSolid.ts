import {moleculeSharing,type MoleculeSource} from './moleculeModel.ts';

/** The three cube faces seen from the front; plates of the solid view lie on them. */
export type Face='top'|'left'|'right';
/** A half-open range of positions on a plate, in the plate's limb order. */
export type Span=[number,number];
export type SolidProduct={t:number;name:string;coefficient:string;rows:Span;cols:Span;planeA:number[];planeB:number[]};
/** One prime-power component: its limb-pair grid, the products drawn on it (single cells) or behind it (sums of limbs,
 * as layers), and the cells of products it shares with other components. */
export type SolidPlate={component:number;modulus:number;face:Face;products:number;limbsA:number[];limbsB:number[];weightsA:number[];weightsB:number[];cells:SolidProduct[];layers:SolidProduct[];shared:{t:number;rows:Span;cols:Span}[]};
/** A product used by several components, drawn once between their plates. */
export type SolidBlock={t:number;name:string;coefficient:string;planeA:number[];planeB:number[];members:{plate:number;rows:Span;cols:Span}[]};
export type SolidSide={plates:SolidPlate[];blocks:SolidBlock[];products:number};
/** Before: one construction per component, to be combined by the Chinese remainder theorem. After: the combined
 * construction on the same plates. */
export type SolidView={before:SolidSide;after:SolidSide};

const FACES:Record<number,Face[]>={2:['left','right'],3:['top','left','right']};
const coefficientText=(numerator:number,denominator:number)=>(numerator<0?'−':'')+Math.abs(numerator)+(denominator===1?'':'/'+denominator);
/** The ordered selections of `k` of the items, all of them by default. */
export function permutations<T>(items:T[],k=items.length):T[][]{
 return k?items.flatMap((x,i)=>permutations(items.filter((_,j)=>j!==i),k-1).map(rest=>[x,...rest])):[[]];
}
/** A non-negative integer in subscript digits, for example 12 → "₁₂". */
export const subscript=(n:number)=>String(n).split('').map(d=>'₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');
const contiguous=(order:number[],set:number[])=>{const positions=set.map(x=>order.indexOf(x)).sort((a,b)=>a-b);return positions.every((p,i)=>p===positions[0]+i);};
const span=(order:number[],set:number[]):Span=>{const positions=set.map(x=>order.indexOf(x));return [Math.min(...positions),Math.max(...positions)+1];};

/** A limb order in which every product covers consecutive positions, with the shared products as close to the first
 * position as possible; null when no order does. */
function limbOrder(limbs:number[],sets:number[][],shared:number[][]):number[]|null{
 let best:number[]|null=null,score=Infinity;
 for(const order of permutations(limbs)){
  if(!sets.every(s=>contiguous(order,s)))continue;
  const value=shared.reduce((n,s)=>n+span(order,s)[0],0);
  if(value<score){best=order;score=value;}
 }
 return best;
}
type Footprint={t:number;rows:number[];cols:number[]};
/** The cells of each product in one component: rows × columns of nonzero terms, or null when they are not a rectangle. */
function footprints(cellTerms:(boolean|null)[][][][],component:number):Footprint[]|null{
 const out:Footprint[]=[];
 const products=cellTerms[0]?.[0]?.length??0;
 for(let t=0;t<products;t++){
  const cells:[number,number][]=[];
  cellTerms.forEach((row,a)=>row.forEach((terms,b)=>{if(terms[t][component]===true)cells.push([a,b]);}));
  if(!cells.length)continue;
  const rows=[...new Set(cells.map(c=>c[0]))],cols=[...new Set(cells.map(c=>c[1]))];
  if(cells.length!==rows.length*cols.length)return null;
  out.push({t,rows,cols});
 }
 return out;
}
function plate(source:MoleculeSource,component:number,modulus:number,face:Face,feet:Footprint[],sharedIds:Set<number>,name:(t:number)=>string):SolidPlate|null{
 const shared=feet.filter(f=>sharedIds.has(f.t));
 const orderA=limbOrder([...new Set(feet.flatMap(f=>f.rows))].sort((a,b)=>a-b),feet.map(f=>f.rows),shared.map(f=>f.rows));
 const orderB=limbOrder([...new Set(feet.flatMap(f=>f.cols))].sort((a,b)=>a-b),feet.map(f=>f.cols),shared.map(f=>f.cols));
 if(!orderA||!orderB||orderA.length>4||orderB.length>4)return null;
 const drawn=feet.filter(f=>!sharedIds.has(f.t)).map(f=>{const p=source.products[f.t];
  return {t:f.t,name:name(f.t),coefficient:coefficientText(p.numerator,source.denominator),rows:span(orderA,f.rows),cols:span(orderB,f.cols),planeA:source.planes.A[p.a],planeB:source.planes.B[p.b]};});
 const layers=drawn.filter(p=>p.rows[1]-p.rows[0]>1||p.cols[1]-p.cols[0]>1);
 if(layers.length>3)return null;
 return {component,modulus,face,products:drawn.length,limbsA:orderA,limbsB:orderB,weightsA:orderA.map(i=>source.weights.A[i]),weightsB:orderB.map(i=>source.weights.B[i]),
  cells:drawn.filter(p=>!layers.includes(p)),layers,shared:shared.map(f=>({t:f.t,rows:span(orderA,f.rows),cols:span(orderB,f.cols)}))};
}

/** Constructions of one component with the same product count, simplest to draw first: fewest products over several
 * limbs, then fewest nonzero plane coefficients, then the smallest coefficients; ties keep the given order. */
export function bySimplicity(candidates:MoleculeSource[]):MoleculeSource[]{
 const layers=(s:MoleculeSource)=>s.products.filter(p=>s.planes.A[p.a].filter(Boolean).length>1||s.planes.B[p.b].filter(Boolean).length>1).length;
 const planes=(s:MoleculeSource)=>[...s.planes.A,...s.planes.B].flat();
 const key=(s:MoleculeSource)=>[layers(s),planes(s).filter(Boolean).length,planes(s).reduce((n,c)=>n+Math.abs(c),0)];
 return candidates.map((s,i)=>({s,i,k:key(s)})).sort((x,y)=>x.k[0]-y.k[0]||x.k[1]-y.k[1]||x.k[2]-y.k[2]||x.i-y.i).map(x=>x.s);
}

/** The view for a combined construction and, per component, the candidate constructions with the fewest products, or
 * null when it cannot be drawn this way: two or three components, every reduction checked, products covering rectangles
 * of at most four limbs a side. Each component shows its simplest candidate that can be drawn. */
export function solidView(combined:MoleculeSource,components:number[],candidates:MoleculeSource[][]):SolidView|null{
 const faces=FACES[components.length];
 if(!faces||candidates.length!==components.length)return null;
 const sharing=moleculeSharing(combined,components);
 if(sharing.status.some(s=>s!=='checked'))return null;
 const feet=components.map((_,c)=>footprints(sharing.cellTerms,c));
 if(feet.some(f=>!f))return null;
 const sharedIds=new Set(sharing.terms.flatMap((uses,t)=>uses.filter(u=>u===true).length>1?[t]:[]));
 const afterPlates=components.map((modulus,c)=>plate(combined,c,modulus,faces[c],feet[c]!,sharedIds,t=>'T'+t));
 // The separate constructions number their products on from U1, across components.
 let next=1;
 const beforePlates=candidates.map((list,c)=>{
  for(const part of bySimplicity(list)){
   const own=moleculeSharing(part,[components[c]]),cells=own.status[0]==='checked'?footprints(own.cellTerms,0):null,first=next;
   const drawn=cells&&plate(part,c,components[c],faces[c],cells,new Set(),t=>'U'+(first+t));
   if(drawn){next+=part.products.length;return {...drawn,products:part.products.length};}
  }
  return null;
 });
 if(afterPlates.some(p=>!p)||beforePlates.some(p=>!p))return null;
 const after=afterPlates as SolidPlate[],before=beforePlates as SolidPlate[];
 const blocks=[...sharedIds].sort((a,b)=>a-b).map(t=>({t,name:'T'+t,coefficient:coefficientText(combined.products[t].numerator,combined.denominator),planeA:combined.planes.A[combined.products[t].a],planeB:combined.planes.B[combined.products[t].b],
  members:after.flatMap((p,i)=>p.shared.filter(s=>s.t===t).map(s=>({plate:i,rows:s.rows,cols:s.cols})))}));
 return {before:{plates:before,blocks:[],products:before.reduce((n,p)=>n+p.products,0)},after:{plates:after,blocks,products:combined.products.length}};
}
/** A plane as text, for example "a₀ + 11a₁". */
export function planeText(coefficients:number[],limb:'a'|'b'):string{
 return coefficients.flatMap((c,i)=>c?[{c,i}]:[]).map(({c,i},k)=>(k?(c<0?' − ':' + '):(c<0?'−':''))+(Math.abs(c)===1?'':Math.abs(c))+limb+subscript(i)).join('');
}
