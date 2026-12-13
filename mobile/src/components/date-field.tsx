import {useState} from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import {Pressable,Text,View} from 'react-native';
import {useApp} from '@/state/app';
import {Button,s} from './ui';
import type {DateFieldProps} from './date-field.types';
export function DateField({label,value,kind,disabled,onChange}:DateFieldProps){
 const [open,setOpen]=useState(false);const {t}=useApp();
 const current=new Date();
 if(value && kind==='date'){const [y,m,d]=value.split('-').map(Number);current.setFullYear(y,m-1,d);}
 if(value && kind==='time'){const [h,m]=value.split(':').map(Number);current.setHours(h,m,0,0);}
 const pad=(n:number)=>String(n).padStart(2,'0');
 return <View style={s.field}><Text style={s.label}>{label}</Text><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} style={s.input} onPress={()=>setOpen(true)}><Text style={s.body}>{value||t(kind==='time'?'请选择时间':'请选择日期')}</Text></Pressable>
 {kind==='date'&&value?<Button secondary disabled={disabled} label={t('清除')} onPress={()=>onChange('')}/>:null}
 {open?<DateTimePicker value={current} mode={kind} is24Hour onChange={(event,date)=>{setOpen(false);if(event.type==='set'&&date)onChange(kind==='time'?pad(date.getHours())+':'+pad(date.getMinutes()):date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate()));}}/>:null}</View>;
}
