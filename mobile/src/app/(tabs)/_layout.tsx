import {Tabs} from 'expo-router';
import {Text} from 'react-native';
import {brand} from '@/constants/brand';
import {useApp} from '@/state/app';
export default function TabLayout(){
 const {t}=useApp();
 return <Tabs screenOptions={{headerShown:false,tabBarActiveTintColor:brand.primary,tabBarInactiveTintColor:brand.muted,tabBarStyle:{backgroundColor:brand.surface,borderTopColor:brand.border},tabBarLabelStyle:{fontSize:12,fontWeight:'600'}}}>
 <Tabs.Screen name="index" options={{title:t('今日'),tabBarIcon:({color})=><Text style={{color,fontSize:22}}>◷</Text>}}/>
 <Tabs.Screen name="plans" options={{title:t('计划'),tabBarIcon:({color})=><Text style={{color,fontSize:22}}>☷</Text>}}/>
 <Tabs.Screen name="records" options={{title:t('记录'),tabBarIcon:({color})=><Text style={{color,fontSize:22}}>▤</Text>}}/>
 <Tabs.Screen name="settings" options={{title:t('我的'),tabBarIcon:({color})=><Text style={{color,fontSize:22}}>○</Text>}}/>
 </Tabs>;
}
