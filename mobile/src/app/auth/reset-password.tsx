import {useState} from 'react';
import {Text} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Field,Message,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {resetPassword} from '@/services/account';

export default function ResetPassword(){
 const {t}=useApp(),{session}=useMode();
 const [password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[working,setWorking]=useState(false),[message,setMessage]=useState(''),[done,setDone]=useState(false);
 async function save(){
  if(working||!session||done)return;
  if(password.length<12){setMessage('新密码至少需要12个字符');return;}
  if(password!==confirmation){setMessage('两次输入的密码不一致');return;}
  setWorking(true);setMessage('');try{await resetPassword(password);setPassword('');setConfirmation('');setDone(true);setMessage('密码修改成功，下次登录请使用新密码。');}catch{setMessage('密码修改失败，请重新申请重置邮件或稍后重试');}finally{setWorking(false);}
 }
 return <Screen publicPage title="设置新密码"><Panel>{session?<><Text style={s.body}>{session.user.email}</Text><Field label={t('新密码')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!working&&!done}/><Field label={t('再次输入新密码')} value={confirmation} onChangeText={setConfirmation} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!working&&!done}/><Button label={t('保存新密码')} disabled={working||done} onPress={()=>{void save();}}/></>:<Message text="请先打开密码重置邮件中的链接"/>}{message?<Message text={message}/>:null}<Button secondary label={t('返回账号页面')} disabled={working} onPress={()=>router.replace('/account')}/></Panel></Screen>;
}
