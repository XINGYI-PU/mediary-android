import {Alert,Platform} from 'react-native';
export function confirmDialog(title:string,message:string,labels:{confirm:string;cancel:string},danger=false):Promise<boolean>{
 if(Platform.OS==='web')return Promise.resolve(window.confirm(title+'\n\n'+message));
 return new Promise(resolve=>Alert.alert(title,message,[{text:labels.cancel,style:'cancel',onPress:()=>resolve(false)},{text:labels.confirm,style:danger?'destructive':'default',onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
}
