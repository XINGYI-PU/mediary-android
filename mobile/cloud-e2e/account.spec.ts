import {test,expect,type Page} from '@playwright/test';

async function backend(page:Page){
 const calls:{path:string;body:any}[]=[];let failMail=false,failDelete=false;
 const user={id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email:'member@example.test',aud:'authenticated',role:'authenticated',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
 const expiry=Math.floor(Date.now()/1000)+3600;
 const encode=(value:unknown)=>btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 const session={access_token:encode({alg:'HS256'})+'.'+encode({sub:user.id,exp:expiry,role:'authenticated'})+'.test',refresh_token:'test-refresh',token_type:'bearer',expires_in:3600,expires_at:expiry,user};
 await page.route('http://127.0.0.1:56889/**',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  const body=req.postData()?req.postDataJSON():null;calls.push({path,body});
  const json=(data:unknown,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
  if(path==='/auth/v1/token'){await json(session);return;}
  if(path==='/auth/v1/resend'||path==='/auth/v1/recover'){await json(failMail?{msg:'mail unavailable'}:{},failMail?500:200);return;}
  if(path==='/auth/v1/user'){await json(user);return;}
  if(path==='/auth/v1/logout'){await json({});return;}
  if(path==='/account/delete'){await json(failDelete?{error:'authentication_failed'}:{deleted:true},failDelete?403:200);return;}
  if(path==='/rest/v1/mediary_states'){await json([]);return;}
  throw Error('Unexpected request '+path);
 });
 return {calls,set failMail(value:boolean){failMail=value;},set failDelete(value:boolean){failDelete=value;}};
}

test('resend and recover validate address, throttle successful mail, and show delivery errors',async({page})=>{
 const api=await backend(page);await page.goto('/account');
 await expect(page.getByRole('button',{name:'重新发送验证邮件',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'找回密码',exact:true}).click();await expect(page.getByText('请先填写有效邮箱',{exact:true})).toBeVisible();expect(api.calls).toHaveLength(0);
 await page.getByLabel('邮箱',{exact:true}).fill('member@example.test');
 api.failMail=true;await page.getByRole('button',{name:'找回密码',exact:true}).click();await expect(page.getByText('邮件发送失败，请稍后重试；若持续失败，请检查邮件服务配置',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'没有账号，去注册',exact:true}).click();await expect(page.getByRole('button',{name:'找回密码',exact:true})).toHaveCount(0);
 api.failMail=false;await page.getByRole('button',{name:'重新发送验证邮件',exact:true}).click();await expect(page.getByText(/如果该邮箱需要验证/)).toBeVisible();
 expect(api.calls.find(c=>c.path==='/auth/v1/resend')?.body.type).toBe('signup');
 const count=api.calls.length;await page.getByRole('button',{name:'重新发送验证邮件',exact:true}).click();await expect(page.getByText('请等待60秒后再次发送邮件',{exact:true})).toBeVisible();expect(api.calls.length).toBe(count);
 await page.getByRole('button',{name:'已有账号，去登录',exact:true}).click();await expect(page.getByRole('button',{name:'重新发送验证邮件',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'找回密码',exact:true})).toBeVisible();
});

test('PKCE recovery survives session remount and opens password form; invalid links fail closed',async({page})=>{
 const api=await backend(page);await page.goto('/account');await page.getByLabel('邮箱',{exact:true}).fill('member@example.test');await page.getByRole('button',{name:'找回密码',exact:true}).click();await expect(page.getByText(/如果该邮箱已注册/)).toBeVisible();
 await page.goto('/auth/callback?code=test-recovery-code');await expect(page).toHaveURL(/\/auth\/reset-password$/);
 expect(api.calls.find(c=>c.path==='/auth/v1/token')?.body.code_verifier).toBeTruthy();
 await page.getByLabel('新密码',{exact:true}).fill('NewPassword123');await page.getByLabel('再次输入新密码',{exact:true}).fill('mismatch');await page.getByRole('button',{name:'保存新密码',exact:true}).click();await expect(page.getByText('两次输入的密码不一致',{exact:true})).toBeVisible();
 await page.getByLabel('再次输入新密码',{exact:true}).fill('NewPassword123');await page.getByRole('button',{name:'保存新密码',exact:true}).click();await expect(page.getByText('密码修改成功，下次登录请使用新密码。',{exact:true})).toBeVisible();
 expect(api.calls.find(c=>c.path==='/auth/v1/user'&&c.body?.password)?.body.password).toBe('NewPassword123');
 await page.goto('/auth/callback?error=access_denied');await expect(page.getByText(/链接无法完成验证/)).toBeVisible();
});

test('email change stays pending; deletion requires password and confirmation and handles failures',async({page})=>{
 const api=await backend(page);await page.goto('/account');await page.getByLabel('邮箱',{exact:true}).fill('member@example.test');await page.getByLabel('密码',{exact:true}).fill('TestPassword123');await page.getByRole('button',{name:'登录',exact:true}).click();await expect(page).not.toHaveURL(/\/account$/);await page.goto('/account');
 await page.getByRole('button',{name:'修改邮箱',exact:true}).click();await page.getByLabel('新邮箱',{exact:true}).fill('new@example.test');await page.getByRole('button',{name:'发送邮箱变更确认',exact:true}).click();await expect(page.getByText(/修改邮箱申请已提交/)).toBeVisible();expect(api.calls.find(c=>c.path==='/auth/v1/user'&&c.body?.email)?.body.email).toBe('new@example.test');await expect(page.getByText('member@example.test',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'返回账号设置',exact:true}).click();await page.getByRole('button',{name:'注销账号',exact:true}).click();await page.getByRole('button',{name:'永久注销账号',exact:true}).click();await expect(page.getByText('注销账号前请输入当前密码',{exact:true})).toBeVisible();
 await page.getByLabel('当前密码',{exact:true}).fill('WrongPassword');page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'永久注销账号',exact:true}).click();expect(api.calls.filter(c=>c.path==='/account/delete')).toHaveLength(0);
 api.failDelete=true;page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'永久注销账号',exact:true}).click();await expect(page.getByText('身份验证失败，请检查当前密码或重新登录',{exact:true})).toBeVisible();
 api.failDelete=false;page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'永久注销账号',exact:true}).click();await expect(page.getByRole('button',{name:'登录',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'永久注销账号',exact:true})).toHaveCount(0);
});

