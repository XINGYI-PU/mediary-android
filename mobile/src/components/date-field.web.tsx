import {Text,View} from 'react-native';
import {useApp} from '@/state/app';
import {Button,s} from './ui';
import type {DateFieldProps} from './date-field.types';
export function DateField({label,value,kind,disabled,onChange}:DateFieldProps){
 const {t}=useApp();
 return <View style={s.field}><Text style={s.label}>{label}</Text><input aria-label={label} type={kind} value={value} disabled={disabled} onChange={event=>onChange(event.target.value)} style={{width:'100%',boxSizing:'border-box',border:'1px solid #E5E8EF',borderRadius:12,padding:12,fontSize:16,fontFamily:'inherit',color:'#202124',background:'#FFF'}}/>
 {kind==='date'&&value?<Button secondary disabled={disabled} label={t('清除')} onPress={()=>onChange('')}/>:null}</View>;
}
