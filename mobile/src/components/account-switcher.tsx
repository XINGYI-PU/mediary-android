import {useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {Button,Message,s} from './ui';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {brand} from '@/constants/brand';
import {stopReminders} from '@/services/notifications';
import {confirmDialog} from '@/services/dialog';

export function AccountSwitcher({disabled=false}:{disabled?:boolean}){
 const {t,busy}=useApp(),{session,signOut}=useMode(),insets=useSafeAreaInsets();
 const [open,setOpen]=useState(false),[working,setWorking]=useState(false),[error,setError]=useState('');
 async function choose(destination:'guest'|'login'){
  if(working||busy)return;
  if(session&&!await confirmDialog(t(destination==='guest'?'切换访客模式？':'登录其他账号？'),t('退出登录会清除当前账号的界面数据并停止本机提醒，云端记录保留。'),{confirm:t('继续'),cancel:t('取消')}))return;
  setWorking(true);setError('');
  try{if(session){await stopReminders(true);await signOut();}setOpen(false);router.replace(destination==='guest'?'/settings':'/account');}
  catch{setError('退出失败，请重试');}finally{setWorking(false);}
 }
 return <><Pressable accessibilityRole="button" accessibilityLabel={t('切换账号')} accessibilityState={{disabled:disabled||busy}} disabled={disabled||busy} onPress={()=>{setError('');setOpen(true);}} style={styles.trigger}><Text style={styles.triggerText}>{t('切换账号')}</Text></Pressable>
 <Modal visible={open} transparent animationType="slide" onRequestClose={()=>{if(!working)setOpen(false);}}><View style={styles.overlay}>
 <Pressable accessibilityRole="button" accessibilityLabel={t('关闭')} disabled={working} style={StyleSheet.absoluteFill} onPress={()=>setOpen(false)}/>
 <View accessibilityViewIsModal style={[styles.sheet,{paddingBottom:Math.max(insets.bottom,20)}]}><ScrollView contentContainerStyle={{gap:16}} keyboardShouldPersistTaps="handled">
 <View style={styles.handle}/><Text accessibilityRole="header" style={s.title}>{t('切换账号')}</Text>
 <View style={styles.current}><Text style={styles.currentLabel}>{t('当前使用')}</Text><Text style={s.title}>{session?.user.email||t('访客模式')}</Text><Text style={s.body}>{t(session?'云端保存':'仅保存在本机')}</Text></View>
 <Text style={s.body}>{t('访客数据与账号云端数据独立保存，切换模式不会自动上传或合并。')}</Text>
 <Button label={t(session?'登录其他账号':'登录或注册')} disabled={working||busy} onPress={()=>{void choose('login');}}/>
 {session?<Button secondary label={t('使用访客模式')} disabled={working||busy} onPress={()=>{void choose('guest');}}/>:null}
 {error?<Message text={error}/>:null}<Button secondary label={t('取消')} disabled={working} onPress={()=>setOpen(false)}/>
 </ScrollView></View></View></Modal></>;
}
const styles=StyleSheet.create({trigger:{alignSelf:'flex-start',paddingVertical:8,paddingHorizontal:12,borderRadius:20,backgroundColor:brand.primarySoft},triggerText:{fontSize:13,color:brand.primary,fontWeight:'600'},overlay:{flex:1,backgroundColor:'rgba(18,29,48,0.38)',justifyContent:'flex-end',alignItems:'center'},sheet:{width:'100%',maxWidth:440,maxHeight:'90%',backgroundColor:brand.surface,borderTopLeftRadius:28,borderTopRightRadius:28,padding:24},handle:{width:36,height:4,borderRadius:3,backgroundColor:brand.border,alignSelf:'center'},current:{padding:16,gap:6,borderRadius:16,backgroundColor:brand.primarySoft},currentLabel:{fontSize:12,color:brand.primary}});
