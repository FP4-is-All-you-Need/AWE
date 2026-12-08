import {factors} from './visual.ts';
import {vanishingPowers} from './shapeFormula.ts';
import {accumulable} from './accumulation.ts';
export type ValueSet='2xE2M1'|'8xE2M3'|'16xE3M2'|'512xE4M3';
export type PolarModel={E32f:(number|null)[];E32i:(number|null)[];K32f:number|null;K32i:number|null;encA:number;encB:number;mP:number[];L:number|null;shiftLength:number|null};
export type PolarRow={id:string;m:number;vs:ValueSet;R:number;FA:number;FB:number;hA:number;hB:number;exact:boolean;weights:{A:number[];B:number[]};maxK:number|null;model:PolarModel|null;origin:string|null;inCatalog:boolean;source:string;denominator?:number;recon?:string};
export type PolarCatalog={schema_version:number;source_commit?:string;base_commit?:string;forms_index_sha256?:string;model_source_sha256:string;model_index_sha256:string;rows:PolarRow[]};
export type Coefficients={wF:number;wE:number;wM:number;wA:number;kap:number;w6:number;lim:'f'|'i';K:number;b:number;pay:'min'|'kap'|'shift'};
export const DEFAULT_COEFFICIENTS:Coefficients={wF:.245,wE:0,wM:.63,wA:.24,kap:77.44,w6:3.1,lim:'f',K:1,b:0,pay:'min'};
export const COEFFICIENTS=[['wF','平面','Planes',0,1,.005],['wE','符号化','Encoding',0,.5,.005],['wM','法','Modulus',0,2,.01],['wA','累積器','Accumulators',0,1,.01],['kap','穴の補正','Hole correction',0,400,.01],['w6','FP6 / FP4','FP6 / FP4',1,4,.05]] as const;
export function accumulator(r:PolarRow,s:Coefficients){return r.model?.[s.lim==='f'?'E32f':'E32i'][s.K]??null;}
export function shift(r:PolarRow){
 if(!r.hA&&!r.hB)return null;
 const two=Boolean(r.hA&&r.hB);
 if(r.model?.shiftLength&&!two)return {L:r.model.shiftLength,k:1};
 let L=Math.min(1024,Math.floor((r.m-1)/Math.max(r.hA,r.hB))-(two?2:1));
 if(two&&r.m%2===0&&L%2===1)L--;
 return L>=1?{L,k:two?2:1}:null;
}
export function cost(r:PolarRow,s:Coefficients):number|null{
 const d=r.model,E=accumulator(r,s);if(!d||E===null)return null;
 const w=r.vs==='2xE2M1'?1:s.w6;
 const base=s.wF*(r.FA+r.FB)+s.wE*(d.encA+d.encB)+s.wM+s.wA*E;
 const ck=r.R*w+base+s.kap*d.mP[s.b];
 if(!r.hA&&!r.hB)return ck;
 const sh=shift(r),cs=sh?r.R*w*(1+sh.k/sh.L)+base:Infinity;
 if(s.pay==='kap'||!Number.isFinite(cs))return ck;
 return s.pay==='shift'?cs:Math.min(ck,cs);
}
export function axes(r:PolarRow,s:Coefficients):number[]|null{
 if(!r.model)return null;
 const d=r.model,sh=shift(r),holey=Boolean(r.hA||r.hB),rs=holey?(sh?r.R*(1+sh.k/sh.L):Infinity):r.R;
 return [r.R,r.FA,r.FB,d.encA+d.encB,d.mP[s.b],d.L??Infinity,-(d[s.lim==='f'?'K32f':'K32i']||0),accumulator(r,s)??Infinity,rs,holey&&Number.isFinite(rs)?1:0];
}
/** Only compare the same modulus and the same checked value set. */
export function dominance(rows:PolarRow[],s:Coefficients){
 const result=new Map<string,string>();const a=rows.map(r=>axes(r,s));
 rows.forEach((r,i)=>{if(!a[i])return;let best:PolarRow|undefined;
 rows.forEach((other,j)=>{if(i===j||other.m!==r.m||other.vs!==r.vs||!a[j])return;
 if(a[j]!.every((v,k)=>v<=a[i]![k])&&a[j]!.some((v,k)=>v<a[i]![k])&&(!best||(cost(other,s)??Infinity)<(cost(best,s)??Infinity)))best=other;});
 if(best)result.set(r.id,best.id);});return result;
}
export type PlaneOption={R:number;F:number;rows:PolarRow[];shown:PolarRow};
/** Lower cost first (unknown costs last), then fewer limbs A+B, then id. */
export function costOrder(s:Coefficients){
 const limbs=(r:PolarRow)=>r.weights.A.length+r.weights.B.length;
 return (a:PolarRow,b:PolarRow)=>{const x=cost(a,s),y=cost(b,s),d=x===null||y===null?Number(x===null)-Number(y===null):x-y;return Math.abs(d)>1e-9?d:limbs(a)-limbs(b)||a.id.localeCompare(b.id);};
}
/** The construction a modulus shows until one is picked: the first by costOrder among those no other construction dominates. */
export function cheapest(rows:PolarRow[],s:Coefficients):PolarRow|undefined{
 const dominated=dominance(rows,s),open=rows.filter(r=>!dominated.has(r.id));
 return [...(open.length?open:rows)].sort(costOrder(s))[0];
}
/** One modulus: the (products, planes A+B) pairs that no other construction beats in both, fewest products first.
 * A pair shows `first` when it holds it, otherwise its first construction by costOrder among the undominated ones. */
