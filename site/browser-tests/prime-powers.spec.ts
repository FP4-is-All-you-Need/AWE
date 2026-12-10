import {test,expect} from '@playwright/test';
import fs from 'node:fs';
// The saved prime-power sets led by 61 (with an engine run) and by 107, taken from the data.
const powerSets:{id:string;verification:{moduli:number[]}}[]=JSON.parse(fs.readFileSync('../data/modular/powers.json','utf8')).sets;
const id=powerSets.find(s=>s.verification.moduli[0]===61)!.id,other=powerSets.find(s=>s.verification.moduli[0]===107)!.id;
for(const width of [1440,390])for(const lang of ['en','ja'])test(`FP4 periodic table includes measured cubes ${width} ${lang}`,async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height:1000});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(`/?prime_forms=0&lang=${lang}&b=53&modset_id=${id}`);const table=page.locator('.prime-table');await expect(table.locator('[data-prime-modulus]')).toHaveCount(58);
 await expect(table.locator(':scope > summary')).toContainText(lang==='en'?'FP4 periodic table':'FP4 の周期表');await expect(table.locator('.prime-intro')).toContainText('FP4');
 for(const m of [343,512,625,729,1331,2197,2401])await expect(table.locator(`[data-prime-modulus="${m}"]`)).toHaveAttribute('data-recorded','true');
 const cube=table.locator('[data-prime-modulus="343"]');await expect(cube).toHaveAttribute('data-in-set','true');await expect(cube.locator('[data-measured-marker]')).toHaveCount(0);
 await cube.click();await expect(table.locator('.prime-inspection .construction-detail')).toBeVisible();await expect(table.locator('[data-weight-variant]')).toHaveCount(5);
 // A click anywhere along the heading reaches the heading, not the weight buttons below it.
 const heading=table.locator('.prime-set-history > summary');await heading.scrollIntoViewIfNeeded();
 expect(await heading.evaluate(s=>{const r=s.getBoundingClientRect();return [.1,.3,.5,.7,.9].filter(f=>!s.contains(document.elementFromPoint(r.left+r.width*f,r.top+r.height/2))).length;})).toBe(0);
 const served=(await (await page.request.get('/modular/powers.json')).json()).sets.find((s:{id:string})=>s.id===id);
 const named=[...new Set((served.usage??[]).flatMap((u:{device?:string})=>u.device?[u.device.replace(/^NVIDIA /,'')]:[]))].sort().join(',');
 await heading.click();await expect(table.locator(`[data-prime-set="${id}"]`)).toHaveAttribute('data-engines',named);
 await expect(table.locator(`[data-prime-set="${other}"]`)).toHaveAttribute('data-engines','');
 const figure=table.locator('.prime-table-figure');expect(await figure.evaluate(n=>n.scrollHeight<=n.clientHeight)).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(width===390){await table.locator('[data-prime-modulus="157"]').scrollIntoViewIfNeeded();await figure.evaluate(n=>n.scrollLeft=n.scrollWidth);await expect(table.locator('[data-prime-modulus="157"]')).toBeInViewport();}
 await expect(table.locator('.katex-error')).toHaveCount(0);expect(errors).toEqual([]);
});

test('a prime power with no saved set opens the same detail as a saved modulus',async({page})=>{
 await page.setViewportSize({width:1400,height:1000});
 await page.goto('/?lang=ja');
 const table=page.locator('.prime-table'),detail=table.locator('.prime-inspection > .construction-detail');
 await table.locator('[data-prime-modulus="13"]').click();
 const title=detail.locator(':scope > summary');
 await expect(title).toHaveAttribute('data-section-number',/\d+\.3/);
 const section=await title.getAttribute('data-section-number');
 await table.locator('[data-prime-modulus="4096"]').click();
 await expect(title).toContainText('4096');
 await expect(title).toHaveAttribute('data-section-number',section!);
 await expect(table.locator('.prime-set-history > summary')).toContainText('この法を使う組 (0)');
 const layout=detail.locator('[name=expansion_layout]');
 await expect(layout).toHaveValue('products');
 await expect(detail.locator('[name=limb_order]')).toHaveValue('weight');
 await layout.selectOption('compact');
 const board=detail.locator('[data-compact-grid="2"]');
 const column=board.locator('[data-tex="512"]').first(),formula=board.locator('[data-tex^="c_{2}T_{2}="]');
 await expect(formula).toBeVisible();
 await page.evaluate(()=>document.fonts.ready);
 const scroll=await detail.locator(':scope > .paper-scroll').boundingBox();
 for(const item of [column,formula]){
  const box=await item.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(scroll!.x);
  expect(box!.x+box!.width).toBeLessThanOrEqual(scroll!.x+scroll!.width);
 }
});

for(const lang of ['ja','en'])test(`prime-power notes follow the selected construction in ${lang}`,async({page})=>{
 await page.goto('/?lang='+lang);
 const table=page.locator('.prime-table'),detail=table.locator('.prime-inspection > .construction-detail');
 await table.locator('[data-prime-modulus="4096"]').click();
 const weights=detail.locator('[data-limb-weights]');
 await expect(weights).toContainText(lang==='ja'?'16 項のうち 6 項':'6 of the 16 terms');
 await expect(weights).toContainText(lang==='ja'?'下位 3 ビット':'low 3 bits');
 await expect(detail).toContainText(lang==='ja'?'リム列は 2048 通り':'2048 A-side limb tuples');
 await expect(detail).toContainText(lang==='ja'?'平面の値の組は 4 通り':'4 distinct tuples of plane values');
 for(const m of [343,729]){
  await table.locator(`[data-prime-modulus="${m}"]`).click();
  await expect(detail.locator(':scope > summary')).toContainText(String(m));
  await expect(detail.locator('.equation')).toContainText('Karatsuba');
 }
 await table.locator('[data-prime-modulus="512"]').click();
 await expect(detail.locator('.equation')).toContainText(lang==='ja'?'直接積':'Multiply the limb pairs');
});
