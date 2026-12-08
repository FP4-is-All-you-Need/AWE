import {useEffect,useMemo,useState} from 'react';
import {LawRow} from './PaperFigures.tsx';
import {read} from './catalog.ts';
import {formConstruction} from './formConstruction.ts';
import {factorText,type FormSolution,type FormsIndex,type ModularForms} from './modularForms.ts';
import type {Construction,Lane} from './visual.ts';
import './form-cards.css';

/** A one-construction lane, so that a construction of the forms catalog is drawn with the same card as the saved sets. */
export function formLane(c:Construction):Lane{
 return {id:c.id,lane:'form',selection_kind:'',tag:'',moduli:[c.modulus],products:c.products.length,faces_a:c.planes?.A.length??0,faces_b:c.planes?.B.length??0,k_max:'',mods:[c],bits:53};
}

/** The card of one construction of the forms catalog, with its weights and holes beside it. */
export function FormCard({s,en}:{s:FormSolution;en:boolean}){
 const c=useMemo(()=>formConstruction(s),[s]),t=(ja:string,english:string)=>en?english:ja;
 const holes=s.holes??{A:0,B:0,exact:true};
 return <div className="form-card" data-form-card={s.id} data-products={s.products.length}>
  <div className="form-card-figure"><LawRow lane={formLane(c)} swap={false}/></div>
  <table className="form-card-table"><tbody>
   <tr><th>{t('法','Modulus')}</th><td data-no-i18n>{factorText(s.modulus)===String(s.modulus)?String(s.modulus):`${s.modulus} = ${factorText(s.modulus)}`}</td></tr>
   <tr><th>{t('重み','Weights')}</th><td data-no-i18n>A ({s.weights.A.join(', ')}) · B ({s.weights.B.join(', ')})</td></tr>
   <tr><th>{t('積','Products')}</th><td>{s.products.length}</td></tr>
   <tr><th>{t('平面 A / B','Planes A / B')}</th><td>{s.planes.A.length} / {s.planes.B.length}</td></tr>
   <tr><th>{t('穴 A / B','Holes A / B')}</th><td>{holes.A||holes.B?`${holes.exact===false?'≤ ':''}${holes.A} / ${holes.B}`:t('なし','none')}</td></tr>
  </tbody></table>
 </div>;
}

/** Every construction of one modulus in the forms catalog that holds on the shown value sets, as cards, fewest products first.
 Constructions with the same weights but different planes (a Karatsuba sum plane and the schoolbook pairs) are separate cards.
 With maxProducts, only constructions with at most that many products are shown. */
export function FormCards({modulus,sets,holes,maxProducts,en}:{modulus:number;sets:string[];holes:boolean;maxProducts?:number;en:boolean}){
 const [rows,setRows]=useState<FormSolution[]>(),[error,setError]=useState('');
 const t=(ja:string,english:string)=>en?english:ja;
 useEffect(()=>{let alive=true;setRows(undefined);setError('');
  read<FormsIndex>('modular/forms-index.json').then(index=>{const chunk=index.chunks.find(c=>c.modulus_min<=modulus&&modulus<=c.modulus_max);return chunk?read<ModularForms>('modular/'+chunk.path,chunk.sha256).then(d=>d.solutions):[];})
   .then(all=>{if(alive)setRows(all.filter(s=>s.modulus===modulus));})
   .catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e));});
  return()=>{alive=false;};},[modulus]);
 const shown=useMemo(()=>(rows??[]).filter(s=>(maxProducts===undefined||s.products.length<=maxProducts)&&sets.includes(s.plane_sets.A[0])&&(holes||!(s.holes?.A||s.holes?.B)))
  .sort((a,b)=>a.products.length-b.products.length||(a.planes.A.length+a.planes.B.length)-(b.planes.A.length+b.planes.B.length)||a.id.localeCompare(b.id)),[rows,sets,holes,maxProducts]);
 if(error)return <p role="alert">{error}</p>;
 if(!rows)return <p>{t('読み込み中','Loading')}</p>;
 if(!shown.length)return null;
 return <div className="form-cards" data-form-cards={modulus}>
  <h4>{t(`この法の構成(表示中の値の集合と穴の条件、${shown.length})`,`Constructions of this modulus on the shown value sets and hole filter (${shown.length})`)}</h4>
  <div className="form-cards-grid">{shown.map(s=><FormCard key={s.id} s={s} en={en}/>)}</div>
 </div>;
}