export function productPlaneOptions(rows:PolarRow[],s:Coefficients,first?:PolarRow):PlaneOption[]{
 const planes=(r:PolarRow)=>r.FA+r.FB,dominated=dominance(rows,s),order=costOrder(s);
 const pairs=[...new Map(rows.map(r=>[`${r.R}:${planes(r)}`,{R:r.R,F:planes(r)}])).values()];
 return pairs.filter(p=>!pairs.some(q=>q!==p&&q.R<=p.R&&q.F<=p.F)).sort((a,b)=>a.R-b.R).map(p=>{
  const all=rows.filter(r=>r.R===p.R&&planes(r)===p.F),open=all.filter(r=>!dominated.has(r.id)),list=open.length?open:all;
  return {...p,rows:list,shown:first&&all.includes(first)?first:[...list].sort(order)[0]};});
}
/** What makes a construction fit its modulus: powers of w that vanish for weights 1, w, w², … and plane moduli below the
 * modulus (folded planes). `planeModuli` is undefined while not loaded and null when the source has none. */
export function formKind(r:PolarRow,planeModuli:number[]|null|undefined){
 return {vanishing:vanishingPowers({modulus:r.m,weights:r.weights}),w:[...r.weights.A].sort((a,b)=>a-b)[1]??null,folded:planeModuli?[...new Set(planeModuli.filter(q=>q<r.m))].sort((a,b)=>a-b):planeModuli};
}
export type Layout='sacks'|'ulam';
export function position(m:number,layout:Layout):[number,number]{
 if(layout==='sacks'){const r=Math.sqrt(m),a=2*Math.PI*r;return [r*Math.cos(a),r*Math.sin(a)];}
 const k=Math.ceil((Math.sqrt(m)-1)/2),t=2*k,d=(2*k+1)**2-m;
 if(d<t)return [k-d,-k];if(d<2*t)return [-k,-k+d-t];if(d<3*t)return [-k+d-2*t,k];return [k,k-d+3*t];
}
export function kind(m:number){const f=factors(m);return f.length===1?(f[0].exponent===1?'prime':'power'):'composite';}
export function groupRows(rows:PolarRow[]){const groups=new Map<number,PolarRow[]>();for(const r of rows)groups.set(r.m,[...(groups.get(r.m)??[]),r]);return groups;}
/** The construction that sets a modulus's count: fewest products or lowest cost, among those that can be accumulated. */
export function pick(rows:PolarRow[],s:Coefficients,mode:'products'|'cost'){
 return [...rows].filter(r=>accumulable(r.maxK)&&(mode==='products'||cost(r,s)!==null)).sort((a,b)=>mode==='products'?a.R-b.R||(cost(a,s)??Infinity)-(cost(b,s)??Infinity)||a.id.localeCompare(b.id):(cost(a,s)??Infinity)-(cost(b,s)??Infinity)||a.R-b.R||a.id.localeCompare(b.id))[0];
}
/** The cheapest split of m into two or more pairwise coprime parts (a part may itself be composite), each part at its fewest
 products; null when some part of every split has no construction. Splitting into the prime powers is one of the splits. */
