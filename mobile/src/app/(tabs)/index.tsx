import {Text,View} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Panel,s} from '@/components/ui';
import {SlotCard} from '@/components/slot-card';
import {useApp} from '@/state/app';
export default function TodayScreen(){
 const {view,t,busy}=useApp();
 return <Screen title="今日" subtitle="每天，照顾好自己"><Panel><Text style={s.body}>{view.date}</Text><Text style={[s.title,{fontSize:28}]}>{view.taken} / {view.total}</Text><Text style={s.body}>{t('已服用 / 今日计划')}</Text><View style={s.row}><Text style={s.body}>{t('已跳过')} {view.skipped}</Text><Text style={s.body}>{t('未记录')} {view.total-view.taken-view.skipped}</Text></View></Panel>
 <Button disabled={busy} label={t('添加计划')} onPress={()=>router.push('/editor')}/>
 {!view.todaySlots.length?<Panel><Text style={s.title}>{t('今日尚无用药安排')}</Text></Panel>:view.todaySlots.map(slot=><SlotCard key={slot.time} slot={slot}/>)}
 </Screen>;
}
