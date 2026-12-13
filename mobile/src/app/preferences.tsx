import Constants from 'expo-constants';
import {useState} from 'react';
import {Linking,Platform,Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Panel,Message,s} from '@/components/ui';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import type {LanguagePreference} from '@/domain/engine';
import {confirmDialog} from '@/services/dialog';
import {sendTestNotification} from '@/services/notifications';
import {openExactAlarmSettings} from '@/services/exact-alarm';
export default function PreferencesScreen(){
 const {section}=useLocalSearchParams<{section?:string}>();
 const page=section==='language'?'语言':section==='reminders'?'用药提醒':section==='data'?'数据管理':'关于 Mediary';
 const {state,language,t,busy,reminder,run,enableReminders,clear}=useApp();
 const {mode}=useMode();
 const [message,setMessage]=useState(''),[testing,setTesting]=useState(false);
 const choices:[LanguagePreference,string][]=[['system',t('跟随系统')],['zh','中文'],['en','English'],['ko','한국어']];
 const status=reminder.kind==='active'?'已安排至':reminder.kind==='empty'?'暂无未来七天内安排':reminder.kind==='permission'?'系统未允许通知，请在系统设置中允许通知。':reminder.kind==='exactPermission'?'尚未允许精确提醒，定时提醒已暂停。请开启“闹钟和提醒”权限后返回 App。':reminder.kind==='nativeUnavailable'?'当前安装包不支持精确提醒权限检查，请更新安装包。':reminder.kind==='error'?'提醒更新失败，请重试':reminder.kind==='unsupported'?'浏览器预览不发送系统提醒。请在 Android App 中开启。':'提醒已停止';
 async function openAlarmSettings(){setMessage('');try{await openExactAlarmSettings();}catch(e){setMessage(e instanceof Error?e.message:'无法打开提醒权限设置，请在系统设置中手动开启。');}}
 async function test(){setTesting(true);setMessage('');try{await sendTestNotification(language);setMessage('测试通知已提交，请检查通知栏。');}catch{setMessage('通知测试失败，请重试');}finally{setTesting(false);}}
 async function deleteData(){if(await confirmDialog(t('删除全部用药数据？'),t(mode==='user'?'将删除当前账号的云端计划和记录并停止本机提醒。访客数据保留。无法撤销。':'将删除本机计划和记录并停止后续提醒。无法撤销。'),{confirm:t('删除'),cancel:t('取消')},true))await clear();}
 return <Screen title={page}>
 <Button secondary label={t('返回我的')} onPress={()=>router.replace('/settings')}/>
 {section==='language'?<Panel><Text style={s.title}>{t('语言')}</Text>{choices.map(([value,label])=><Button key={value} secondary label={(state.languagePreference===value?'✓ ':'')+label} disabled={busy} onPress={()=>{void run('language',{value});}}/>)}</Panel>:null}
 {section==='reminders'?<Panel><Text style={s.title}>{t('用药提醒')}</Text>
 {Platform.OS==='web'?<Text style={s.body}>{t('浏览器预览不发送系统提醒。请在 Android App 中开启。')}</Text>:<>
 <Text style={s.body}>{t(status)} {reminder.coveredUntil||''}</Text><Text style={s.body}>{t('每天打开 App 自动续排，最多预排64个时段。')}</Text>
 <Button disabled={busy} label={t(state.remindersEnabled?'停止提醒':'开启提醒')} onPress={()=>{if(state.remindersEnabled)void run('reminders',{enabled:false});else void enableReminders();}}/>
 <Button secondary disabled={busy} label={t('重新安排提醒')} onPress={()=>{void enableReminders();}}/>
 {Platform.OS==='android'&&Number(Platform.Version)>=31?<Button secondary disabled={busy||reminder.kind==='nativeUnavailable'} label={t('设置精确提醒权限')} onPress={()=>{void openAlarmSettings();}}/>:null}
 <Button secondary label={t('打开系统设置')} onPress={()=>{void Linking.openSettings();}}/>
 <Button secondary disabled={testing||busy} label={t('发送测试通知')} onPress={()=>{void test();}}/>
 <Text style={s.body}>{t('测试通知仅验证即时显示，不能验证定时送达。')}</Text>
 </>}
 {message?<Message text={message}/>:null}</Panel>:null}
 {section==='data'?<Panel><Text style={s.title}>{t(mode==='user'?'云端保存':'仅保存在本机')}</Text><Text style={s.body}>{t(mode==='user'?'用户模式的数据保存在账号云端，需要联网才能读取和保存。':'本机数据未上传到云端。清理应用或浏览器数据可能丢失记录。')}</Text><Text style={s.body}>{t('访客数据与账号云端数据独立保存，切换模式不会自动上传或合并。')}</Text><Button danger disabled={busy} label={t('删除全部用药数据')} onPress={()=>{void deleteData();}}/></Panel>:null}
 {section!=='language'&&section!=='reminders'&&section!=='data'?<>
 <Panel><Text style={s.title}>{t('账户与云端')}</Text><Text style={s.body}>{t('访客数据与账号云端数据独立保存，切换模式不会自动上传或合并。')}</Text><Text style={s.body}>{t('处方识别服务、家人共享服务和旧微信数据迁移尚未接入。')}</Text></Panel>
 <View><Text style={s.body}>Mediary {Constants.expoConfig?.version||'0.2.0'}</Text></View>
 </>:null}
 </Screen>;
}
