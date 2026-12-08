import {useId,type ReactNode} from 'react';
import {primePowerColor} from './primeColors.ts';
import {textInk,whiteFill} from './compact.ts';
import {permutations,planeText,subscript,type Face,type SolidBlock,type SolidPlate,type SolidSide,type SolidView,type Span} from './compositeSolid.ts';

type Vec3=[number,number,number];
type Item={depth:number;node:ReactNode};
/** Where along an inner edge of a layer its sum of limbs is written, as a fraction from the shared corner. */
const SUM_LABEL_AT=.72;
const COS=Math.cos(Math.PI/6),SIN=.5,UNIT=50,EXPLODE=2.1,LAYER=1.2,INK='#000000',RULE='#9E9E9E';
/** Average glyph widths in ems, for sizing label boxes and the drawing's extent. */
const BOLD_GLYPH_EM=10.6/18,PLAIN_GLYPH_EM=8.8/16,LINE_HEIGHT=1.15,TEXT_MARGIN=4;
/** Added to the cost of a face assignment for each block that finds no free slab of its own. */
const NO_FREE_SLAB_PENALTY=10;
const add=(...vs:Vec3[]):Vec3=>vs.reduce((s,v)=>[s[0]+v[0],s[1]+v[1],s[2]+v[2]],[0,0,0]);
const scale=(v:Vec3,k:number):Vec3=>[v[0]*k,v[1]*k,v[2]*k];
/** Isometric projection seen from (1, 1, 1), in cube units; screen y grows downwards. */
const project=(v:Vec3):[number,number]=>[(v[0]-v[1])*COS,(v[0]+v[1])*SIN-v[2]];
const screen=(p:Vec3):[number,number]=>{const [x,y]=project(p);return [x*UNIT,y*UNIT];};
const depth=(p:Vec3)=>p[0]+p[1]+p[2];
// Each face: where the plate's first cell sits, the directions of growing A and B positions and the outward normal.
const FRAME:Record<Face,{a:Vec3;b:Vec3;n:Vec3}>={top:{a:[-1,0,0],b:[0,-1,0],n:[0,0,1]},left:{a:[-1,0,0],b:[0,0,-1],n:[0,1,0]},right:{a:[0,-1,0],b:[0,0,-1],n:[1,0,0]}};
/** The point at A position `i` and B position `j` of a face, `offset` along its normal from the plate. */
const facePoint=(face:Face,i:number,j:number,offset=0,explode=EXPLODE):Vec3=>{const f=FRAME[face];return add(scale(f.n,explode+offset),scale(f.a,i),scale(f.b,j));};
const points=(ps:Vec3[])=>ps.map(p=>screen(p).join(',')).join(' ');
const rect=(face:Face,rows:Span,cols:Span,offset=0,explode=EXPLODE):Vec3[]=>[facePoint(face,rows[0],cols[0],offset,explode),facePoint(face,rows[1],cols[0],offset,explode),facePoint(face,rows[1],cols[1],offset,explode),facePoint(face,rows[0],cols[1],offset,explode)];
const center=(ps:Vec3[]):Vec3=>scale(add(...ps),1/ps.length);
const superscript=(n:number)=>String(n).split('').map(d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('');
const named=(name:string)=>name[0]+subscript(Number(name.slice(1)));
/** Text axes in a face: along `x`, flipped to read left to right, and the in-face perpendicular that keeps it unmirrored. */
function axes(face:Face,along:'a'|'b'):[Vec3,Vec3]{
 const f=FRAME[face];let x=along==='a'?f.a:f.b,y=along==='a'?f.b:f.a;
 const [x0,x1]=project(x);if(x0<-1e-9||(Math.abs(x0)<1e-9&&x1<0))x=scale(x,-1);
 const [a,b]=project(x),[c,d]=project(y);if(a*d-b*c<0)y=scale(y,-1);
 return [x,y];
}
/** Lines of text drawn in the plane of a face, centred on `p`. */
function faceText(p:Vec3,[x,y]:[Vec3,Vec3],lines:string[],o:{size:number;fill?:string;fills?:(string|undefined)[];bold?:boolean;halo?:boolean;key:string}){
 const [px,py]=screen(p),[a,b]=project(x),[c,d]=project(y),gap=o.size*LINE_HEIGHT;
 return <text key={o.key} transform={`matrix(${a} ${b} ${c} ${d} ${px} ${py})`} fontSize={o.size} fontWeight={o.bold?700:400} fill={o.fill??INK} textAnchor="middle" dominantBaseline="central" {...o.halo?{stroke:'#FFFFFF',strokeWidth:3,paintOrder:'stroke'}:{}}>
  {lines.map((l,k)=><tspan key={k} x="0" y={(k-(lines.length-1)/2)*gap} fill={o.fills?.[k]}>{l}</tspan>)}</text>;
}
/** A curly brace along the edge from `from` to `to`, its point turned towards `inward` at fraction `tip` of the edge. */
function brace(from:Vec3,to:Vec3,inward:Vec3,key:string,color:string,tip:number){
 const edge=add(to,scale(from,-1)),pointAt=(along:number,height:number)=>add(from,scale(edge,along),scale(inward,height));
 const ps=[pointAt(0,0),pointAt(.04,.09),pointAt(tip-.04,.09),pointAt(tip,.18),pointAt(tip+.04,.09),pointAt(.96,.09),pointAt(1,0)];
 return <polyline key={key} points={points(ps)} fill="none" stroke={color} strokeWidth="1.4" strokeLinejoin="round"/>;
}

function plateItems(p:SolidPlate,side:'before'|'after',color:string,sharedPaint:string):Item[]{
 const face=p.face,frame=FRAME[face],rowCount=p.limbsA.length,colCount=p.limbsB.length,items:Item[]=[],key=`${side}-${p.component}`,reading=axes(face,face==='top'?'b':'a');
 const label=(k:number,limb:number,letter:'a'|'b')=>letter+subscript(side==='after'?limb:k)+(side==='before'?'⁽'+superscript(p.modulus)+'⁾':'');
 const header=(rows:Span,cols:Span,weight:number,text:string,namePoint:Vec3,k:string)=>{
  // A weight above the prime power also shows its residue, in the colour of the factor it is taken modulo.
  const r=rect(face,rows,cols),lines=['×'+weight,...weight%p.modulus===weight?[]:['≡ '+(weight%p.modulus)]];
  items.push({depth:depth(center(r)),node:<g key={k}><polygon points={points(r)} fill={weight===1?'#FFFFFF':'#D4D4D4'} stroke={RULE} strokeWidth="1.2"/>
   {faceText(center(r),reading,lines,{size:18,fills:[undefined,textInk(color)],key:'w'})}{faceText(namePoint,reading,[text],{size:19,key:'n'})}</g>});
 };
 p.limbsA.forEach((limb,k)=>header([k,k+1],[colCount+.15,colCount+1.15],p.weightsA[k],label(k,limb,'a'),facePoint(face,k+.5,colCount+1.5),`${key}-ha${k}`));
 p.limbsB.forEach((limb,k)=>header([rowCount+.15,rowCount+1.15],[k,k+1],p.weightsB[k],label(k,limb,'b'),facePoint(face,rowCount+1.5,k+.5),`${key}-hb${k}`));
 // A layer is offset behind its plate, so its strips along the inner edges show beside the plate. The label sits in one
 // of them, away from the corner that the blocks and dotted lines use: to the right on the top face, to the left on the
 // left face and low on the right face. Each sum of limbs is written outside the inner edge it spans, with a brace, like
 // a side length in a geometry figure, towards the outer end of the edge.
 p.layers.forEach((l,k)=>{
  const offset=-LAYER*(k+1),r=rect(face,l.rows,l.cols,offset),c=center(r),along=(s:Span)=>s[0]+SUM_LABEL_AT*(s[1]-s[0]);
  items.push({depth:depth(c),node:<g key={`${key}-l${k}`} data-solid-layer={l.name}><polygon points={points(r)} fill={whiteFill(color,.30)} stroke={color} strokeWidth="1.8"/>
   {brace(facePoint(face,l.rows[0],l.cols[0]-.06,offset),facePoint(face,l.rows[1],l.cols[0]-.06,offset),scale(frame.b,-1),'brace-a',color,SUM_LABEL_AT)}
   {brace(facePoint(face,l.rows[0]-.06,l.cols[0],offset),facePoint(face,l.rows[0]-.06,l.cols[1],offset),scale(frame.a,-1),'brace-b',color,SUM_LABEL_AT)}
   {faceText(facePoint(face,along(l.rows),l.cols[0]-.5,offset),axes(face,'a'),[planeText(l.planeA,'a')],{size:18,halo:true,key:'pa'})}
   {faceText(facePoint(face,l.rows[0]-.5,along(l.cols),offset),axes(face,'b'),[planeText(l.planeB,'b')],{size:18,halo:true,key:'pb'})}
   {faceText(face==='left'?facePoint(face,l.rows[0]+.65*(l.rows[1]-l.rows[0]),l.cols[0]+.45,offset):facePoint(face,l.rows[0]+.45,l.cols[0]+.65*(l.cols[1]-l.cols[0]),offset),reading,[l.coefficient+' '+named(l.name)],{size:18,bold:true,halo:true,key:'c'})}</g>});
 });
 const grid=rect(face,[0,rowCount],[0,colCount]),lines:Vec3[][]=[...Array.from({length:rowCount-1},(_,k)=>[facePoint(face,k+1,0),facePoint(face,k+1,colCount)]),...Array.from({length:colCount-1},(_,k)=>[facePoint(face,0,k+1),facePoint(face,rowCount,k+1)])];
 const base=depth(center(grid));
 items.push({depth:base,node:<g key={`${key}-grid`}><polygon points={points(grid)} fill="none" stroke={INK} strokeWidth="1.6"/>{lines.map((l,k)=><polyline key={k} points={points(l)} fill="none" stroke={INK} strokeWidth="1.2"/>)}</g>});
 p.cells.forEach((cell,k)=>{const r=rect(face,cell.rows,cell.cols);
  items.push({depth:base+.001,node:<g key={`${key}-c${k}`} data-solid-cell={cell.name}><polygon points={points(r)} fill={whiteFill(color,.55)} stroke={INK} strokeWidth="2.2"/>{faceText(center(r),reading,[cell.coefficient,named(cell.name)],{size:18,bold:true,key:'t'})}</g>});});
 // Cells of products drawn as a block keep a mark on the plate, so each plate shows every term it uses: thin stripes of
 // the plate's colour on white, lighter than a product of its own.
 p.shared.forEach((cell,k)=>{const r=rect(face,cell.rows,cell.cols);
  items.push({depth:base+.001,node:<polygon key={`${key}-s${k}`} data-solid-shared={'T'+cell.t} points={points(r)} fill={sharedPaint} stroke={INK} strokeWidth="2.2"/>});});
 // Each separate construction is modulo its own factor, named at the free corner by its plate. The combined construction
 // has one modulus, named in the title.
 const [mx,my]=screen(face==='top'?facePoint(face,rowCount+.6,colCount+.6):facePoint(face,rowCount+.15,colCount+.6)),anchor=face==='top'?'middle':face==='left'?'end':'start';
 if(side==='before')items.push({depth:base+.002,node:<text key={`${key}-mod`} x={mx} y={my} fontSize="24" fontWeight="700" fill={textInk(color)} textAnchor={anchor} dominantBaseline="central" stroke="#FFFFFF" strokeWidth="4" paintOrder="stroke">{`mod ${p.modulus}`}</text>});
 return items;
}

type Box={lo:number[];hi:number[]};
const extent=(corners:Vec3[]):Box=>({lo:[0,1,2].map(k=>Math.min(...corners.map(c=>c[k]))),hi:[0,1,2].map(k=>Math.max(...corners.map(c=>c[k])))});
const overlaps=(a:Box,b:Box)=>[0,1,2].every(k=>a.lo[k]<b.hi[k]-1e-9&&b.lo[k]<a.hi[k]-1e-9);
const corners8=(b:Box):Vec3[]=>[0,1,2,3,4,5,6,7].map(n=>[0,1,2].map(k=>(n>>k)&1?b.hi[k]:b.lo[k]) as Vec3);
/** The lines of a block's label and its drawn size. A product of sums of limbs also names its sums, since no plate
 * shows them. */
function blockLabel(b:SolidBlock){
 const lines=[b.coefficient,named(b.name),...[b.planeA,b.planeB].some(p=>p.filter(Boolean).length>1)?[`(${planeText(b.planeA,'a')})(${planeText(b.planeB,'b')})`]:[]];
 return {lines,w:Math.max(...lines.map((l,k)=>l.length*(k<2?18*BOLD_GLYPH_EM:16*PLAIN_GLYPH_EM)))+12,h:lines.length*21+6};
}
/** A block fills the unit-deep slab of the cube behind the cells of one of its plates, the first that no earlier block
 * fills, or else the box around all of them. The cost counts boxes without a free slab and labels that touch. */
function placeBlocks(s:SolidSide):{boxes:Box[];cost:number}{
 const boxes:Box[]=[];let cost=0;
 for(const b of s.blocks){
  const slabs=b.members.map(m=>extent([-1,0].flatMap(offset=>rect(s.plates[m.plate].face,m.rows,m.cols,offset,0))));
  const free=slabs.find(x=>!boxes.some(y=>overlaps(x,y)));
  if(!free)cost+=NO_FREE_SLAB_PENALTY;
  boxes.push(free??extent(slabs.flatMap(x=>[x.lo as Vec3,x.hi as Vec3])));
 }
 // Labels sit at the drawn centres of the boxes; two labels must not touch.
 const labels=boxes.map((b,i)=>({position:screen(center(corners8(b))),...blockLabel(s.blocks[i])}));
 labels.forEach((a,i)=>labels.slice(i+1).forEach(b=>{if(Math.abs(a.position[0]-b.position[0])<(a.w+b.w)/2+4&&Math.abs(a.position[1]-b.position[1])<(a.h+b.h)/2+4)cost++;}));
 return {boxes,cost};
}
/** The faces for the plates, keeping the given ones unless another assignment draws the blocks with fewer collisions. */
function arrange(view:SolidView):SolidView{
 const k=view.after.plates.length,given=view.after.plates.map(p=>p.face);
 const withFaces=(s:SolidSide,faces:Face[])=>({...s,plates:s.plates.map((p,i)=>({...p,face:faces[i]}))});
 const best=[given,...permutations<Face>(['top','left','right'],k)].map(faces=>({faces,cost:placeBlocks(withFaces(view.after,faces)).cost})).reduce((a,b)=>b.cost<a.cost?b:a);
 return {before:withFaces(view.before,best.faces),after:withFaces(view.after,best.faces)};
}

function sideItems(s:SolidSide,side:'before'|'after',colors:string[],paints:string[]):Item[]{
 const items=s.plates.flatMap(p=>plateItems(p,side,colors[p.component],paints[p.component])),{boxes}=placeBlocks(s);
 s.blocks.forEach((b,n)=>{
  const {lo,hi}=boxes[n];
  const corner=(x:number,y:number,z:number):Vec3=>[x?hi[0]:lo[0],y?hi[1]:lo[1],z?hi[2]:lo[2]];
  // The block wears the same stripes as the cells it covers: each face facing a plate in that plate's colour.
  const faceColor=(face:Face)=>{const m=b.members.find(m=>s.plates[m.plate].face===face);return m?paints[s.plates[m.plate].component]:paints[colors.length];};
  const sides:[Face,Vec3[]][]=[['top',[corner(1,1,1),corner(0,1,1),corner(0,0,1),corner(1,0,1)]],['left',[corner(1,1,1),corner(0,1,1),corner(0,1,0),corner(1,1,0)]],['right',[corner(1,1,1),corner(1,0,1),corner(1,0,0),corner(1,1,0)]]];
  const mid:Vec3=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2],[cx,cy]=screen(mid);
  items.push({depth:depth(mid),node:<g key={`block-${b.t}`} data-solid-block={b.name}>{sides.map(([face,ps])=><polygon key={face} points={points(ps)} fill={faceColor(face)} stroke={INK} strokeWidth="2" strokeLinejoin="round"/>)}</g>});
  // Labels of blocks come after every block, so a block in front never hides one.
  const {lines,w,h}=blockLabel(b);
  items.push({depth:Math.max(...boxes.map(x=>depth(x.hi as Vec3))),node:<g key={`block-label-${b.t}`}><rect x={cx-w/2} y={cy-h/2} width={w} height={h} fill="#FFFFFF" stroke={INK} strokeWidth="1.4"/>
   {lines.map((l,k)=><text key={k} x={cx} y={cy+(k-(lines.length-1)/2)*21} fontSize={k<2?18:16} fontWeight={k<2?700:400} textAnchor="middle" dominantBaseline="central">{l}</text>)}</g>});
  for(const m of b.members){
   const face=s.plates[m.plate].face,axis=FRAME[face].n.findIndex(Boolean);
   for(const c of rect(face,m.rows,m.cols,0)){
    const unexploded=add(c,scale(FRAME[face].n,-EXPLODE)),end=unexploded.map((v,k)=>k===axis?hi[k]:Math.min(hi[k],Math.max(lo[k],v))) as Vec3;
    items.push({depth:depth(center([c,end])),node:<polyline key={`trace-${b.t}-${m.plate}-${c.join()}`} points={points([end,c])} fill="none" stroke={INK} strokeWidth="1.2" strokeDasharray="2 4"/>});
   }
  }
 });
 return items;
}
/** The lines of a text element: one per tspan, or its own text. */
function textLines(children:ReactNode):string[]{
 const parts=Array.isArray(children)?children:[children];
 const lines=parts.flatMap(c=>typeof c==='string'||typeof c==='number'?[String(c)]:c&&typeof c==='object'&&'props' in c?[String((c as {props:{children?:unknown}}).props.children??'')]:[]);
 return lines.length?lines:[''];
}
/** The drawn extent of the items: polygon and polyline points, and the boxes of text estimated from their strings. */
function bounds(items:Item[]){
 const xs:number[]=[],ys:number[]=[];
 const visit=(n:ReactNode):void=>{
  if(Array.isArray(n)){n.forEach(visit);return;}
  if(!n||typeof n!=='object'||!('props' in n))return;
  const element=n as {type:unknown;props:Record<string,unknown>},p=element.props;
  if(typeof p.points==='string')for(const pair of p.points.split(' ')){const [x,y]=pair.split(',').map(Number);xs.push(x);ys.push(y);}
  if(element.type==='text'){
   const lines=textLines(p.children as ReactNode),size=Number(p.fontSize),em=Number(p.fontWeight)>=700?BOLD_GLYPH_EM:PLAIN_GLYPH_EM;
   const halfWidth=Math.max(...lines.map(l=>l.length))*size*em/2+TEXT_MARGIN,halfHeight=lines.length*size*LINE_HEIGHT/2+TEXT_MARGIN;
   const matrix=typeof p.transform==='string'?p.transform.match(/matrix\(([^)]*)\)/):null;
   if(matrix){
    const [a,b,c,d,e,f]=matrix[1].split(' ').map(Number);
    for(const [x,y] of [[-halfWidth,-halfHeight],[halfWidth,-halfHeight],[halfWidth,halfHeight],[-halfWidth,halfHeight]]){xs.push(a*x+c*y+e);ys.push(b*x+d*y+f);}
   }else if(typeof p.x==='number'&&typeof p.y==='number'){
    const left=p.textAnchor==='start'?p.x-TEXT_MARGIN:p.textAnchor==='end'?p.x-2*halfWidth:p.x-halfWidth;
    xs.push(left,left+2*halfWidth);ys.push(p.y-halfHeight,p.y+halfHeight);
   }
   return;
  }
  visit(p.children as ReactNode);
 };
 items.forEach(i=>visit(i.node));
 return {x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
}

