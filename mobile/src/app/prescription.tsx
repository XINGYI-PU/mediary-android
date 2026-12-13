import {useEffect,useRef,useState} from 'react';
import {Image,Linking,Text} from 'react-native';
import {router} from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {Screen} from '@/components/screen';
import {Button,Message,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';

export default function PrescriptionScreen(){
 const {t,busy}=useApp();
 const [image,setImage]=useState<ImagePicker.ImagePickerAsset|null>(null);
 const [working,setWorking]=useState(false),[error,setError]=useState(''),[settings,setSettings]=useState(false);
 const picking=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function choose(camera:boolean){
  if(picking.current||busy)return;
  picking.current=true;setWorking(true);setError('');setSettings(false);
  try{
   if(camera){
    const permission=await ImagePicker.requestCameraPermissionsAsync();
    if(!mounted.current)return;
    if(!permission.granted){setError('拍摄处方需要相机权限，也可以从相册选择。');setSettings(!permission.canAskAgain);return;}
   }
   const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],allowsMultipleSelection:false,quality:1,exif:false,base64:false};
   const result=await (camera?ImagePicker.launchCameraAsync(options):ImagePicker.launchImageLibraryAsync(options));
   if(!mounted.current||result.canceled)return;
   const asset=result.assets[0];
   if(!asset?.uri||asset.width<=0||asset.height<=0){setError('无法读取这张图片，请重新选择。');return;}
   setImage(asset);
  }catch{if(mounted.current)setError('无法打开相机或相册，请检查权限后重试。');}
  finally{picking.current=false;if(mounted.current)setWorking(false);}
 }
 const disabled=working||busy;
 return <Screen title="处方识别导入" subtitle="选择图片 → 核对文字 → 确认计划">
  <Panel>
   <Text style={s.title}>{t('第1步：选择处方图片')}</Text>
   <Text style={s.body}>{t('请使用清晰、完整的处方图片，先遮挡姓名、证件号等无关个人信息。')}</Text>
   <Button label={t('从相册选择')} disabled={disabled} onPress={()=>{void choose(false);}}/>
   <Button secondary label={t('拍摄处方')} disabled={disabled} onPress={()=>{void choose(true);}}/>
   {working?<Text style={s.body}>{t('正在打开图片选择器')}</Text>:null}
  </Panel>
  {error?<Message text={error}/>:null}
  {settings?<Button secondary label={t('打开系统设置')} disabled={disabled} onPress={()=>{void Linking.openSettings().catch(()=>setError('无法打开系统设置，请手动开启相机权限。'));}}/>:null}
  {image?<Panel>
   <Text style={s.title}>{t('图片预览')}</Text>
   <Image source={{uri:image.uri}} accessibilityLabel={t('处方图片预览')} resizeMode="contain" style={{width:'100%',height:360}} onError={()=>setError('无法读取这张图片，请重新选择。')}/>
   <Text style={s.body}>{t('请确认药名、剂量和用法清晰可见。')}</Text>
   <Button secondary label={t('移除图片')} disabled={disabled} onPress={()=>{setImage(null);setError('');}}/>
  </Panel>:null}
  <Panel>
   <Text style={s.title}>{t('文字识别尚未开放')}</Text>
   <Text style={s.body}>{t('目前支持选择和预览图片，图片不会上传。接入识别服务后，可继续核对文字和确认用药计划。')}</Text>
  </Panel>
  <Button secondary label={t('返回计划')} disabled={disabled} onPress={()=>router.replace('/(tabs)/plans')}/>
 </Screen>;
}
