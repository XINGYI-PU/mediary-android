import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type {State} from '@/domain/engine';
import {reminderJobs} from '@/domain/engine';
import {translator,type Language} from '@/i18n';
import {exactAlarmPermission} from './exact-alarm';

const CHANNEL_ID='mediary-medication';
const OWNER='mediary-medication-v1';
let fingerprint='';
let tail:Promise<unknown>=Promise.resolve();
export type ReminderStatus={kind:'off'|'active'|'empty'|'unsupported'|'permission'|'exactPermission'|'nativeUnavailable'|'error';count:number;coveredUntil?:string};
export function initializeNotifications(){
 Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
}
async function channel(){
 if(Platform.OS==='android')await Notifications.setNotificationChannelAsync(CHANNEL_ID,{name:'Mediary',importance:Notifications.AndroidImportance.HIGH,sound:'default'});
}
export async function requestReminderPermission(){
 await channel();
 const permission=await Notifications.requestPermissionsAsync();
 return permission.granted || permission.ios?.status===Notifications.IosAuthorizationStatus.PROVISIONAL;
}
async function cancelOwned(){
 const pending=await Notifications.getAllScheduledNotificationsAsync();
 for(const item of pending.filter(n=>n.content.data?.owner===OWNER))await Notifications.cancelScheduledNotificationAsync(item.identifier);
 fingerprint='';
}
export function reconcileReminders(state:State,language:Language):Promise<ReminderStatus>{
 const next=tail.then(async()=>{
  if(!state.remindersEnabled){await cancelOwned();return {kind:'off',count:0} as ReminderStatus;}
  await channel();
  const permission=await Notifications.getPermissionsAsync();
  if(!permission.granted && permission.ios?.status!==Notifications.IosAuthorizationStatus.PROVISIONAL){await cancelOwned();return {kind:'permission',count:0} as ReminderStatus;}
  const exact=await exactAlarmPermission();
  if(exact!==true){await cancelOwned();return {kind:exact===null?'nativeUnavailable':'exactPermission',count:0} as ReminderStatus;}
  const jobs=reminderJobs(state),signature=JSON.stringify([jobs,language]);
  if(fingerprint!==signature){
   await cancelOwned();
   const created:string[]=[];
   try {
    for(const job of jobs){
     const body=job.medicines.map(p=>p.name+' · '+p.dose).join('\n');
     created.push(await Notifications.scheduleNotificationAsync({content:{title:'Mediary · '+job.time,body,sound:'default',data:{owner:OWNER,date:job.date,time:job.time}},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(job.dueAt),channelId:CHANNEL_ID}}));
    }
    fingerprint=signature;
   } catch(error){for(const id of created)await Notifications.cancelScheduledNotificationAsync(id).catch(()=>{});throw error;}
  }
  // Permission may change while a batch is being scheduled.
  if(await exactAlarmPermission()!==true){await cancelOwned();return {kind:'exactPermission',count:0} as ReminderStatus;}
  const last=jobs.at(-1);
  return {kind:jobs.length?'active':'empty',count:jobs.length,coveredUntil:last?last.date+' '+last.time:undefined} as ReminderStatus;
 });
 tail=next.catch(()=>{});
 return next;
}
export async function stopReminders(dismissPresented=false){
 const next=tail.then(cancelOwned);tail=next.catch(()=>{});await next;
 if(dismissPresented){
  const shown=await Notifications.getPresentedNotificationsAsync();
  for(const item of shown.filter(n=>n.request.content.data?.owner===OWNER || n.request.content.data?.purpose==='test'))await Notifications.dismissNotificationAsync(item.request.identifier);
 }
}
export async function sendTestNotification(language:Language='zh'){
 const t=translator(language);
 if(!await requestReminderPermission())throw Error(t('系统未允许通知，请检查通知与闹钟权限。'));
 return Notifications.scheduleNotificationAsync({content:{title:'Mediary',body:t('本机通知测试成功。这是一条测试消息。'),sound:'default',data:{purpose:'test'}},trigger:Platform.OS==='android'?{channelId:CHANNEL_ID}:null});
}
