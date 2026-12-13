import Constants from 'expo-constants';
import {Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {SettingsRow} from '@/components/settings-row';
import {AccountSwitcher} from '@/components/account-switcher';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {brand} from '@/constants/brand';

export default function SettingsScreen(){
 const {state,t,busy,reminder}=useApp(),{session}=useMode();
 const name=session?.user.email?.split('@')[0]||t('访客');
 const language=state.languagePreference==='system'?t('跟随系统'):({zh:'中文',en:'English',ko:'한국어'}[state.languagePreference]);
 const reminderLabel=Platform.OS==='web'?'在手机上设置':reminder.kind==='active'?'已开启':state.remindersEnabled?'需要检查':'未开启';
 return <Screen publicPage title="我的">
 <View style={styles.profile}>
 <Pressable accessibilityRole="button" accessibilityLabel={t(session?'管理账号与模式':'登录或注册')} accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>router.push('/account')} style={styles.identity}>
 <View style={styles.avatar}><Text style={styles.avatarText}>{session?name.slice(0,1).toUpperCase():'M'}</Text></View>
 <View style={styles.identityText}><Text numberOfLines={1} style={styles.name}>{session?name:t('登录或注册')}</Text><Text numberOfLines={1} style={styles.email}>{session?.user.email||t('登录后可在其他设备查看计划')}</Text><View style={styles.badge}><Text style={styles.badgeText}>{t(session?'云端账号':'访客 · 本机保存')}</Text></View></View><Text style={styles.arrow}>›</Text>
 </Pressable><View style={styles.profileFooter}><Text style={styles.footerText}>{t(session?'管理你的账号与用药生活':'无需登录，也可以记录用药')}</Text><AccountSwitcher/></View>
 </View>
 <View style={styles.group}><SettingsRow icon="○" label={t('账号与安全')} detail={t(session?'邮箱与账号管理':'登录后管理')} disabled={busy} onPress={()=>router.push('/account')} last={!session||!!session.user.is_anonymous}/>
 {session&&!session.user.is_anonymous?<SettingsRow icon="♡" label={t('家人共享')} detail={t('准备中')} onPress={()=>router.push('/family')} disabled={busy} last/>:null}</View>
 <View><Text style={styles.section}>{t('偏好设置')}</Text><View style={styles.group}>
 <SettingsRow icon="◷" label={t('用药提醒')} detail={t(reminderLabel)} onPress={()=>router.push('/preferences?section=reminders')}/>
 <SettingsRow icon="文" label={t('语言')} detail={language} onPress={()=>router.push('/preferences?section=language')} last/>
 </View></View>
 <View><Text style={styles.section}>{t('数据与支持')}</Text><View style={styles.group}>
 <SettingsRow icon="▤" label={t('数据管理')} detail={t(session?'云端数据':'本机数据')} onPress={()=>router.push('/preferences?section=data')}/>
 <SettingsRow icon="◇" label={t('隐私与数据说明')} onPress={()=>router.push('/privacy')}/>
 <SettingsRow icon="i" label={t('关于 Mediary')} detail={'v'+(Constants.expoConfig?.version||'0.3.0')} onPress={()=>router.push('/preferences?section=about')} last/>
 </View></View>
 <Text style={styles.bottomNote}>{t('访客数据与账号云端数据独立保存')}</Text>
 </Screen>;
}
const styles=StyleSheet.create({profile:{backgroundColor:brand.surface,borderRadius:24,padding:20,gap:20},identity:{flexDirection:'row',alignItems:'center',gap:14},avatar:{width:62,height:62,borderRadius:21,backgroundColor:brand.primary,alignItems:'center',justifyContent:'center'},avatarText:{fontSize:28,fontWeight:'700',color:'#fff'},identityText:{flex:1,gap:5},name:{fontSize:22,fontWeight:'700',color:brand.text},email:{fontSize:12,color:brand.muted},badge:{alignSelf:'flex-start',paddingVertical:4,paddingHorizontal:8,borderRadius:6,backgroundColor:brand.primarySoft},badgeText:{fontSize:11,color:brand.primary},arrow:{fontSize:28,color:'#A6ABB4'},profileFooter:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:brand.border,paddingTop:14,gap:10},footerText:{fontSize:12,color:brand.muted},group:{backgroundColor:brand.surface,borderRadius:20,overflow:'hidden'},section:{fontSize:12,color:brand.muted,marginLeft:12,marginBottom:9},bottomNote:{fontSize:12,lineHeight:19,textAlign:'center',color:brand.muted,paddingVertical:4}});
