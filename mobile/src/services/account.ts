import {authCallbackUrl,getCloudClient} from './cloud';

export function validEmail(value:string){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=254;}
export async function sendAccountEmail(email:string,type:'signup'|'recovery'){
 const auth=getCloudClient().auth;
 const {error}=type==='signup'?await auth.resend({type:'signup',email,options:{emailRedirectTo:authCallbackUrl()}}):await auth.resetPasswordForEmail(email,{redirectTo:authCallbackUrl()});
 if(error)throw error;
}
export async function changeEmail(email:string){
 const {error}=await getCloudClient().auth.updateUser({email},{emailRedirectTo:authCallbackUrl()});
 if(error)throw error;
}
export async function resetPassword(password:string){
 const {error}=await getCloudClient().auth.updateUser({password});
 if(error)throw error;
}
export async function deleteAccount(password:string){
 const {data,error}=await getCloudClient().auth.getSession();
 if(error||!data.session)throw Error('登录已失效，请重新登录');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch(process.env.EXPO_PUBLIC_SUPABASE_URL!.replace(/\/$/,'')+'/account/delete',{
   method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({password}),signal:controller.signal,
  });
  if(response.status===404)throw Error('注销服务尚未就绪，请稍后重试');
  if(response.status===401||response.status===403)throw Error('身份验证失败，请检查当前密码或重新登录');
  if(response.status===429)throw Error('操作过于频繁，请稍后重试');
  if(!response.ok||(await response.json()).deleted!==true)throw Error('注销结果未确认，请检查网络后重新登录确认账号状态');
 }catch(error){if(error instanceof Error&&error.name==='AbortError')throw Error('注销结果未确认，请检查网络后重新登录确认账号状态');throw error;}
 finally{clearTimeout(timer);}
}
