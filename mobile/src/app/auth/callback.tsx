import {useEffect,useState} from 'react';
import {Text} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Message,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';
import {completeAuthCallback} from '@/services/cloud';

export default function AuthCallback(){
 const {code,sb_flow_id,error:providerError}=useLocalSearchParams<{code?:string;sb_flow_id?:string;error?:string}>(),{t}=useApp();
 const [error,setError]=useState('');
 useEffect(()=>{
  let mounted=true;
  void Promise.resolve().then(()=>{if(providerError||typeof code!=='string'||!code)throw Error();return completeAuthCallback(code,typeof sb_flow_id==='string'?sb_flow_id:undefined);}).then(type=>{if(mounted)router.replace(type==='recovery'?'/auth/reset-password':'/account');}).catch(()=>{if(mounted)setError('链接无法完成验证：可能已过期、已使用或不是在发起操作的设备中打开。请返回账号页重新发送；邮箱变更请确认新旧两封邮件。');});
  return()=>{mounted=false;};
 },[code,sb_flow_id,providerError]);
 return <Screen publicPage title="邮箱验证"><Panel>{error?<Message text={error}/>:<Text style={s.body}>{t('正在验证邮箱')}</Text>}<Button secondary label={t('返回账号页面')} onPress={()=>router.replace('/account')}/></Panel></Screen>;
}
