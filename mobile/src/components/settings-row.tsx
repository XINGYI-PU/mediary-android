import {Pressable,StyleSheet,Text,View} from 'react-native';
import {brand} from '@/constants/brand';

export function SettingsRow({label,detail,icon,onPress,disabled=false,danger=false,last=false}:{label:string;detail?:string;icon?:string;onPress:()=>void;disabled?:boolean;danger?:boolean;last?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.row,!last&&styles.border,{opacity:disabled?0.4:pressed?0.65:1}]}>
 {icon?<View style={styles.icon}><Text style={styles.iconText}>{icon}</Text></View>:null}<Text style={[styles.label,danger&&{color:'#A43E32'}]}>{label}</Text>{detail?<Text numberOfLines={1} style={styles.detail}>{detail}</Text>:null}<Text style={styles.chevron}>›</Text>
 </Pressable>;
}
const styles=StyleSheet.create({row:{minHeight:62,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:17,paddingVertical:15},border:{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:brand.border},icon:{width:32,height:32,borderRadius:10,backgroundColor:brand.primarySoft,alignItems:'center',justifyContent:'center'},iconText:{fontSize:17,color:brand.primary,fontWeight:'600'},label:{fontSize:16,color:brand.text,flexShrink:1},detail:{fontSize:13,color:brand.muted,flex:1,textAlign:'right'},chevron:{fontSize:25,color:'#A6ABB4',marginLeft:'auto'}});
