import {test,expect,type Page} from '@playwright/test';
const accountA='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',accountB='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
type Snapshot={state:any;revision:number;receipts:string[]};
async function mockBackend(page:Page){
 const data=new Map<string,Snapshot>();let loseAcknowledgement=false,offline=false;
 await page.route('http://127.0.0.1:56889/**',async route=>{
  if(offline){await route.abort('failed');return;}
  const request=route.request(),url=new URL(request.url());
  if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});return;}
  const json=async(value:unknown,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(value)});
  if(url.pathname==='/auth/v1/token'){
   const input=request.postDataJSON(),id=input.email==='a@example.test'?accountA:accountB,expiry=Math.floor(Date.now()/1000)+3600;
   const encode=(value:unknown)=>btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
   const jwt=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,exp:expiry,role:'authenticated'})+'.test-signature';
   await json({access_token:jwt,refresh_token:'test-refresh-'+id,token_type:'bearer',expires_in:3600,expires_at:expiry,user:{id,email:input.email,aud:'authenticated',role:'authenticated',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()}});return;
  }
  if(url.pathname==='/auth/v1/logout'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}});return;}
  const jwt=request.headers().authorization?.split(' ')[1]||'';
  const owner=JSON.parse(atob(jwt.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).sub;
  if(url.pathname==='/rest/v1/mediary_states'){
   expect(url.searchParams.get('user_id')).toBe('eq.'+owner);const current=data.get(owner);await json(current?[current]:[]);return;
  }
  if(url.pathname==='/rest/v1/rpc/mediary_commit'){
   const input=request.postDataJSON();expect(input.p_user_id).toBe(owner);
   const current=data.get(owner)||{state:null,revision:0,receipts:[]};
   if(current.receipts.includes(input.p_request_id)){await json(current);return;}
   if(input.p_expected_revision!==current.revision){await json({...current,conflict:true});return;}
   const updated={state:input.p_state,revision:current.revision+1,receipts:[...current.receipts,input.p_request_id]};data.set(owner,updated);
   if(loseAcknowledgement){loseAcknowledgement=false;await route.abort('failed');return;}
   await json(updated);return;
  }
  throw Error('Unexpected mocked request: '+url.pathname);
 });
 return {data,set lost(value:boolean){loseAcknowledgement=value;},set offline(value:boolean){offline=value;}};
}
async function addPlan(page:Page,name:string){await page.getByRole('button',{name:'添加计划',exact:true}).click();await page.getByLabel('提醒时间',{exact:true}).fill('09:00');await page.getByRole('textbox',{name:'药品名称 1',exact:true}).fill(name);await page.getByRole('textbox',{name:'剂量 1',exact:true}).fill('1片');}
async function login(page:Page,email:string){await page.getByRole('button',{name:'登录用户模式',exact:true}).click();await page.getByRole('textbox',{name:'邮箱',exact:true}).fill(email);await page.getByLabel('密码',{exact:true}).fill('TestPassword123');await page.getByRole('button',{name:'登录',exact:true}).click();await expect(page.getByText('Mediary · 用户模式 · 云端数据',{exact:true}).filter({visible:true})).toBeVisible();}
async function logout(page:Page){await page.getByRole('tab',{name:/我的/}).click();await page.getByRole('button',{name:'账号与安全',exact:true}).click();await page.getByRole('button',{name:'退出并切换访客模式',exact:true}).click();await expect(page.getByText('Mediary · 访客模式 · 本地数据',{exact:true}).filter({visible:true})).toBeVisible();}
test('real Auth SDK with mocked transport: guest/A/B separation, restore, lost save, cloud deletion and guest recovery',async({page})=>{
 const backend=await mockBackend(page),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>{void dialog.accept();});
 await page.goto('/',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'同意并开始',exact:true}).click();await addPlan(page,'访客药');await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 const guest=await page.evaluate(()=>localStorage.getItem('mediary-data-v1'));
 await page.getByRole('tab',{name:/我的/}).click();await page.getByRole('button',{name:'账号与安全',exact:true}).click();await page.getByRole('textbox',{name:'邮箱',exact:true}).fill('a@example.test');await page.getByLabel('密码',{exact:true}).fill('TestPassword123');await page.getByRole('button',{name:'登录',exact:true}).click();
 await page.getByRole('button',{name:'同意并开始',exact:true}).click();await addPlan(page,'账号A药');backend.lost=true;await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect(page.getByRole('button',{name:'重试保存',exact:true})).toBeVisible();await expect(page.getByRole('textbox',{name:'药品名称 1',exact:true})).not.toBeEditable();await page.getByRole('button',{name:'重试保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);
 expect(backend.data.get(accountA)?.state.plans).toHaveLength(1);expect(await page.evaluate(()=>localStorage.getItem('mediary-data-v1'))).toBe(guest);
 await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByText('账号A药',{exact:true}).filter({visible:true})).toBeVisible();await expect(page.getByText('访客药',{exact:true}).filter({visible:true})).toHaveCount(0);
 await logout(page);await page.getByRole('tab',{name:/计划/}).click();await expect(page.getByTestId('screen-计划').getByText('访客药',{exact:true})).toBeVisible();await expect(page.getByText('账号A药',{exact:true}).filter({visible:true})).toHaveCount(0);
 await page.getByRole('tab',{name:/我的/}).click();await page.getByRole('button',{name:'账号与安全',exact:true}).click();await page.getByRole('textbox',{name:'邮箱',exact:true}).fill('b@example.test');await page.getByLabel('密码',{exact:true}).fill('TestPassword123');await page.getByRole('button',{name:'登录',exact:true}).click();await page.getByRole('button',{name:'同意并开始',exact:true}).click();await page.getByRole('tab',{name:/计划/}).click();await expect(page.getByText('还没有用药计划',{exact:true}).filter({visible:true})).toBeVisible();expect(backend.data.get(accountB)?.state.plans).toHaveLength(0);
 await page.getByRole('tab',{name:/我的/}).click();await page.getByRole('button',{name:'数据管理',exact:true}).click();await page.getByRole('button',{name:'删除全部用药数据',exact:true}).click();await page.goto('/settings');await page.getByRole('button',{name:'账号与安全',exact:true}).click();await page.getByRole('button',{name:'退出并切换访客模式',exact:true}).click();await page.getByRole('tab',{name:/计划/}).click();await expect(page.getByTestId('screen-计划').getByText('访客药',{exact:true})).toBeVisible();expect(backend.data.get(accountA)?.state.plans).toHaveLength(1);expect(await page.evaluate(()=>localStorage.getItem('mediary-data-v1'))).toBe(guest);expect(errors).toEqual([]);
});
test('offline cloud saves stay unconfirmed and leave guest storage untouched',async({page})=>{
 const backend=await mockBackend(page);await page.goto('/',{waitUntil:'domcontentloaded'});await login(page,'a@example.test');await page.getByRole('button',{name:'同意并开始',exact:true}).click();await addPlan(page,'断网测试药');backend.offline=true;await page.getByRole('button',{name:'保存',exact:true}).click();await expect(page.getByRole('button',{name:'重试保存',exact:true})).toBeVisible();expect(backend.data.get(accountA)?.state.plans).toHaveLength(0);expect(await page.evaluate(()=>localStorage.getItem('mediary-data-v1'))).toBeNull();backend.offline=false;await page.getByRole('button',{name:'重试保存',exact:true}).click();await expect(page).toHaveURL(/\/plans$/);expect(backend.data.get(accountA)?.state.plans).toHaveLength(1);
});
test('global error retry resumes the original cloud setting and unlocks subsequent actions',async({page})=>{
 const backend=await mockBackend(page);await page.goto('/',{waitUntil:'domcontentloaded'});await login(page,'a@example.test');await page.getByRole('button',{name:'同意并开始',exact:true}).click();await page.getByRole('tab',{name:/我的/}).click();
 await page.getByRole('button',{name:'语言',exact:true}).click();backend.offline=true;await page.getByRole('button',{name:'English',exact:true}).click();await expect(page.getByRole('button',{name:'重试',exact:true})).toBeVisible();expect(backend.data.get(accountA)?.state.languagePreference).toBe('system');
 backend.offline=false;await page.getByRole('button',{name:'重试',exact:true}).click();await expect(page.getByText('Language',{exact:true}).filter({visible:true}).first()).toBeVisible();expect(backend.data.get(accountA)?.state.languagePreference).toBe('en');
 await page.getByRole('button',{name:'한국어',exact:true}).click();await expect(page.getByText('언어',{exact:true}).filter({visible:true}).first()).toBeVisible();expect(backend.data.get(accountA)?.state.languagePreference).toBe('ko');expect(await page.evaluate(()=>localStorage.getItem('mediary-data-v1'))).toBeNull();
});
