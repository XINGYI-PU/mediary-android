import {test,expect} from '@playwright/test';
async function openForm(page:import('@playwright/test').Page){
 await page.goto('/',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'同意并开始',exact:true}).click();await page.getByRole('button',{name:'添加计划',exact:true}).click();
 await page.getByLabel('提醒时间',{exact:true}).fill('09:00');
 await page.getByRole('textbox',{name:'药品名称 1',exact:true}).fill('测试边界药');
 await page.getByRole('textbox',{name:'剂量 1',exact:true}).fill('1片');
}
test('duplicate group is rejected atomically and corrected without clearing the form',async({page})=>{
 await openForm(page);await page.getByRole('button',{name:'添加一种药品',exact:true}).click();
 await page.getByRole('textbox',{name:'药品名称 2',exact:true}).fill('测试边界药');await page.getByRole('textbox',{name:'剂量 2',exact:true}).fill('1片');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect(page.getByText('包含重复计划，请核对后再导入',{exact:true}).filter({visible:true}).first()).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('mediary-data-v1')||'{}').plans.length)).toBe(0);
 await page.getByRole('textbox',{name:'药品名称 2',exact:true}).fill('测试边界药B');await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
});
test('unknown acknowledged save locks fields and retries once without duplicate plans',async({page})=>{
 await openForm(page);
 await page.evaluate(()=>{
  const original=Storage.prototype.setItem;let fail=true;
  Storage.prototype.setItem=function(key,value){original.call(this,key,value);if(key==='mediary-data-v1'&&fail){fail=false;throw Error('test lost acknowledgement');}};
 });
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect(page.getByRole('button',{name:'重试保存',exact:true})).toBeVisible();
 await expect(page.getByRole('textbox',{name:'药品名称 1',exact:true})).not.toBeEditable();
 await page.getByRole('button',{name:'重试保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('mediary-data-v1')||'{}').plans.length)).toBe(1);
});
test('multi-time medicine removes one slot without deleting other times or its snapshot',async({page})=>{
 page.on('dialog',dialog=>{void dialog.accept();});await openForm(page);await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 await page.getByRole('button',{name:'修改本药计划',exact:true}).click();await page.getByRole('button',{name:'添加时间',exact:true}).click();await page.getByLabel('提醒时间 2',{exact:true}).fill('18:00');
 await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 await expect(page.getByText('18:00',{exact:true}).filter({visible:true})).toBeVisible();
 await page.getByRole('button',{name:'删除时段',exact:true}).first().click();
 await expect(page.getByText('09:00',{exact:true}).filter({visible:true})).toHaveCount(0);
 await expect(page.getByText('18:00',{exact:true}).filter({visible:true})).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('mediary-data-v1')||'{}').plans[0].times)).toEqual(['18:00']);
 await page.screenshot({path:'artifacts/mediary-local-plans.png',fullPage:true});
});

test('untouched mixed notes keep each medicine’s original value during a slot edit',async({page})=>{
 await openForm(page);await page.getByRole('button',{name:'添加一种药品',exact:true}).click();
 await page.getByRole('textbox',{name:'药品名称 2',exact:true}).fill('测试独立备注药B');await page.getByRole('textbox',{name:'剂量 2',exact:true}).fill('2片');
 await page.getByRole('textbox',{name:'用药备注',exact:true}).fill('共用原备注');await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 await page.getByRole('button',{name:'修改本药计划',exact:true}).first().click();await page.getByRole('textbox',{name:'用药备注',exact:true}).fill('A独立备注');await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 await page.getByRole('button',{name:'编辑时段',exact:true}).click();await expect(page.getByRole('textbox',{name:'用药备注',exact:true})).toHaveValue('');
 await page.getByRole('textbox',{name:'剂量 1',exact:true}).fill('3片');await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('mediary-data-v1')||'{}').plans.map((p:{note:string})=>p.note))).toEqual(['A独立备注','共用原备注']);
});
