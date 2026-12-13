import {useEffect,useRef,useState} from 'react';
import {BackHandler,KeyboardAvoidingView,Platform,Text,View} from 'react-native';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Field,Message,Panel,s} from '@/components/ui';
import {DateField} from '@/components/date-field';
import {useApp} from '@/state/app';
import {useMode} from '@/state/mode';
import {planSnapshot,validateGroup,validatePlan,type Plan} from '@/domain/shared';
import {requestId} from '@/services/repository';
import type {Action} from '@/domain/engine';
type Shared='startDate'|'endDate'|'note';
type Row={key:string;id?:string;name:string;dose:string;original?:Plan};
type Draft={mode:'add'|'slot'|'plan';originalTime:string;originals:Plan[];rows:Row[];times:string[];startDate:string;endDate:string;note:string;mixed:Partial<Record<Shared,boolean>>;touched:Partial<Record<Shared,boolean>>};
export default function EditorScreen(){
 const {loading,state}=useApp();
 const {session}=useMode();
 const params=useLocalSearchParams<{id?:string;time?:string;scope?:string}>();
 if(loading)return <Screen title="正在加载"/>;
 if(!state.consent)return <Redirect href="/"/>;
 return <EditorForm key={[session?.user.id||'guest',params.id,params.time,params.scope].join('|')}/>;
}
function EditorForm(){
 const {id,time,scope}=useLocalSearchParams<{id?:string;time?:string;scope?:string}>();
 const {state,busy,t,view,run}=useApp();
 const [draft,setDraft]=useState<Draft|null>(()=>{
  const original=id?state.plans.find(p=>p.id===id):null;
  const slot=time?(scope==='other'?view.otherSlots:view.planSlots).find(s=>s.time===time):null;
  if((id&&!original)||(time&&!slot))return null;
  const originals=(original?[original]:slot?slot.medicines:[]).map(planSnapshot);
  const mixed:Draft['mixed']={},values={startDate:'',endDate:'',note:''};
  for(const field of ['startDate','endDate','note'] as Shared[]){mixed[field]=originals.some(p=>p[field]!==originals[0]?.[field]);values[field]=mixed[field]?'':originals[0]?.[field]||'';}
  return {mode:original?'plan':slot?'slot':'add',originalTime:time||'',originals,rows:originals.length?originals.map((p,i)=>({key:String(i),id:p.id,name:p.name,dose:p.dose,original:p})):[{key:'0',name:'',dose:''}],times:original?[...original.times]:[time||''],...values,mixed,touched:{}};
 });
 const [localError,setLocalError]=useState(draft?'':'计划不存在，请刷新后重试'),[locked,setLocked]=useState(false);
 const submission=useRef<{action:Action;input:unknown}|null>(null),sequence=useRef(draft?.rows.length||1);
 useEffect(()=>{
  const sub=BackHandler.addEventListener('hardwareBackPress',()=>locked||busy);
  const leaving=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  if(Platform.OS==='web'&&locked)window.addEventListener('beforeunload',leaving);
  return()=>{sub.remove();if(Platform.OS==='web')window.removeEventListener('beforeunload',leaving);};
 },[locked,busy]);
 function changeShared(field:Shared,value:string){if(!draft||busy||locked)return;setDraft({...draft,[field]:value,touched:{...draft.touched,[field]:true}});}
 function changeTime(index:number,value:string){if(!draft||busy||locked)return;if(draft.times.some((v,i)=>i!==index&&v===value)){setLocalError('该时间已存在，请修改已有时段');return;}setLocalError('');setDraft({...draft,times:draft.times.map((v,i)=>i===index?value:v)});}
 async function save(){
  if(!draft||busy)return;
  if(!submission.current){
   try{
    if(draft.mode==='plan'){
     const p=draft.originals[0],row=draft.rows[0];
     const validated=validatePlan({...p,...row,times:draft.times,startDate:draft.startDate,endDate:draft.endDate,note:draft.note});
     submission.current={action:'updatePlan',input:{...validated,id:p.id,expectedPlan:p}};
    } else{
     const values=draft.rows.map(row=>{
      const result={name:row.name,dose:row.dose,id:row.id||'',startDate:'',endDate:'',note:''};
      for(const field of ['startDate','endDate','note'] as Shared[])result[field]=draft.mode==='slot'&&row.original&&!draft.touched[field]?row.original[field]:draft[field];
      return result;
     });
     const medicines=validateGroup({time:draft.times[0],medicines:values});
     submission.current=draft.mode==='slot'?{action:'updateSlot',input:{requestId:requestId('slot'),time:draft.originalTime,newTime:draft.times[0],expectedPlans:draft.originals,medicines:medicines.map((p,i)=>({...p,id:draft.rows[i].id||''}))}}:{action:'addGroup',input:{requestId:requestId(),time:draft.times[0],medicines}};
    }
   }catch(e){setLocalError(e instanceof Error?e.message:'操作失败，请重试');return;}
  }
  setLocked(true);setLocalError('');
  const result=await run(submission.current.action,submission.current.input);
  if(result.ok){setLocked(false);submission.current=null;router.replace('/plans');}
  else {setLocalError(result.message||'保存结果未确认，请重试');if(result.rejected){setLocked(false);submission.current=null;}}
 }
 const disabled=busy||locked;
 const title=draft?.mode==='plan'?'修改药品计划':draft?.mode==='slot'?'修改时段计划':'添加时段计划';
 return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}><Screen title={title} publicPage>
 <Button secondary disabled={disabled} label={t('返回')} onPress={()=>router.back()}/>
 {localError?<Message text={localError}/>:null}
 {!draft?null:<>
 {draft.mode==='plan'?<Text style={s.body}>{t('该药所有时间都会同步改变。')}</Text>:null}
 {draft.mode==='slot'?<Text style={s.body}>{t('药名、剂量、疗程与备注的修改会影响此药的其他时间，历史不变。')}</Text>:null}
 <Panel>{draft.times.map((value,index)=><View key={index} style={{gap:8}}><DateField label={t('提醒时间')+(draft.mode==='plan'?' '+(index+1):'')} kind="time" value={value} disabled={disabled} onChange={v=>changeTime(index,v)}/>
 {draft.mode==='plan'&&draft.times.length>1?<Button secondary disabled={disabled} label={t('移除时间')} onPress={()=>setDraft({...draft,times:draft.times.filter((_,i)=>i!==index)})}/>:null}</View>)}
 {draft.mode==='plan'&&draft.times.length<6?<Button secondary disabled={disabled||draft.times.includes('')} label={t('添加时间')} onPress={()=>setDraft({...draft,times:[...draft.times,'']})}/>:null}</Panel>
 {draft.rows.map((row,index)=><Panel key={row.key}><Text style={s.title}>{t('药品')} {index+1}</Text>
 <Field label={t('药品名称')+' '+(index+1)} value={row.name} maxLength={20} editable={!disabled} onChangeText={name=>setDraft({...draft,rows:draft.rows.map(r=>r.key===row.key?{...r,name}:r)})}/>
 <Field label={t('剂量')+' '+(index+1)} value={row.dose} maxLength={20} editable={!disabled} onChangeText={dose=>setDraft({...draft,rows:draft.rows.map(r=>r.key===row.key?{...r,dose}:r)})}/>
 {draft.rows.length>1?<Button danger disabled={disabled} label={t('移除此药')} onPress={()=>setDraft({...draft,rows:draft.rows.filter(r=>r.key!==row.key)})}/>:null}</Panel>)}
 {draft.mode!=='plan'?<Button secondary disabled={disabled||draft.rows.length>=20} label={t('添加一种药品')} onPress={()=>setDraft({...draft,rows:[...draft.rows,{key:String(sequence.current++),name:'',dose:''}]})}/>:null}
 <Panel><Text style={s.title}>{t('共用疗程与备注')}</Text><Text style={s.body}>{t('本次保存应用于以上药品。')}</Text>
 {Object.values(draft.mixed).some(Boolean)?<Text style={s.body}>{t('原值不同，未修改时各药保留原值。')}</Text>:null}
 <DateField label={t('开始日期')+' · '+t('可选')} kind="date" value={draft.startDate} disabled={disabled} onChange={v=>changeShared('startDate',v)}/>
 <DateField label={t('结束日期')+' · '+t('可选')} kind="date" value={draft.endDate} disabled={disabled} onChange={v=>changeShared('endDate',v)}/>
 <Field label={t('用药备注')} multiline value={draft.note} maxLength={200} editable={!disabled} onChangeText={v=>changeShared('note',v)}/>
 </Panel>
 <Button disabled={busy||!state.consent} label={t(busy?'保存中':locked?'重试保存':'保存')} onPress={()=>{void save();}} testID="save-plan"/>
 </>}
 </Screen></KeyboardAvoidingView>;
}
