import {test,expect} from '@playwright/test';
test('unconfigured cloud leaves guest data usable and clearly disables login',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.getByText('Mediary · 访客模式 · 本地数据',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'登录用户模式',exact:true}).click();
 await expect(page.getByText('云端尚未配置，当前可使用访客模式',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'登录',exact:true})).toBeDisabled();
 await page.screenshot({path:'artifacts/mediary-modes.png',fullPage:true});
 await page.getByRole('button',{name:'继续使用访客模式',exact:true}).click();
 await page.getByRole('tab',{name:/今日/}).click();await page.getByRole('button',{name:'同意并开始',exact:true}).click();
 await page.getByRole('tab',{name:/我的/}).click();
 await expect(page.getByText('访客 · 本机保存',{exact:true}).filter({visible:true})).toBeVisible();
 await page.getByRole('button',{name:'语言',exact:true}).click();await page.getByRole('button',{name:'English',exact:true}).click();await page.getByRole('button',{name:'Back to profile',exact:true}).click();
 await page.getByRole('button',{name:'Account and security',exact:true}).click();
 await expect(page.getByText('Cloud access is not configured yet. Guest mode is available',{exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