test('profile groups settings and account switching confirms before ending a session',async({page})=>{
 const api=await backend(page);await page.goto('/settings');
 await expect(page.getByRole('button',{name:'登录或注册',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'家人共享',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'永久注销账号',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'切换账号',exact:true}).click();await expect(page.getByText('当前使用',{exact:true})).toBeVisible();await page.getByRole('button',{name:'取消',exact:true}).click();
 await page.getByRole('button',{name:'账号与安全',exact:true}).click();await page.getByLabel('邮箱',{exact:true}).fill('member@example.test');await page.getByLabel('密码',{exact:true}).fill('TestPassword123');await page.getByRole('button',{name:'登录',exact:true}).click();await expect(page).not.toHaveURL(/\/account$/);await page.goto('/settings');
 await expect(page.getByText('member@example.test',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'家人共享',exact:true})).toBeVisible();
 await page.screenshot({path:'artifacts/profile-signed-in.png',fullPage:true});
 await page.getByRole('button',{name:'切换账号',exact:true}).click();await expect(page.getByRole('button',{name:'登录其他账号',exact:true})).toBeVisible();await page.waitForTimeout(400);await page.screenshot({path:'artifacts/profile-switcher.png',fullPage:true});page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'登录其他账号',exact:true}).click();expect(api.calls.filter(c=>c.path==='/auth/v1/logout')).toHaveLength(0);
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'登录其他账号',exact:true}).click();await expect(page).toHaveURL(/\/account$/);await expect(page.getByRole('button',{name:'登录',exact:true})).toBeVisible();expect(api.calls.filter(c=>c.path==='/auth/v1/logout')).toHaveLength(1);
 await page.getByLabel('邮箱',{exact:true}).fill('member@example.test');await page.getByLabel('密码',{exact:true}).fill('TestPassword123');await page.getByRole('button',{name:'登录',exact:true}).click();await expect(page).not.toHaveURL(/\/account$/);await page.goto('/settings');await page.getByRole('button',{name:'切换账号',exact:true}).click();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'使用访客模式',exact:true}).click();await expect(page.getByRole('button',{name:'登录或注册',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'家人共享',exact:true})).toHaveCount(0);
});

test('profile preferences navigate back with persisted language and isolated data controls',async({page})=>{
 await backend(page);await page.goto('/');await page.getByRole('button',{name:'同意并开始',exact:true}).click();await page.getByRole('tab',{name:/我的/}).click();
 await expect(page.getByRole('button',{name:'删除全部用药数据',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'语言',exact:true}).click();await page.getByRole('button',{name:'English',exact:true}).click();await page.getByRole('button',{name:'Back to profile',exact:true}).click();await expect(page.getByRole('button',{name:'Language',exact:true})).toBeVisible();
 await page.reload();await expect(page.getByText('English',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'中文',exact:true}).click();await page.getByRole('button',{name:'返回我的',exact:true}).click();
 await page.getByRole('button',{name:'用药提醒',exact:true}).click();await expect(page.getByText('浏览器预览不发送系统提醒。请在 Android App 中开启。',{exact:true})).toBeVisible();await page.getByRole('button',{name:'返回我的',exact:true}).click();
 await page.getByRole('button',{name:'数据管理',exact:true}).click();await expect(page.getByRole('button',{name:'删除全部用药数据',exact:true})).toBeVisible();await page.getByRole('button',{name:'返回我的',exact:true}).click();await page.screenshot({path:'artifacts/profile-guest.png',fullPage:true});
});
