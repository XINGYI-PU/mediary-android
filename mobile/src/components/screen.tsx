import type {PropsWithChildren} from 'react';
import {ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {brand} from '@/constants/brand';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {Button,Message,Panel,s} from './ui';
export function Screen({title,subtitle,children,publicPage=false}:PropsWithChildren<{title:string;subtitle?:string;publicPage?:boolean}>){
 const {state,loading,busy,error,t,run,retry}=useApp();
 const {mode}=useMode();
 return <SafeAreaView testID={'screen-'+title} style={styles.safeArea} edges={['top']}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
  <View style={styles.heading}><Text style={styles.eyebrow}>Mediary · {t(mode==='user'?'用户模式 · 云端数据':'访客模式 · 本地数据')}</Text><Text accessibilityRole="header" style={styles.title}>{t(title)}</Text>{subtitle?<Text style={styles.subtitle}>{t(subtitle)}</Text>:null}</View>
  {error?<View style={{gap:8}}><Message text={error}/><Button label={t('重试')} onPress={()=>{void retry();}} secondary disabled={busy}/></View>:null}
  {loading&&!publicPage?<Text style={s.body}>{t('正在加载')}</Text>:publicPage?children:!state.consent?<Panel><Text style={s.title}>{t('开始使用 Mediary')}</Text><Text style={s.body}>{t('保存用药计划与记录，用你确认的时间安排提醒。')}</Text><Text style={s.body}>{t(mode==='user'?'用户模式的数据保存在账号云端，需要联网才能读取和保存。':'数据只保存在当前设备，清理应用或浏览器数据会删除记录。')}</Text><Button secondary label={t('隐私与数据说明')} onPress={()=>router.push('/privacy')}/><Button label={t('同意并开始')} disabled={busy||!!error||loading} onPress={()=>{void run('consent');}}/><Button secondary disabled={busy} label={t(mode==='user'?'管理账号与模式':'登录用户模式')} onPress={()=>router.push('/account')}/></Panel>:children}
 </ScrollView></SafeAreaView>;
}
export const styles=StyleSheet.create({safeArea:{flex:1,backgroundColor:brand.background},content:{padding:20,gap:16,paddingBottom:32},heading:{gap:9,paddingVertical:12},eyebrow:{fontSize:13,color:brand.muted,letterSpacing:0.5},title:{fontSize:30,fontWeight:'700',color:brand.text},subtitle:{fontSize:14,color:brand.muted,lineHeight:23}});
