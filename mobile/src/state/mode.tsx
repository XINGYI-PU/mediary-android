import {createContext,useContext,useEffect,useState,type PropsWithChildren} from 'react';
import {AppState,Platform} from 'react-native';
import type {Session} from '@supabase/supabase-js';
import {cloudConfigurationError,getCloudClient} from '@/services/cloud';
import {stopReminders} from '@/services/notifications';

type ModeContext={mode:'guest'|'user';session:Session|null;restoring:boolean;authError:string;configurationError:string;signOut:()=>Promise<void>;retrySession:()=>Promise<void>};
const Context=createContext<ModeContext|null>(null);
export function ModeProvider({children}:PropsWithChildren){
 const [session,setSession]=useState<Session|null>(null),[restoring,setRestoring]=useState(!cloudConfigurationError),[authError,setAuthError]=useState('');
 async function retrySession(){
  setRestoring(true);setAuthError('');
  try{await stopReminders(true);const {data,error}=await getCloudClient().auth.getSession();if(error)throw error;setSession(data.session);}
  catch{setAuthError('登录恢复失败，请重试或切换访客模式');}
  finally{setRestoring(false);}
 }
 useEffect(()=>{
  if(cloudConfigurationError)return;
  const supabase=getCloudClient();let mounted=true;
  // Also clean prior-account notifications when session restoration itself fails.
  void stopReminders(true).catch(()=>{if(mounted)setAuthError('提醒清理失败，请重试');});
  void supabase.auth.getSession().then(({data,error})=>{if(!mounted)return;if(error)setAuthError('登录恢复失败，请重试或切换访客模式');else setSession(data.session);}).catch(()=>{if(mounted)setAuthError('登录恢复失败，请重试或切换访客模式');}).finally(()=>{if(mounted)setRestoring(false);});
  const {data}=supabase.auth.onAuthStateChange((_event,next)=>{if(mounted){setSession(next);setAuthError('');setRestoring(false);}});
  const appState=AppState.addEventListener('change',status=>{if(Platform.OS==='web')return;if(status==='active')void supabase.auth.startAutoRefresh();else void supabase.auth.stopAutoRefresh();});
  if(Platform.OS!=='web')void supabase.auth.startAutoRefresh();
  return()=>{mounted=false;data.subscription.unsubscribe();appState.remove();if(Platform.OS!=='web')void supabase.auth.stopAutoRefresh();};
 },[]);
 async function signOut(){
  if(!cloudConfigurationError){const {error}=await getCloudClient().auth.signOut({scope:'local'});if(error)throw Error('退出失败，请重试');}
  setSession(null);setAuthError('');setRestoring(false);
 }
 return <Context.Provider value={{mode:session?'user':'guest',session,restoring,authError,configurationError:cloudConfigurationError,signOut,retrySession}}>{children}</Context.Provider>;
}
export function useMode(){const value=useContext(Context);if(!value)throw Error('ModeProvider missing');return value;}