/** Separate constructions of the prime-power components (left, combined by the Chinese remainder theorem) and the
 * combined construction (right), drawn on the same plates. Products that several components use are drawn once, as a
 * block between plates. */
export function CompositeSolid({view,components,en}:{view:SolidView;components:number[];en:boolean}){
 const colors=components.map(primePowerColor);
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,''),stripes=[...colors.map(c=>whiteFill(c,.55)),'#BDBDBD'],paints=stripes.map((_,i)=>`url(#${uid}-shared-${i})`);
 const placed=arrange(view),before=sideItems(placed.before,'before',colors,paints),after=sideItems(placed.after,'after',colors,paints);
 const boundsBefore=bounds(before),boundsAfter=bounds(after),pad=16,title=40,gap=96;
 const widthBefore=boundsBefore.x1-boundsBefore.x0,widthAfter=boundsAfter.x1-boundsAfter.x0,top=title+4;
 const shiftBefore=[pad-boundsBefore.x0,top-boundsBefore.y0],shiftAfter=[pad+widthBefore+gap-boundsAfter.x0,top-boundsAfter.y0];
 const width=pad*2+widthBefore+gap+widthAfter,height=top+Math.max(boundsBefore.y1-boundsBefore.y0,boundsAfter.y1-boundsAfter.y0)+pad;
 const draw=(items:Item[])=>[...items].sort((a,b)=>a.depth-b.depth).map(i=>i.node);
 const word=(n:number)=>en?(n===1?'product':'products'):'積';
 // The arrow between the two sides, in the title row.
 const arrowX=pad+widthBefore+12,arrowY=title/2+4,arrowLength=gap-24;
 return <figure className="composite-solid" data-composite-solid={components.join('x')} data-solid-before={view.before.products} data-solid-after={view.after.products}>
  <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={en?`Separate constructions, ${view.before.products} products, and the combined construction, ${view.after.products} products`:`成分ごとの構成 ${view.before.products} 積と、まとめた構成 ${view.after.products} 積`}>
   <defs>{stripes.map((c,i)=><pattern key={i} id={`${uid}-shared-${i}`} patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)"><rect width="9" height="9" fill="#FFFFFF"/><rect width="3" height="9" fill={c}/></pattern>)}</defs>
   <text x={pad+widthBefore/2} y={title/2} fontSize="26" fontWeight="700" textAnchor="middle" dominantBaseline="central">CRT {view.before.plates.flatMap((p,i)=>[i?' + ':'',<tspan key={i} fill={textInk(colors[p.component])}>{p.products}</tspan>])} = {view.before.products} {word(view.before.products)}</text>
   <polygon points={`${arrowX},${arrowY-7} ${arrowX+arrowLength-26},${arrowY-7} ${arrowX+arrowLength-26},${arrowY-16} ${arrowX+arrowLength},${arrowY} ${arrowX+arrowLength-26},${arrowY+16} ${arrowX+arrowLength-26},${arrowY+7} ${arrowX},${arrowY+7}`} fill="#FFFFFF" stroke={INK} strokeWidth="2.4" strokeLinejoin="miter"/>
   <text x={shiftAfter[0]+(boundsAfter.x0+boundsAfter.x1)/2} y={title/2} fontSize="26" fontWeight="700" textAnchor="middle" dominantBaseline="central">{view.after.products} {word(view.after.products)} (mod {components.reduce((product,factor)=>product*factor,1)} = {components.flatMap((factor,i)=>[i?' × ':'',<tspan key={i} fill={textInk(colors[i])}>{factor}</tspan>])})</text>
   <g transform={`translate(${shiftBefore[0]} ${shiftBefore[1]})`}>{draw(before)}</g>
   <g transform={`translate(${shiftAfter[0]} ${shiftAfter[1]})`}>{draw(after)}</g>
  </svg>
  <figcaption>{en?'Left: one construction per prime-power factor, combined by the Chinese remainder theorem (CRT). The right side is one computation modulo the composite, drawn on each plate reduced modulo the factor of that colour. Each striped block is one product shared by two or more components. Filled cells are products of single limbs; light layers are products of planes formed by adding limbs.':'左は、素数の冪の因数ごとの構成を中国剰余定理（CRT）で合わせたものです。右は合成数を法とする 1 つの計算で、各板はそれを同じ色の因数を法として見たものです。縞のブロックはどれも、2 つ以上の成分が共有する 1 本の積です。塗ったセルはリムどうしの積、薄い層はリムを足した平面どうしの積です。'}</figcaption>
 </figure>;
}
