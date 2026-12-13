import {useState} from 'react';
import {Text} from 'react-native';
import {router} from 'expo-router';
import {Button,Field,Message,Panel,s} from './ui';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {changeEmail,deleteAccount,sendAccountEmail,validEmail} from '@/services/account';
import {confirmDialog} from '@/services/dialog';
import {stopReminders} from '@/services/notifications';
import {SettingsRow} from './settings-row';

type Working={working:boolean;setWorking:(value:boolean)=>void};
export function EmailHelp({email,type,disabled,working,setWorking}:{email:string;type:'signup'|'recovery';disabled:boolean}&Working){
 const {t}=useApp();const [until,setUntil]=useState(0),[message,setMessage]=useState('');
 async function send(){
  if(disabled||working)return;
  if(!validEmail(email.trim())){setMessage('请先填写有效邮箱');return;}
  if(Date.now()<until){setMessage('请等待60秒后再次发送邮件');return;}
  setWorking(true);setMessage('');
  try{await sendAccountEmail(email.trim(),type);setUntil(Date.now()+60000);setMessage(type==='signup'?'如果该邮箱需要验证，验证邮件将发送到邮箱。请检查垃圾邮件，并在发起操作的设备中打开。':'如果该邮箱已注册，密码重置邮件将发送到邮箱。请检查垃圾邮件，并在发起操作的设备中打开。');}
  catch{setMessage('邮件发送失败，请稍后重试；若持续失败，请检查邮件服务配置');}
  finally{setWorking(false);}
 }
 return <><Button secondary label={t(type==='signup'?'重新发送验证邮件':'找回密码')} disabled={disabled||working} onPress={()=>{void send();}}/>{message?<Message text={message}/>:null}</>;
}

export function AccountActions({working,setWorking}:Working){
 const {t,busy}=useApp(),{session,signOut}=useMode();
 const [section,setSection]=useState<'email'|'delete'|null>(null);
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[deleted,setDeleted]=useState(false);
 if(!session)return null;
 async function change(){
  if(working||busy||deleted)return;
  const address=email.trim();if(!validEmail(address)||address.toLowerCase()===session?.user.email?.toLowerCase()){setMessage('请输入与当前邮箱不同的有效邮箱');return;}
  setWorking(true);setMessage('');try{await changeEmail(address);setEmail('');setMessage('修改邮箱申请已提交，请分别打开旧邮箱和新邮箱中的确认邮件。完成确认前仍使用原邮箱登录。');}catch{setMessage('修改邮箱失败，请检查网络、邮箱或稍后重试');}finally{setWorking(false);}
 }
 async function finishDeletion(){await stopReminders(true);await signOut();router.replace('/account');}
 async function remove(){
  if(working||busy)return;
  if(!deleted){
   if(!password){setMessage('注销账号前请输入当前密码');return;}
   if(!await confirmDialog(t('永久注销账号？'),t('将永久删除账号及其云端用药计划和记录，无法撤销。本机访客数据保留。'),{confirm:t('永久注销'),cancel:t('取消')}))return;
  }
  setWorking(true);setMessage('');let removed=deleted;
  try{if(!removed){await deleteAccount(password);removed=true;setDeleted(true);setPassword('');}await finishDeletion();}
  catch(error){setMessage(removed?'账号已注销，但本机退出或提醒清理失败，请点击重试完成退出':error instanceof Error?error.message:'注销结果未确认，请检查网络后重新登录确认账号状态');}
  finally{setWorking(false);}
 }
 return <>{section===null?<Panel><SettingsRow label={t('修改邮箱')} detail={t('新旧邮箱确认')} disabled={working||busy} onPress={()=>{setMessage('');setSection('email');}}/><SettingsRow label={t('注销账号')} disabled={working||busy} danger last onPress={()=>{setMessage('');setSection('delete');}}/></Panel>:<Button secondary label={t('返回账号设置')} disabled={working||deleted} onPress={()=>{setPassword('');setMessage('');setSection(null);}}/>}{section==='email'?<Panel><Text style={s.title}>{t('修改邮箱')}</Text><Text style={s.body}>{t('新旧邮箱均需确认，请确保两个邮箱都能接收邮件。')}</Text><Field label={t('新邮箱')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} editable={!working&&!deleted}/><Button secondary label={t('发送邮箱变更确认')} disabled={working||busy||deleted} onPress={()=>{void change();}}/></Panel>:null}
 {section==='delete'?<Panel><Text style={s.title}>{t('注销账号')}</Text><Text style={s.body}>{t('将永久删除账号及其云端用药计划和记录，无法撤销。本机访客数据保留。')}</Text><Field label={t('当前密码')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!working&&!deleted}/><Button danger label={t(deleted?'重试完成退出':'永久注销账号')} disabled={working||busy} onPress={()=>{void remove();}}/></Panel>:null}{message?<Message text={message}/>:null}</>;
}