export function cheapestSplit(m:number,groups:Map<number,PolarRow[]>,s:Coefficients):{parts:PolarRow[];total:number}|null{
 const powers=factors(m).map(f=>f.prime**f.exponent);
 if(powers.length<2)return null;
 const fewest=new Map<number,PolarRow|undefined>();
 const at=(d:number)=>{if(!fewest.has(d))fewest.set(d,pick(groups.get(d)??[],s,'products'));return fewest.get(d);};
 let best:{parts:PolarRow[];total:number}|null=null;
 // set partitions of the prime powers: each block is one modulus; the block of the first power grows with any subset of the rest
 const walk=(left:number[],parts:PolarRow[],total:number)=>{
  if(!left.length){if(parts.length>1&&(!best||total<best.total))best={parts,total};return;}
  const [first,...rest]=left;
  for(let mask=0;mask<1<<rest.length;mask++){
   let d=first;const remain:number[]=[];
   rest.forEach((q,k)=>{if(mask>>k&1)d*=q;else remain.push(q);});
   if(d===m)continue;
   const r=at(d);if(r)walk(remain,[...parts,r],total+r.R);
  }
 };
 walk(powers,[],0);
 return best;
}
/** How a composite needs fewer products than its cheapest coprime split. */
export type CompositeShape='range'|'shared';
/** The words for a shape, in the composite table, the ribbon filter and the detail. */
export function shapeText(shape:CompositeShape,en:boolean){
 return shape==='range'?(en?'fits in the spare range of one factor':'範囲の余りに乗る形'):(en?'shares products between factors':'積を共有する形');
}
export function componentComparison(m:number,groups:Map<number,PolarRow[]>,s:Coefficients){
 const components=factors(m).map(f=>f.prime**f.exponent),whole=groups.get(m)??[];
 const componentRows=components.map(n=>groups.get(n)??[]);
 const best=pick(whole,s,'products'),parts=componentRows.map(r=>pick(r,s,'products'));
 const sum=parts.every(Boolean)?parts.reduce((n,r)=>n+r!.R,0):null;
 const combined=pick(whole,s,'cost'),cheapParts=componentRows.map(r=>pick(r,s,'cost'));
 const sumCost=cheapParts.every(Boolean)?cheapParts.reduce((n,r)=>n+cost(r!,s)!,0):null;
 const split=cheapestSplit(m,groups,s);
 // fewer only against the cheapest coprime split, so a composite that one coprime split matches is not marked
 const saving=best&&split?split.total-best.R:null;
 // 'range': the combined count is not above the fewest products of one factor alone (the factor with the most products);
 // 'shared': above every factor alone and below the cheapest coprime split
 const largest=Math.max(0,...(sum!==null?parts:split?.parts??[]).map(r=>r?.R??0));
 const shape:CompositeShape|null=best&&saving!==null&&saving>0?(best.R<=largest?'range':'shared'):null;
 return {components,best,parts,sum,split,saving,shape,combined,cost:combined?cost(combined,s):null,sumCost};
}
