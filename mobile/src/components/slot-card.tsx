import {Text,View} from 'react-native';
import {router} from 'expo-router';
import {useApp} from '@/state/app';
import type {Slot} from '@/domain/engine';
import {confirmDialog} from '@/services/dialog';
import {Button,Panel,s} from './ui';
export function SlotCard({slot,manage=false,scope='active'}:{slot:Slot;manage?:boolean;scope?:string}){
 const {busy,t,run}=useApp();
 const pending=slot.medicines.filter(p=>p.active&&p.dueToday&&!p.status);
 const labels={confirm:t('确定'),cancel:t('取消')};
 async function mark(status:'taken'|'skipped'){
  if(busy||!pending.length)return;
  const title=status==='taken'?'确认本时段待记录药品均已服药？':'确认跳过本时段全部待记录药品？';
  const message=slot.time+'\n'+pending.map(p=>p.name+' · '+p.dose).join('\n')+'\n\n'+t('请按实际情况确认。已记录药品保持原状态，其他时间不受影响。');
  if(await confirmDialog(t(title),message,labels))await run('markGroup',{planIds:pending.map(p=>p.planId),date:pending[0].date,time:slot.time,status});
 }
 return <Panel><Text style={s.time}>{slot.time}</Text>
 {slot.medicines.map(p=><View key={p.id} style={{gap:8}}><View style={s.row}><Text style={[s.title,{flex:1}]}>{p.name}</Text><Text style={s.body}>{p.dose}</Text></View>
 <Text style={s.body}>{t(!p.active?'已暂停':p.endDate&&p.endDate<p.date?'疗程结束':!p.dueToday?'尚未开始':p.status==='taken'?'已服用':p.status==='skipped'?'已跳过':'待记录')}</Text>
 {p.note?<Text style={s.body}>{p.note}</Text>:null}
 {(p.startDate||p.endDate)?<Text style={s.body}>{p.startDate||'—'} → {p.endDate||'—'}</Text>:null}
 {!manage?<View style={s.divider}/>:null}</View>)}
 {pending.length?<View style={s.row}><Button disabled={busy} label={t('已服药')} onPress={()=>{void mark('taken');}}/><Button secondary disabled={busy} label={t('跳过')} onPress={()=>{void mark('skipped');}}/></View>:null}
 {manage?<><View style={s.divider}/><Button secondary disabled={busy} label={t('编辑计划')} onPress={()=>router.push({pathname:'/editor',params:{time:slot.time,scope}})}/></>:null}
 </Panel>;
}
