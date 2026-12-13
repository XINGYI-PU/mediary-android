import {Text} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Panel,s} from '@/components/ui';
import {SlotCard} from '@/components/slot-card';
import {useApp} from '@/state/app';
export default function PlansScreen(){
 const {state,view,t,busy}=useApp();
 return <Screen title="计划" subtitle="按时间安排用药"><Button disabled={busy||state.plans.length>=20} label={t('添加计划')} onPress={()=>router.push('/editor')}/>
 <Button secondary disabled={busy} label={t('处方识别导入')} onPress={()=>router.push('/prescription')}/>
 {!state.plans.length?<Panel><Text style={s.title}>{t('还没有用药计划')}</Text></Panel>:null}
 {view.planSlots.map(slot=><SlotCard key={slot.time} slot={slot} manage/>)}
 {view.otherSlots.length?<Text style={s.title}>{t('暂停及已结束')}</Text>:null}
 {view.otherSlots.map(slot=><SlotCard key={slot.time} slot={slot} manage scope="other"/>)}
 </Screen>;
}
