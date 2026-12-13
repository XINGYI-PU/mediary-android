import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';

type ExactAlarmModule={canScheduleExactAlarms:()=>Promise<boolean>;openSettings:()=>Promise<void>};
const native=Platform.OS==='android'?requireOptionalNativeModule<ExactAlarmModule>('MediaryExactAlarm'):null;

// null means an older binary cannot check this permission; never assume granted.
export async function exactAlarmPermission():Promise<boolean|null>{
 if(Platform.OS!=='android'||Number(Platform.Version)<31)return true;
 return native?native.canScheduleExactAlarms():null;
}
export async function openExactAlarmSettings(){
 if(!native)throw Error('当前安装包不支持精确提醒权限检查，请更新安装包。');
 await native.openSettings();
}
