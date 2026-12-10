import {usePeriodicFormat} from './PeriodicFormat.tsx';
import {useEffect,useId,useMemo,useState} from 'react';
import {LawRow,MathText} from './PaperFigures.tsx';
import {Expansion} from './Expansion.tsx';
import {FormCards} from './FormCards.tsx';
import {miniWeightStyle,textInk,whiteFill} from './compact.ts';
import {PRODUCT_BANDS,productBand} from './ribbonColors.ts';
import {connect,pool,type Construction,type Lane,type VisualCatalog} from './visual.ts';
import {mergeModularCatalogs,type ModularCatalog} from './modular.ts';
import {read} from './catalog.ts';
import {formConstruction} from './formConstruction.ts';
import type {FormsIndex,ModularForms} from './modularForms.ts';
import {useParameter} from './parameters.ts';
import {useLanguage} from './i18n.tsx';
import {useMeasuredWidth} from './useMeasuredWidth.ts';
import {formCells,fp4Fewest,primeTableData,weightVariants,type FormCell,type PrimeForm,type PrimeSet} from './primeTable.ts';
import {heldOn} from './modularForms.ts';
import {useInclusion} from './valueSetInclusion.ts';
import {VALUE_SET_LABEL,pageFormat} from './valueSets.ts';
import {setSourceTitle} from './sources.ts';
import {accumulable} from './accumulation.ts';
import {componentComparison,DEFAULT_COEFFICIENTS,groupRows,kind,pick,type PolarCatalog} from './polarModel.ts';
import {base13ModProducts} from './base13Reference.ts';
import './prime-table.css';

const SET_LABEL=VALUE_SET_LABEL;
/** The single constructions of a modulus in the catalog: value set, holes, products and planes. A row opens the expansion of
 its construction, read from the forms file that holds its modulus. */
function FormRows({cell,en}:{cell:FormCell;en:boolean}){
 const t=(ja:string,english:string)=>en?english:ja;
 const entries=cell.entries.filter(f=>f.kind!=='excluded');
 const [openedId,setOpenedId]=useState(''),[built,setBuilt]=useState<Construction>(),[error,setError]=useState('');
 const opened=entries.find(f=>f.id===openedId);
 useEffect(()=>{if(!opened)return;let alive=true;setError('');
  read<FormsIndex>('modular/forms-index.json').then(index=>{const chunk=index.chunks.find(c=>c.modulus_min<=opened.modulus&&opened.modulus<=c.modulus_max);if(!chunk)throw Error(t('元の構成が見つかりません','Source construction was not found'));return read<ModularForms>('modular/'+chunk.path,chunk.sha256);})
   .then(d=>{const s=d.solutions.find(s=>s.id===opened.id);if(!s)throw Error(t('元の構成が見つかりません','Source construction was not found'));if(alive)setBuilt(formConstruction(s));})
   .catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e));});
  return()=>{alive=false;};},[opened?.id]);
 if(!entries.length)return null;
 return <div className="prime-forms" data-prime-forms-detail>
  <h4>{t('単独の法の構成','Single modular constructions')}</h4>
  <table><thead><tr><th>{t('値の集合','Value set')}</th><th>{t('穴','Holes')}</th><th>{t('積','Products')}</th><th>{t('平面 A / B','Planes A / B')}</th></tr></thead>
  <tbody>{entries.map(f=><tr key={f.kind+f.id} data-prime-form={f.id} data-kind={f.kind} data-opened={f.id===openedId} onClick={()=>setOpenedId(f.id)}><td><button type="button" className="molecule-select" aria-pressed={f.id===openedId}>{SET_LABEL[f.value_set]??f.value_set}</button></td>
   <td>{f.holes&&(f.holes.A||f.holes.B)?`${f.holes.A} / ${f.holes.B}${f.holes.exact?'':t('(上限)',' (upper bound)')}`:t('なし','none')}</td>
   <td>{f.products}</td><td>{f.planes[0]} / {f.planes[1]}</td></tr>)}</tbody></table>
  {opened&&<div data-prime-form-expansion={opened.id}>{error?<p role="alert">{error}</p>:built?.id!==opened.id?<p>{t('読み込み中','Loading')}</p>:<Expansion key={built.id} c={built} scope="prime.form." layout="products" limbOrder="weight"/>}</div>}
 </div>;
}
/** Composite moduli whose combined construction in the catalog needs no more products than its prime-power factors
 separately and than the base-13 reference, with the same filters as the composite table. */
