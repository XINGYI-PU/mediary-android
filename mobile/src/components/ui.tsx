import type {PropsWithChildren} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View,type TextInputProps} from 'react-native';
import {brand} from '@/constants/brand';
import {useApp} from '@/state/app';
export function Button({label,onPress,disabled=false,secondary=false,danger=false,testID}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;danger?:boolean;testID?:string}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} testID={testID} disabled={disabled} onPress={onPress} style={[s.button,secondary&&s.secondary,danger&&s.danger,disabled&&{opacity:0.4}]}><Text style={[s.buttonText,secondary&&{color:brand.primary},danger&&{color:'#A43E32'}]}>{label}</Text></Pressable>;
}
export function Panel({children}:PropsWithChildren){return <View style={s.panel}>{children}</View>;}
export function Field({label,...props}:TextInputProps&{label:string}){return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={[s.input,props.multiline&&{minHeight:88,textAlignVertical:'top'}]} {...props}/></View>;}
export function Message({text}: {text:string}){const {t}=useApp();return <Text accessibilityLiveRegion="polite" style={s.message}>{t(text)}</Text>;}
export const s=StyleSheet.create({
 panel:{backgroundColor:brand.surface,borderRadius:22,padding:20,gap:12},row:{flexDirection:'row',gap:8,flexWrap:'wrap',alignItems:'center'},
 title:{fontSize:19,fontWeight:'600',color:brand.text},body:{fontSize:14,lineHeight:23,color:brand.muted},
 button:{backgroundColor:brand.primary,borderRadius:14,paddingVertical:13,paddingHorizontal:16,alignItems:'center'},buttonText:{fontSize:14,color:'#FFF',fontWeight:'600'},
 secondary:{backgroundColor:brand.primarySoft},danger:{backgroundColor:'#FFF0EC'},field:{gap:7},label:{fontSize:14,color:brand.text,fontWeight:'500'},
 input:{borderWidth:1,borderColor:brand.border,borderRadius:12,paddingHorizontal:12,paddingVertical:11,fontSize:16,color:brand.text,backgroundColor:'#FFF'},
 message:{fontSize:14,lineHeight:23,color:'#A43E32',backgroundColor:'#FFF0EC',padding:12,borderRadius:12},
 time:{fontSize:25,fontWeight:'700',color:brand.primary},divider:{height:1,backgroundColor:brand.border,marginVertical:4},
});
