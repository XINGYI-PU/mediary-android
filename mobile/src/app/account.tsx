import {useState} from 'react';
import {Text} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Field,Message,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {authCallbackUrl,getCloudClient} from '@/services/cloud';
import {confirmDialog} from '@/services/dialog';
import {stopReminders} from '@/services/notifications';
import {AccountSwitcher} from '@/components/account-switcher';
import {AccountActions,EmailHelp} from '@/components/account-actions';

export default function AccountScreen(){
 const {t,busy,refresh}=useApp(),{session,configurationError,signOut}=useMode();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[register,setRegister]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState('');
 async function submit(){
  if(working||busy||configurationError)return;
  const address=email.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||!password){setMessage('请输入有效邮箱和密码');return;}
  if(register&&password.length<12){setMessage('注册密码至少需要12个字符');return;}
  setWorking(true);setMessage('');
  try{
   const client=getCloudClient();
   const result=register?await client.auth.signUp({email:address,password,options:{emailRedirectTo:authCallbackUrl()}}):await client.auth.signInWithPassword({email:address,password});
   if(result.error){setMessage(register?'注册失败，请检查网络、邮箱和密码后重试':'登录失败，请检查邮箱、密码、邮箱验证状态和网络');return;}
   setPassword('');
   if(result.data.session)router.replace('/');else setMessage('请打开验证邮件完成邮箱验证，再登录用户模式。');
  }catch{setMessage('账号服务连接失败，请检查网络后重试');}
  finally{setWorking(false);}
 }
 async function leave(){
  if(working||busy)return;
  if(!await confirmDialog(t('切换访客模式？'),t('退出登录会清除当前账号的界面数据并停止本机提醒，云端记录保留。'),{confirm:t('退出并切换'),cancel:t('取消')}))return;
  setWorking(true);setMessage('');
  try{await stopReminders(true);await signOut();router.replace('/');}catch{setMessage('退出失败，请重试');}finally{setWorking(false);}
 }
 return <Screen publicPage title={session?"账号与安全":register?"注册账号":"登录账号"}>
 {session?<Panel><Text style={s.title}>{t('当前账号')}</Text>
 <Text style={s.body}>{session.user.email}</Text><Text style={s.body}>{t('用户模式的数据保存在账号云端，需要联网才能读取和保存。')}</Text><Button secondary label={t('刷新云端数据')} disabled={working||busy} onPress={()=>{void refresh();}}/><AccountSwitcher disabled={working}/>
 </Panel>:null}
 {!session?<Panel><Text style={s.title}>{t(register?'注册用户账号':'登录用户模式')}</Text><Text style={s.body}>{t('登录后使用账号的云端计划和记录，可在其他设备登录同一账号读取。')}</Text>
 {configurationError?<Message text={configurationError}/>:null}
 <Field label={t('邮箱')} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={254} editable={!working&&!configurationError}/>
 <Field label={t('密码')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!working&&!configurationError}/>
 {register?<Text style={s.body}>{t('注册密码至少需要12个字符')}</Text>:null}
 <Text style={s.body}>{t('用户模式：邮箱用于登录，用药计划和记录保存在账号云端；保存需要联网。')}</Text>
 <Button label={t(working?'正在处理':register?'注册并发送验证邮件':'登录')} disabled={working||busy||!!configurationError} onPress={()=>{void submit();}}/>
 <Button secondary label={t(register?'已有账号，去登录':'没有账号，去注册')} disabled={working||!!configurationError} onPress={()=>{setRegister(!register);setMessage('');setPassword('');}}/>
 <EmailHelp key={register?'signup':'recovery'} type={register?'signup':'recovery'} email={email} disabled={working||busy||!!configurationError} working={working} setWorking={setWorking}/>
 </Panel>:null}
 {session?<AccountActions working={working} setWorking={setWorking}/>:null}
 {session?<Button secondary label={t('退出并切换访客模式')} disabled={working||busy} onPress={()=>{void leave();}}/>:<Button secondary label={t('继续使用访客模式')} disabled={working||busy} onPress={()=>router.replace('/settings')}/>}
 {message?<Message text={message}/>:null}
 <Panel><Text style={s.body}>{t('访客数据与账号云端数据独立保存，切换模式不会自动上传或合并。')}</Text><Button secondary label={t('隐私与数据说明')} onPress={()=>router.push('/privacy')}/></Panel>
 <Button secondary label={t('返回')} disabled={working||busy} onPress={()=>{if(router.canGoBack())router.back();else router.replace('/');}}/>
 </Screen>;
}
