import {Text} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';

export default function FamilyScreen(){
 const {t}=useApp();
 const {session}=useMode();
 if(!session||session.user.is_anonymous)return <Screen publicPage title="家人共享">
  <Panel><Text style={s.body}>{t('家人共享仅对已登录的注册用户开放。')}</Text>
   <Button label={t('登录用户模式')} onPress={()=>router.replace('/account')}/>
  </Panel>
 </Screen>;
 return <Screen title="家人共享">
  <Panel>
   <Text style={s.title}>{t('家人共享功能准备中')}</Text>
   <Text style={s.body}>{t('后续可邀请家人，在本人确认后只读查看当日用药情况。')}</Text>
   <Text style={s.body}>{t('当前尚未开放邀请和共享，不会向其他账号分享你的用药数据。')}</Text>
  </Panel>
  <Button secondary label={t('返回我的')} onPress={()=>router.replace('/(tabs)/settings')}/>
 </Screen>;
}
