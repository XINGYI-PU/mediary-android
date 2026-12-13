import 'react-native-url-polyfill/auto';
import {createClient,processLock,type SupabaseClient} from '@supabase/supabase-js';
import {Platform} from 'react-native';
import * as Crypto from 'expo-crypto';
import {cloudConfig} from '@/domain/cloud-config';
import {makeCloudRepository,type CloudSnapshot,type CloudTransport} from '@/domain/cloud';
import {authStorage} from './auth-storage';

const config=cloudConfig(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,__DEV__);
export const cloudConfigurationError=config.error;
let client:SupabaseClient|null=null;
export function getCloudClient(){
 if(!config.url||!config.key)throw Error(cloudConfigurationError);
 if(!client)client=createClient(config.url,config.key,{
  db:{retry:false},
  auth:{storage:authStorage,storageKey:'mediary-auth-'+new URL(config.url).host.replace(/[^a-z0-9]/gi,'-'),persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce',...(Platform.OS==='web'?{}:{lock:processLock})},
  global:{fetch:async(input,init)=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);const abort=()=>controller.abort();init?.signal?.addEventListener('abort',abort);if(init?.signal?.aborted)controller.abort();try{return await fetch(input,{...init,signal:controller.signal});}finally{clearTimeout(timer);init?.signal?.removeEventListener('abort',abort);}}},
 });
 return client;
}
export function authCallbackUrl(){return Platform.OS==='web'?window.location.origin+'/auth/callback':'medidiary://auth/callback';}
let callback:{key:string;promise:Promise<string|null>}|null=null;
export function completeAuthCallback(code:string,flowId?:string){
 const key=code+':'+(flowId||'');
 if(callback?.key===key)return callback.promise;
 const promise=getCloudClient().auth.exchangeCodeForSession(code,flowId?{flowId}:undefined).then(({data,error})=>{if(error)throw error;return 'redirectType' in data&&data.redirectType==='recovery'?'recovery':null;});
 callback={key,promise};return promise;
}
export function userRepository(userId:string){
 const supabase=getCloudClient();
 async function assertAccount(){const {data,error}=await supabase.auth.getSession();if(error||data.session?.user.id!==userId)throw Object.assign(Error('登录已失效，请重新登录'),{rejected:true});}
 function snapshot(raw:{state:unknown;revision:number;receipts:string[]}|null):CloudSnapshot{return raw||{state:null,revision:0,receipts:[]};}
 const transport:CloudTransport={
  async read(){await assertAccount();const {data,error}=await supabase.from('mediary_states').select('state,revision,receipts').eq('user_id',userId).maybeSingle();await assertAccount();if(error)throw Error('云端数据读取失败，请检查网络与云端配置');return snapshot(data);},
  async commit(input){await assertAccount();const {data,error}=await supabase.rpc('mediary_commit',{p_user_id:userId,p_expected_revision:input.revision,p_request_id:input.requestId,p_state:input.state});await assertAccount();if(error)throw Error('云端保存结果未确认，请重试');return data;},
 };
 return makeCloudRepository(transport,{requestId:()=>Crypto.randomUUID(),makeId:()=>Crypto.randomUUID()});
}
