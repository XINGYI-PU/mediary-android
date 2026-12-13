import {Stack} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {Platform,Text,View} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AppProvider} from '@/state/app';
import {ModeProvider,useMode} from '@/state/mode';
import {Button,s} from '@/components/ui';
import {getLocales} from 'expo-localization';
import {normalizeLanguage,translator} from '@/i18n';
export default function RootLayout(){
 return <ModeProvider><SafeAreaProvider style={{backgroundColor:'#E8EBF1'}}><StatusBar style="dark"/><View style={{flex:1,...(Platform.OS==='web'?{width:'100%',maxWidth:440,alignSelf:'center' as const}:{})}}><ScopedLayout/></View></SafeAreaProvider></ModeProvider>;
}
function ScopedLayout(){
 const {session,restoring,authError,retrySession,signOut}=useMode();
 const t=translator(normalizeLanguage(getLocales()[0]?.languageCode||'zh'));
 if(restoring)return <View style={{padding:30}}><Text style={s.body}>{t('正在恢复登录')}</Text></View>;
 if(authError)return <View style={{padding:30,gap:12}}><Text style={s.body}>{t(authError)}</Text><Button label={t('重试')} onPress={()=>{void retrySession();}}/><Button secondary label={t('切换访客模式')} onPress={()=>{void signOut().catch(()=>{});}}/></View>;
 return <AppProvider key={session?.user.id||'guest'}><Stack screenOptions={{headerShown:false}}><Stack.Screen name="(tabs)"/><Stack.Screen name="editor" options={{gestureEnabled:false}}/><Stack.Screen name="privacy"/><Stack.Screen name="account"/><Stack.Screen name="auth/callback"/></Stack></AppProvider>;
}