function useCompositeModuli(sets:string[]|undefined,holes:boolean){
 const [data,setData]=useState<PolarCatalog>();
 useEffect(()=>{if(!sets||data)return;let alive=true;read<PolarCatalog>('visualization/polar-catalog.json').then(d=>{if(alive)setData(d);}).catch(()=>{});return()=>{alive=false;};},[sets,data]);
 return useMemo(()=>{if(!data||!sets)return [];
  const groups=groupRows(data.rows.filter(r=>r.m>=2&&r.m<=65536&&sets.includes(r.vs)&&r.inCatalog&&(holes||(!r.hA&&!r.hB))));
  return [...groups.keys()].filter(m=>kind(m)==='composite').flatMap(m=>{const c=componentComparison(m,groups,DEFAULT_COEFFICIENTS);if(!c.best||c.sum===null||c.best.R>c.sum)return [];
   // The base-13 reference is at least (digits for m)^2, so the exact count is needed only above that bound.
   let digits=1;while(15**digits<m)digits++;if(c.best.R>digits*digits&&c.best.R>base13ModProducts(m))return [];
   return [{m,products:pick(groups.get(m)!,DEFAULT_COEFFICIENTS,'products')!.R,sum:c.sum}];}).sort((a,b)=>a.m-b.m);
 },[data,sets,holes]);
}
/** The constructions of one modulus in the forms catalog on the shown value sets, fewest products first, as constructions,
 and the fewest of each value set and hole kind as the rows of the single modular constructions table. */
function useFormConstructions(modulus:number|null,sets:string[]|undefined,holes:boolean,limit:number){
 const [built,setBuilt]=useState<{modulus:number;list:Construction[];cell:FormCell}>();
 useEffect(()=>{if(modulus===null||!sets)return;let alive=true;
  read<FormsIndex>('modular/forms-index.json').then(index=>{const chunk=index.chunks.find(c=>c.modulus_min<=modulus&&modulus<=c.modulus_max);return chunk?read<ModularForms>('modular/'+chunk.path,chunk.sha256).then(d=>d.solutions):[];})
   .then(all=>{if(!alive)return;
    const shown=all.filter(s=>s.modulus===modulus&&s.products.length<=limit&&sets.includes(s.plane_sets.A[0])&&(holes||!(s.holes?.A||s.holes?.B))).sort((a,b)=>a.products.length-b.products.length||a.id.localeCompare(b.id));
    const best=new Map<string,PrimeForm>();
    for(const s of shown){
     const kind=s.holes?.A||s.holes?.B?'holes' as const:'hole_free' as const,key=s.plane_sets.A[0]+':'+kind,old=best.get(key);
     const f:PrimeForm={modulus,prime:0,exponent:0,value_set:s.plane_sets.A[0],kind,products:s.products.length,planes:[s.planes.A.length,s.planes.B.length],holes:s.holes?{A:s.holes.A,B:s.holes.B,exact:s.holes.exact??true}:undefined,id:s.id};
     if(!old||f.products<old.products||f.products===old.products&&f.planes[0]+f.planes[1]<old.planes[0]+old.planes[1])best.set(key,f);
    }
    const entries=[...best.values()].sort((a,b)=>a.kind.localeCompare(b.kind)||a.products-b.products);
    setBuilt({modulus,list:shown.map(formConstruction),cell:{entries,fewer:false,onlyWider:false,excludedFewer:false}});})
   .catch(()=>{});
  return()=>{alive=false;};},[modulus,sets,holes,limit]);
 return built?.modulus===modulus?built:undefined;
}
/** FP4's fewest products per prime-power modulus (the same saved catalogs as the FP4 page, without FP6 sets), for the FP6 marks only. */
function useFP4Fewest(enabled:boolean){
 const [fewest,setFewest]=useState<Map<number,number>>(),[error,setError]=useState('');
 useEffect(()=>{if(!enabled||fewest)return;let alive=true;
  Promise.all([read<VisualCatalog>('visualization/modsets.json'),read<{prime_powers:PrimeForm[]}>('modular/forms-index.json'),Promise.all(['catalog','powers','fp32','fp32-history'].map(n=>read<ModularCatalog>(`modular/${n}.json`)))])
   .then(([saved,index,parts])=>{if(!alive)return;const c=mergeModularCatalogs(parts);setFewest(fp4Fewest(pool(connect(saved,c),c),index.prime_powers));})
   .catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e));});
  return()=>{alive=false;};},[enabled,fewest]);
 return {fewest,error};
}

