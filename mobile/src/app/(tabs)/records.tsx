import {Text,View} from 'react-native';
import {useState} from 'react';
import {Screen} from '@/components/screen';
import {Button,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';
export default function RecordsScreen(){
 const {view,t,state}=useApp();
 const [limit,setLimit]=useState(100);
 const visibleIds=new Set(view.history.flatMap(day=>day.slots.flatMap(slot=>slot.medicines)).slice(0,limit).map(record=>record.id));
 const history=view.history.flatMap(day=>{
  const slots=day.slots.map(slot=>({...slot,medicines:slot.medicines.filter(record=>visibleIds.has(record.id))})).filter(slot=>slot.medicines.length);
  return slots.length?[{...day,slots}]:[];
 });
 return <Screen title="记录" subtitle="保存每一次真实记录"><Text style={s.body}>{t('最近90天，最多1500条记录。')}</Text>
 {!view.history.length?<Panel><Text style={s.title}>{t('还没有服药记录')}</Text></Panel>:null}
 {history.map(day=><View key={day.date} style={{gap:12}}><Text style={s.title}>{day.date}</Text>{day.slots.map(slot=><Panel key={slot.time}><Text style={s.time}>{slot.time}</Text>{slot.medicines.map(r=><View key={r.id} style={{gap:7}}><Text style={s.title}>{r.name} · {r.dose}</Text><Text style={s.body}>{t(r.status==='taken'?'已服用':'已跳过')} · {t('实际记录时间')} {r.recordedLocal?.replace('T',' ')}</Text>{r.note?<Text style={s.body}>{r.note}</Text>:null}<View style={s.divider}/></View>)}</Panel>)}</View>)}
 {state.records.length>limit?<Button secondary label={t('加载更多记录')} onPress={()=>setLimit(value=>value+100)}/>:null}</Screen>;
}
