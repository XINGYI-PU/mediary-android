import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type PropsWithChildren} from 'react';
import {AppState,Platform} from 'react-native';
import {getLocales} from 'expo-localization';
import {createState,viewModel,type Action,type State} from '@/domain/engine';
import {normalizeLanguage,translator,type Language} from '@/i18n';
import {repository} from '@/services/repository';
import {userRepository} from '@/services/cloud';
import {useMode} from '@/state/mode';
import {initializeNotifications,reconcileReminders,requestReminderPermission,stopReminders,type ReminderStatus} from '@/services/notifications';

type Result={ok:boolean;rejected:boolean;message?:string};
type ContextValue={state:State;loading:boolean;busy:boolean;error:string;language:Language;t:(text:string)=>string;view:ReturnType<typeof viewModel>;reminder:ReminderStatus;refresh:()=>Promise<void>;retry:()=>Promise<void>;run:(action:Action,input?:unknown)=>Promise<Result>;enableReminders:()=>Promise<void>;clear:()=>Promise<void>};
const Context=createContext<ContextValue|null>(null);
initializeNotifications();
export function AppProvider({children}:PropsWithChildren){
 const {session}=useMode();
 const userId=session?.user.id;
 const cloudRepository=useMemo(()=>userId?userRepository(userId):null,[userId]);
 const dataRepository=cloudRepository||repository;
 const [state,setState]=useState(createState),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[deviceLanguage,setDeviceLanguage]=useState<Language>('zh'),[clock,setClock]=useState(Date.now);
 const [reminder,setReminder]=useState<ReminderStatus>({kind:'off',count:0});
 const [permissionRevision,setPermissionRevision]=useState(0);
 useEffect(()=>{
  const subscription=AppState.addEventListener('change',status=>{if(status==='active')setPermissionRevision(value=>value+1);});
  return()=>subscription.remove();
 },[]);
 const busyRef=useRef(false),mountedRef=useRef(true);
 const language=state.languagePreference==='system'?deviceLanguage:state.languagePreference;
 const t=useMemo(()=>translator(language),[language]);
 const refresh=useCallback(async()=>{
  try {const saved=await dataRepository.load();if(!mountedRef.current)return;setDeviceLanguage(normalizeLanguage(getLocales()[0]?.languageCode || 'zh'));setState(saved);setError('');setClock(Date.now());}
  catch{if(mountedRef.current)setError(userId?'云端数据读取失败，请检查网络与云端配置':'本机数据读取失败，请重试');}
  finally{if(mountedRef.current)setLoading(false);}
 },[dataRepository,userId]);
 async function retry(){
  if(busyRef.current)return;
  if(!cloudRepository){await refresh();return;}
  busyRef.current=true;setBusy(true);
  try{const saved=await cloudRepository.retryPending();if(mountedRef.current){setDeviceLanguage(normalizeLanguage(getLocales()[0]?.languageCode||'zh'));setState(saved);setError('');setClock(Date.now());}}
  catch(e){if(mountedRef.current)setError((e as {rejected?:boolean}).rejected&&e instanceof Error?e.message:'云端保存结果未确认，请重试');}
  finally{busyRef.current=false;if(mountedRef.current)setBusy(false);}
 }
 useEffect(()=>{mountedRef.current=true;void stopReminders(true).then(()=>dataRepository.load()).then(saved=>{if(!mountedRef.current)return;setDeviceLanguage(normalizeLanguage(getLocales()[0]?.languageCode||'zh'));setState(saved);setError('');setClock(Date.now());}).catch(()=>{if(mountedRef.current)setError(userId?'云端数据读取失败，请检查网络与云端配置':'本机数据读取失败，请重试');}).finally(()=>{if(mountedRef.current)setLoading(false);});const timer=setInterval(()=>{if(!busyRef.current)void refresh();},60000);const sub=AppState.addEventListener('change',status=>{if(status==='active'&&!busyRef.current)void refresh();});
  const storage=()=>{if(!busyRef.current)void refresh();};if(Platform.OS==='web')window.addEventListener('storage',storage);
  return()=>{mountedRef.current=false;clearInterval(timer);sub.remove();if(Platform.OS==='web')window.removeEventListener('storage',storage);};
 },[refresh,dataRepository,userId]);
 useEffect(()=>{if(loading||error)return;let mounted=true;void reconcileReminders(state,language).then(value=>{if(mounted)setReminder(value);}).catch(()=>{if(mounted)setReminder({kind:'error',count:0});});return()=>{mounted=false;};},[state,language,loading,error,permissionRevision]);
 async function run(action:Action,input?:unknown):Promise<Result>{
  if(busyRef.current)return {ok:false,rejected:true};
  busyRef.current=true;setBusy(true);setError('');
  try {const saved=await dataRepository.mutate(action,input);if(!mountedRef.current)return {ok:false,rejected:true};setState(saved);setClock(Date.now());return {ok:true,rejected:false};}
  catch(e){const rejected=(e as {rejected?:boolean}).rejected===true;const message=rejected && e instanceof Error?e.message:userId?'云端保存结果未确认，请重试':'保存结果未确认，请重试';if(mountedRef.current)setError(message);return {ok:false,rejected,message};}
  finally{busyRef.current=false;if(mountedRef.current)setBusy(false);}
 }
 async function enableReminders(){
  if(Platform.OS==='web'){setReminder({kind:'unsupported',count:0});return;}
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');
  try{if(!await requestReminderPermission()){setReminder({kind:'permission',count:0});return;}const saved=await dataRepository.mutate('reminders',{enabled:true});if(mountedRef.current){setState(saved);setClock(Date.now());}}
  catch{setReminder({kind:'error',count:0});setError('提醒更新失败，请重试');}
  finally{busyRef.current=false;setBusy(false);}
 }
 async function clear(){
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');
  try{await stopReminders(true);const saved=await dataRepository.mutate('clear');if(mountedRef.current){setState(saved);setClock(Date.now());setReminder({kind:'off',count:0});}}
  catch{setReminder({kind:'error',count:0});setError('保存结果未确认，请重试');}
  finally{busyRef.current=false;setBusy(false);}
 }
 return <Context.Provider value={{state,loading,busy,error,language,t,view:viewModel(state,clock),reminder,refresh,retry,run,enableReminders,clear}}>{children}</Context.Provider>;
}
export function useApp(){const value=useContext(Context);if(!value)throw Error('AppProvider missing');return value;}