export function PrimeTable({records,lane,selectedConstruction,sets=[],comparisonLanes=[],forms}:{records:Construction[];lane?:Lane;selectedConstruction?:Construction;sets?:PrimeSet[];comparisonLanes?:Lane[];forms?:PrimeForm[]}){
 const en=useLanguage()==='en',[openedModulus,setOpenedModulus]=useState<number|null>(null),[openedId,setOpenedId]=useState('');
 const glowId='prime-selected-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const all=useMemo(()=>[...new Map([...records,...(lane?.mods??[])].map(c=>[c.id,c])).values()],[records,lane]);
 const {tab,setTab,valueSet}=usePeriodicFormat();
 const [withForms,setWithForms]=useParameter('prime_forms',true,r=>r!=='0',v=>v?'1':'0');
 const [withHoles,setWithHoles]=useParameter('prime_holes',true,r=>r!=='0',v=>v?'1':'0');
 const saved=useMemo(()=>primeTableData(all,sets).byModulus,[all,sets]);
 // A page shows the single constructions that hold on its value set, including those checked on a value set it contains.
 // The fewer mark of the FP6 and FP8 pages and the FP6-only mark compare with FP4, so they wait for the FP4 minima.
 const fp4=useFP4Fewest(tab!=='fp4'&&!!forms&&withForms);
 const inclusion=useInclusion(),shownSets=useMemo(()=>inclusion&&heldOn(valueSet,inclusion),[inclusion,valueSet]);
 const composites=useCompositeModuli(withForms&&shownSets?shownSets:undefined,withHoles);
 const formsBy=useMemo(()=>forms&&shownSets&&withForms&&(tab==='fp4'||fp4.fewest)?formCells(forms,tab,shownSets,withHoles,saved,fp4.fewest):new Map<number,FormCell>(),[forms,withForms,tab,withHoles,saved,shownSets,fp4.fewest]);
 const table=useMemo(()=>primeTableData(all,sets,formsBy,tab!=='fp4'),[all,sets,formsBy,tab]),measured=useMeasuredWidth();
 const shownForm=(m:number)=>{const f=formsBy.get(m);return f&&(f.hole_free||f.holes)?f:undefined;};
 const formTitle=(m:number)=>{const f=shownForm(m);if(!f)return '';const b=f.hole_free??f.holes!;return ` · ${en?'single construction':'単独の法の構成'} ${b.products}${en?' products':'積'}${f.hole_free?'':en?' (holes)':'(穴あり)'}`;};
 // The product count does not fit the square cell beside its marks, so writing it makes every cell one line taller.
 const [counts,setCounts]=useParameter('prime_counts',false,r=>r==='1',v=>v?'1':'0');
 // Fewest products among the constructions a cell shows; it sets the cell's fill.
 // Saved constructions with K_max below 2 do not count here; the forms of prime_powers count as the index gives them.
 const products=(m:number)=>{const n=[...(table.byModulus.get(m)??[]).filter(c=>accumulable(c.max_k)).map(c=>c.products.length),...[shownForm(m)].flatMap(f=>f?[(f.hole_free??f.holes)!.products]:[])];return n.length?Math.min(...n):null;};
 const fp=tab.toUpperCase();
 const used=new Set(lane?.mods.map(c=>c.id)??[]),usedModuli=new Set(lane?.moduli??[]);
 // A card is marked by what holds its constructions: a saved set (set), the fewest products recorded for the modulus
 // (minimum), or another entry of the saved catalog files (catalog).
 const inSets=new Set([...sets.flatMap(s=>s.solutionIds),...[...comparisonLanes,...lane?[lane]:[]].flatMap(l=>l.mods.map(c=>c.id))]);
 const [compareId,setCompareId]=useParameter('prime_compare','auto',r=>r);
 const choices=[...new Map(comparisonLanes.map(l=>[l.id,l])).values()].sort((a,b)=>(a.bits??0)-(b.bits??0)||a.products-b.products||a.id.localeCompare(b.id));
 const different=(l:Lane)=>l.moduli.length!==usedModuli.size||l.moduli.some(m=>!usedModuli.has(m));
 const comparison=compareId==='none'?undefined:choices.find(l=>l.id===compareId)??choices.find(l=>l.bits===lane?.bits&&different(l))??choices.find(different)??choices[0];
 const compared=new Set(comparison?.moduli??[]);
 const shownModulus=openedModulus??selectedConstruction?.modulus??lane?.moduli[0];
 const savedVariants=table.byModulus.get(shownModulus??0)??all.filter(c=>c.modulus===shownModulus);
 // A composite modulus of the list below has no saved construction; its constructions come from the forms catalog.
 // A composite modulus shows only the constructions with no more products than its factors separately and the base-13 reference.
 // A prime power with no saved construction takes the same path; it shows the constructions with no more products than
 // the base-13 reference.
 const openedComposite=openedModulus===null?undefined:composites.find(c=>c.m===openedModulus);
 const openedPower=openedModulus!==null&&!openedComposite&&!savedVariants.length&&formsBy.has(openedModulus)?openedModulus:null;
 const compositeLimit=useMemo(()=>openedComposite?Math.min(openedComposite.sum,base13ModProducts(openedComposite.m)):openedPower!==null?base13ModProducts(openedPower):Infinity,[openedComposite,openedPower]);
 const composite=useFormConstructions(openedComposite?openedComposite.m:openedPower,shownSets||undefined,withHoles,compositeLimit);
 const variants=savedVariants.length?savedVariants:composite?.list??[];
 const inspected=variants.find(c=>c.id===openedId)??variants.find(c=>used.has(c.id))??variants[0];
 const cells=table.columns.flatMap(c=>c.powers),shown=new Set(cells.map(p=>p.modulus));
 const other=lane?.moduli.filter(m=>!shown.has(m))??[];
 const otherCompared=comparison?.moduli.filter(m=>!shown.has(m))??[];
 const minima=table.columns.map(c=>Math.max(60,Math.max(...c.powers.map(p=>String(p.modulus).length))*8+3));
 // Cells keep their width whatever the number of columns; a table wider than the page scrolls.
 const widths=minima,lefts=widths.map((_,i)=>4+widths.slice(0,i).reduce((a,b)=>a+b,0));
 const square=60,row=counts?square+14:square,width=widths.reduce((a,b)=>a+b,0)+8,height=Math.max(...cells.map(p=>p.exponent))*row+8;
 const usage=openedModulus===null?[]:table.usedIn.get(openedModulus)??[];
 const groups=weightVariants(variants),fewestShown=Math.min(...variants.map(c=>c.products.length));
 const cardLeft=Math.max(0,...table.columns.flatMap((c,i)=>c.powers.filter(p=>p.exponent>1).map(()=>lefts[i]+widths[i])))+16;
 const cardTop=row+16,cardWidth=Math.min(width,measured.width)-cardLeft-12;
 const inline=measured.width>=720&&cardWidth>=240;
 const cards=<div className="prime-weight-cards" data-prime-cards={shownModulus} data-inline={inline} style={inline?{position:'absolute',left:cardLeft,top:cardTop,width:cardWidth,maxHeight:height-cardTop-8}:undefined}>
  {groups.map(v=>{const c=v.items.find(c=>c.id===inspected?.id)??v.items.find(c=>used.has(c.id))??v.items[0];const item:Lane={id:c.id,lane:'candidate',selection_kind:'candidate',tag:'candidate',moduli:[c.modulus],mods:[c],products:c.products.length,faces_a:c.faces_a,faces_b:c.faces_b,k_max:'0'};
   return <div className="prime-weight-card" key={v.key} data-prime-weight-card={v.key} data-card-source={v.items.some(c=>inSets.has(c.id))?'set':v.items.some(c=>c.products.length===fewestShown)?'minimum':'catalog'} data-used={v.items.some(c=>used.has(c.id))} data-focused={v.items.some(c=>c.id===inspected?.id)}>
    <LawRow lane={item} selectionRole="focus" selected={v.items.some(c=>c.id===inspected?.id)?0:-1} onSelect={()=>{setOpenedModulus(c.modulus);setOpenedId(c.id);}}/>
    {v.items.some(c=>used.has(c.id))&&<span className="prime-card-used" title={en?'Selected: in the current set':'選択中：今の組で使用'} aria-label={en?'In the selected set':'選択中の組'}>✓</span>}
   </div>;
  })}
 </div>;
 const open=(modulus:number)=>{setOpenedModulus(modulus);setOpenedId('');};
 return <details data-section="prime-table" className="prime-table" open>
  <summary>{en?`${fp} periodic table`:`${fp} の周期表`}</summary>
  <p className="prime-intro">{tab==='fp8'?(en?'Prime moduli and their powers, using constructions that hold on 512×E4M3: those checked on it and those checked on 2×E2M1, 8×E2M3 or 16×E3M2, whose values are all values of 512×E4M3.':'素数とそのべきを法に使う構成です。512×E4M3 で成り立つ構成を出します。512×E4M3 で検算した構成と、FP4・FP6 の値の集合で検算した構成です(2×E2M1・8×E2M3・16×E3M2 の値はどれも 512×E4M3 の値です)。'):tab==='fp6'?(en?'Prime moduli and their powers, using constructions that hold on the selected FP6 value set: those checked on it and those checked on 2×E2M1, whose values are all in it.':'素数とそのべきを法に使う構成です。選んだ FP6 の値の集合で成り立つ構成を出します。その値の集合で検算した構成と、2×E2M1 で検算した構成です(2×E2M1 の値はどれもその値の集合に含まれます)。'):(en?'FP4 constructions for prime moduli and their powers.':'素数とその冪を法に使うFP4の構成。')}</p>
  {!!forms&&<form name="prime_layers" className="prime-layer-controls" onSubmit={e=>e.preventDefault()}>
   <label>{en?'Value set':'値の集合'} <select name="prime_set" value={tab} onChange={e=>setTab(pageFormat(e.target.value))}><option value="fp4">FP4 (2×E2M1)</option><option value="fp6">{tab==='fp6'?SET_LABEL[valueSet]??'FP6':'FP6'}</option><option value="fp8">{SET_LABEL['512xE4M3']}</option></select></label>
   <label><input type="checkbox" name="prime_forms" checked={withForms} onChange={e=>setWithForms(e.target.checked)}/>{en?'Show single modular constructions':'単独の法の構成を出す'}</label>
   <label><input type="checkbox" name="prime_holes" checked={withHoles} disabled={!withForms} onChange={e=>setWithHoles(e.target.checked)}/>{en?'Include constructions with holes':'穴のある構成も出す'}</label>
   <label><input type="checkbox" name="prime_counts" checked={counts} onChange={e=>setCounts(e.target.checked)}/>{en?'Write product counts (taller cells)':'積の数を書く(マスを縦に伸ばす)'}</label>
  </form>}
  <div className="prime-table-legend"><span>{en?'Prime bases':'素数'}: 2–{table.primeMax}</span><span>{en?'Moduli':'法'} ≤ {table.modulusMax}</span>{all.length>0&&<span>{en?'×n: weight candidates (cards beside or below the table)':'×n：重みの候補の数(表の右下か下にカードで並ぶ)'}</span>}<span data-legend="products">{en?'Fill: fewest products':'塗り：一番少ない積の数'} {PRODUCT_BANDS.map(b=>{const fill=whiteFill(b.color,.30);return <span key={b.label} data-legend-band={b.label} style={{background:fill,color:textInk(b.color,fill),border:`1px solid ${b.color}`,borderRadius:4,padding:'0 4px',marginLeft:3}}>{b.label}</span>;})}</span><span className="prime-missing-key">{en?'No construction recorded':'構成の収録なし'}</span>{(sets.length>0||comparisonLanes.length>0||!!lane)&&<><span className="prime-used-key">✓ {en?'Selected set: outer border':'選んだ組：外側の枠'}</span><span className="prime-compare-key">{en?'Comparison set: inner border':'比較する組：内側の枠'}</span><span>{en?'Both borders: common to both sets':'両方の枠：共通'}</span></>}<span className="prime-focus-key">{en?'Shown: black frame':'表示中：黒枠'}</span>
   {formsBy.size>0&&<><span data-legend="forms">◢ {en?'Single modular construction without holes':'単独の法の構成(穴なし)'}</span>{withHoles&&<span data-legend="forms-holes">◿ {en?'Only with holes':'穴のある構成だけ'}</span>}<span data-legend="fewer">● {tab!=='fp4'?(en?'Fewer products than every saved FP4 construction and every FP4 single construction without holes':'保存されたFP4の構成と、穴なしのFP4の単独の構成の、どれより積が少ない'):(en?'Fewer products than the saved constructions':'保存された組の構成より積が少ない')}</span>{tab==='fp6'&&<span data-legend="only-wider">6 {en?'No hole-free FP4 construction in this catalog; hole-free with FP6 values':'この目録に FP4 の穴なしの構成は無く、FP6 の値で穴なし'}</span>}</>}</div>
  {!!choices.length&&<label className="prime-compare-control">{en?'Compare with':'比較する組'} <select name="prime_compare" value={compareId==='none'?'none':comparison?.id??'none'} onChange={e=>setCompareId(e.target.value)}><option value="none">{en?'None':'なし'}</option>{choices.map((l,i)=><option key={l.id} value={l.id} data-moduli={l.moduli.join(',')} data-bits={l.bits} data-format={l.format??''}>{i+1}: {l.source?setSourceTitle(l.source)+' · ':l.format?l.format+' · ':''}{l.bits} bit · {l.moduli.length}{en?' moduli':'法'} · {l.products}{en?' products':'積'} · K {l.plan_k??l.k_max}</option>)}</select></label>}
  {tab==='fp4'&&<p className="prime-search-scope">{en?`The recorded search covered moduli 2–225 under fixed conditions with two limbs on both A and B (2×2), and found no constructions for primes above ${table.primeMax} in that range; three-limb constructions and constructions with unequal limb counts were not searched for every modulus.${formsBy.size?' The single modular constructions come from other searches, with their own limb counts, modulus ranges and value sets. A modulus missing here, or an empty cell, does not mean that no construction exists.':''}`:`記録された探索はA・Bとも2リム（2×2）の決まった条件で法2〜225を対象とし、その範囲では${table.primeMax}より大きい素数の構成は見つかっていませんが、3リムやA・Bでリム数が違う構成を全ての法で調べたものではありません。${formsBy.size?'単独の法の構成は別の探索の結果で、リムの数・法の範囲・値の集合はそれぞれ違います。ここに無い法や空いた欄は、構成が無いことを示しません。':''}`}</p>}
  {tab==='fp6'&&(formsBy.size>0||all.length>0)&&<p className="prime-search-scope">{en?`Columns run from 2 through ${table.primeMax}: for every prime up to it, the prime or one of its powers has a construction on this value set in this catalog, and the next prime and its powers have none here.${table.beyond.length?' Moduli of larger primes are listed after the table.':''} The fill gives the fewest products; ×n and cards come from the constructions of the saved FP6 sets. Every FP4 (2×E2M1) value is also in the FP6 value set, so FP4 constructions hold on FP6 unchanged and are entered in this table; ● and 6 compare with them. A modulus missing here, or an empty cell, does not mean that no construction exists.`:`列は2から${table.primeMax}までです。それまでの素数は、その素数かその冪に、この目録でこの値の集合の構成があり、次の素数とその冪には構成がありません。${table.beyond.length?'それより大きい素数の法は表の後に一覧します。':''}塗りは一番少ない積の数、×n・カードは保存されたFP6の組の構成から付けます。FP4 (2×E2M1)の値はどれもFP6の値の集合にも含まれるので、FP4の構成はFP6でもそのまま成り立ち、この表にも入れています。●と6は、FP4の構成と比べた印です。ここに無い法や空いた欄は、構成が無いことを示しません。`}</p>}
  {tab==='fp8'&&(formsBy.size>0||all.length>0)&&<p className="prime-search-scope">{en?`Columns run from 2 through ${table.primeMax}: for every prime up to it, the prime or one of its powers has a construction in this catalog that holds on 512×E4M3, and the next prime and its powers have none in it.${table.beyond.length?' Moduli of larger primes are listed after the table.':''} The fill gives the fewest products among the constructions checked on 512×E4M3, 8×E2M3, 16×E3M2 and 2×E2M1; a construction that also appears in another source names that source on its card. A modulus missing here, or an empty cell, does not mean that no construction exists.`:`列は2から${table.primeMax}までです。それまでの素数は、その素数かその冪に、この目録で 512×E4M3 で成り立つ構成があり、次の素数とその冪には構成がありません。${table.beyond.length?'それより大きい素数の法は表の後に一覧します。':''}塗りは、512×E4M3・8×E2M3・16×E3M2・2×E2M1 で検算した構成のうち一番少ない積の数です。ほかの出所にも現れる構成は、カードにその出所を出します。ここに無い法や空いた欄は、構成が無いことを示しません。`}</p>}
  <p className="prime-max-k-note" data-max-k-note>{en?`K_max on a card is the dot-product length up to which FP32 is guaranteed to sum the products exactly; a construction with K_max below 2 is not counted for the fill and the product count${formsBy.size>0?(tab==='fp6'?', ● or 6':' or ●'):''}.`:`カードの K_max は、FP32 で積を正確に足せることが保証される内積の長さで、これが 2 未満の構成は塗りと積の数${formsBy.size>0?(tab==='fp6'?'・●・6':'・●'):''}には数えません。`}</p>
  {fp4.error&&<p role="alert">{fp4.error}</p>}
  <div className="prime-table-figure" ref={measured.ref}>
   <div className="prime-table-surface" style={{width}}><svg data-prime-chart width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-label={en?`${fp} periodic table: prime columns and power rows`:`${fp} の周期表：素数の列と冪の行`}>
    <defs><filter id={glowId} x="-50%" y="-30%" width="200%" height="160%"><feGaussianBlur stdDeviation={1.5}/></filter></defs>
    {table.columns.flatMap((column,col)=>column.powers.map(({modulus,exponent})=>{
     const list=table.byModulus.get(modulus)??[],count=weightVariants(list).length,fc=formsBy.get(modulus),form=shownForm(modulus);
     const selected=usedModuli.has(modulus),cell=widths[col],x=lefts[col],y=4+(exponent-1)*row;
     const R=products(modulus),band=R===null?undefined:productBand(R);
     return <g key={modulus} data-prime-modulus={modulus} data-products={R??undefined} data-product-band={band?.label} data-prime-base={column.prime} data-exponent={exponent} data-recorded={!!list.length||!!form} data-forms={form?(form.hole_free?'hole_free':'holes'):'none'} data-forms-fewer={!!fc?.fewer} data-forms-only-wider={!!fc?.onlyWider} data-forms-excluded-fewer={!!fc?.excludedFewer} data-in-set={selected} data-in-comparison={compared.has(modulus)} data-variant-count={count} aria-label={`${en?'mod':'法'} ${modulus}`} {...(list.length||form?{role:'button',tabIndex:0,'aria-pressed':openedModulus===modulus,onClick:()=>open(modulus),onKeyDown:(e:{key:string;preventDefault:()=>void})=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(modulus);}}}:{})}>
      <title>{`${modulus}${count>1?` · ×${count}: ${en?'weight candidates (cards beside or below the table)':'重みの候補の数(表の右下か下にカードで並ぶ)'}`:''}${formTitle(modulus)}${R!==null?` · ${en?'fewest products':'一番少ない積の数'} ${R}`:''}${selected?' ✓':''}`}</title>
      <rect data-prime-frame x={x} y={y} width={cell} height={row} fill={band?whiteFill(band.color,.30):'#FFFFFF'} stroke={selected?'#C2185B':'#1A1A1A'} strokeWidth={selected?3:.5}/>
      {compared.has(modulus)&&<g pointerEvents="none"><rect data-prime-compare-glow={modulus} x={x+4} y={y+4} width={cell-8} height={row-8} fill="none" stroke="#ED964F" strokeWidth={4} opacity={.35} filter={`url(#${glowId})`}/><rect data-prime-compare-outline={modulus} x={x+4} y={y+4} width={cell-8} height={row-8} fill="none" stroke="#ED964F" strokeWidth={2} opacity={.8}/></g>}
      {count>1&&<text data-variant-badge x={x+cell-3} y={y+14} textAnchor="end" fontSize={14}>×{count}</text>}
      <text data-prime-number x={x+cell/2} y={y+28} textAnchor="middle" fontSize={16} fontFamily="KaTeX_Main,serif">{modulus}</text>
      <text data-prime-bits x={x+cell/2} y={y+42} textAnchor="middle" fontSize={14} fontFamily="KaTeX_Main,serif">{Math.log2(modulus).toFixed(2)}</text><text data-prime-bit-unit x={x+cell/2} y={y+56} textAnchor="middle" fontSize={14}>bit</text>
      {counts&&R!==null&&<text data-prime-products x={x+cell/2} y={y+square+10} textAnchor="middle" fontSize={14}>{R}{en?' prod':'積'}</text>}
      {selected&&<text data-prime-used x={x+8} y={y+14} textAnchor="middle" fontSize={14} fill="#C2185B">✓</text>}
      {form&&<path data-prime-forms-marker d={`M${x+cell-2} ${y+square-2}h-11l11-11z`} fill={form.hole_free?'#1A1A1A':'#FFFFFF'} stroke="#1A1A1A" strokeWidth={1}/>}
      {fc?.fewer&&<circle data-prime-fewer cx={x+7} cy={y+square-7} r={3.5} fill="#1A1A1A"/>}
      {fc?.onlyWider&&<text data-prime-only-wider x={x+cell-3-(count>1?String(count).length*8+12:0)} y={y+14} textAnchor="end" fontSize={14}>6</text>}
      {openedModulus===modulus&&<rect x={x+2} y={y+2} width={cell-4} height={row-4} fill="none" data-prime-focus={modulus} stroke="#1A1A1A" strokeWidth={2.5} strokeDasharray="5 3" pointerEvents="none"/>}
     </g>;
    }))}
    <g pointerEvents="none">{table.columns.flatMap((column,col)=>column.powers.filter(p=>usedModuli.has(p.modulus)).map(({modulus,exponent})=>{
     const cell=widths[col],x=lefts[col],y=4+(exponent-1)*row;
     return <g key={modulus}>
      <rect data-prime-glow={modulus} x={x} y={y} width={cell} height={row} fill="none" stroke="#C2185B" strokeWidth={4} opacity={.45} filter={`url(#${glowId})`}/>
      <rect data-prime-outline={modulus} x={x} y={y} width={cell} height={row} fill="none" stroke="#C2185B" strokeWidth={3}/>
     </g>;
    }))}</g>
   </svg>{inline&&cards}</div>
  </div>{!inline&&cards}
  {!!table.beyond.length&&<details className="prime-beyond" data-section="prime-beyond" data-prime-beyond-list>
   <summary>{en?`Moduli whose prime is above ${table.primeMax} (${table.beyond.length}, only where a construction is shown)`:`${table.primeMax}より大きい素数とその冪の法(${table.beyond.length}法、構成を出す法だけ)`}</summary>
   <div className="prime-beyond-cells">{table.beyond.map(p=>{const fc=formsBy.get(p.modulus),form=shownForm(p.modulus),products=(form?.hole_free??form?.holes)?.products??table.byModulus.get(p.modulus)?.find(c=>accumulable(c.max_k))?.products.length;return <button key={p.modulus} type="button" data-prime-beyond={p.modulus} data-prime-base={p.prime} data-exponent={p.exponent} data-forms={form?(form.hole_free?'hole_free':'holes'):'none'} data-forms-only-wider={!!fc?.onlyWider} aria-pressed={openedModulus===p.modulus} title={`${p.modulus}${formTitle(p.modulus)}`} onClick={()=>open(p.modulus)}>
    <span className="prime-beyond-number">{p.exponent>1?<MathText tex={`${p.prime}^{${p.exponent}}`}/>:p.modulus}</span><span className="prime-beyond-products">{products!==undefined&&<>{products}{en?' products':'積'}</>}</span>{form?(form.hole_free?'◢':'◿'):''}{fc?.onlyWider?' 6':''}</button>;})}</div>
  </details>}
  {/* outside the contents and its numbering, so that the numbers of the sections below it do not change */}
  {!!composites.length&&<div data-contents-parent="[data-contents-none]"><details className="prime-beyond" data-section="prime-composites" data-prime-composites-list>
   <summary>{en?`Composite moduli with a construction using no more products than the prime-power factors combined or than base-13 limbs (${composites.length})`:`因子ごとの計算と基数 13 のリムのどちらよりも積が多くない構成がある合成数の法(${composites.length}法)`}</summary>
   <div className="prime-beyond-cells">{composites.map(({m,products})=><button key={m} type="button" data-prime-composite={m} aria-pressed={openedModulus===m} title={String(m)} onClick={()=>open(m)}>
    <span className="prime-beyond-number">{m}</span><span className="prime-beyond-products">{products}{en?' products':'積'}</span></button>)}</div>
  </details></div>}
  {!!other.length&&<div className="prime-other">{en?'Other moduli in the selected set':'選択中の組の他の法'}: {other.map(m=><button key={m} type="button" className="prime-used-key" data-prime-other-used={m} aria-pressed={openedModulus===m} onClick={()=>open(m)}><MathText tex={`\\operatorname{mod}\\;${m}`}/></button>)}</div>}
  {!!otherCompared.length&&<div className="prime-other">{en?'Other moduli in the comparison set':'比較する組の他の法'}: {otherCompared.map(m=><button key={m} type="button" className="prime-compare-key" data-prime-other-comparison={m} aria-pressed={openedModulus===m} onClick={()=>open(m)}><MathText tex={`\\operatorname{mod}\\;${m}`}/></button>)}</div>}
  {openedModulus!==null&&<div className="prime-inspection">
   <h3>{en?'Shown: ':'表示中：'}<MathText tex={`\\operatorname{mod}\\;${openedModulus}`}/></h3>
   <details className="prime-set-history"><summary>{en?'Sets containing this modulus':'この法を使う組'} ({usage.length})</summary>
    {usage.length===0?<p>{en?'None':'なし'}</p>:<table><thead><tr>{usage.some(s=>s.engines.length)&&<th>GPU</th>}<th>bit</th><th>K</th><th>{en?'Products':'積'}</th><th>{en?'Moduli':'法'}</th></tr></thead><tbody>{usage.map(s=><tr key={s.id} data-prime-set={s.id} data-engines={s.engines.join(',')}>{usage.some(s=>s.engines.length)&&<td>{s.engines.length?s.engines.join(en?', ':'・'):'—'}</td>}<td>{s.bits}</td><td>{s.k}</td><td>{s.products}</td><td>{s.moduli.join(', ')}</td></tr>)}</tbody></table>}
   </details>
   {inspected?<>
    <div className="prime-variants">{weightVariants(variants).map(v=>{const c=v.items.find(c=>used.has(c.id))??v.items[0],style=miniWeightStyle(c,'A',Math.min(1,c.weights.A.length-1));return <button key={v.key} type="button" data-weight-variant={v.key} data-used-variant={v.items.some(c=>used.has(c.id))} aria-pressed={v.items.some(c=>c.id===inspected.id)} style={{background:style.background,color:style.ink}} onClick={()=>setOpenedId(c.id)}><MathText tex={`w_{A}=(${c.weights.A.join(',')}),\\;w_{B}=(${c.weights.B.join(',')})`}/>{v.items.some(c=>used.has(c.id))?' ✓':''}</button>;})}</div>
    <label>{en?'Construction':'構成'} <select name="prime_construction" value={inspected.id} onChange={e=>setOpenedId(e.target.value)}>{variants.map((c,i)=><option key={c.id} value={c.id}>{i+1}: A ({c.weights.A.join(',')}) / B ({c.weights.B.join(',')}) · {c.products.length}{en?' products':'積'}{used.has(c.id)?' ✓':''}</option>)}</select></label>
    <Expansion key={inspected.id} c={inspected} scope="prime." layout="products" limbOrder="weight"/>
   </>:null}
   {(openedPower!==null?composite?.cell:formsBy.get(openedModulus)??composite?.cell)&&<FormRows key={openedModulus} cell={(openedPower!==null?composite?.cell:formsBy.get(openedModulus)??composite?.cell)!} en={en}/>}
   {withForms&&shownSets&&<FormCards key={'cards'+openedModulus} modulus={openedModulus} sets={shownSets} holes={withHoles} maxProducts={openedComposite||openedPower!==null?compositeLimit:undefined} en={en}/>}
  </div>}
 </details>;
}
