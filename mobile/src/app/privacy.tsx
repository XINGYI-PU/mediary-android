import {Text} from 'react-native';
import {router} from 'expo-router';
import {Screen} from '@/components/screen';
import {Button,Panel,s} from '@/components/ui';
import {useApp} from '@/state/app';
export default function PrivacyScreen(){
 const {t}=useApp();
 return <Screen publicPage title="隐私与数据说明"><Panel><Text style={s.body}>{t('访客模式：数据只保存在当前设备，清理应用或浏览器数据会删除记录。')}</Text><Text style={s.body}>{t('用户模式：邮箱用于登录，用药计划和记录保存在账号云端；保存需要联网。')}</Text><Text style={s.body}>{t('访客数据与账号云端数据独立保存，切换模式不会自动上传或合并。')}</Text><Text style={s.body}>{t('退出登录会清除当前账号的界面数据并停止本机提醒，云端记录保留。')}</Text><Text style={s.body}>{t('将永久删除账号及其云端用药计划和记录，无法撤销。本机访客数据保留。')}</Text><Text style={s.body}>{t('小程序数据不会自动同步到本机。')}</Text><Text style={s.body}>{t('同意前不会保存用药计划。')}</Text><Text style={s.body}>{t('提醒通知可能显示药名和剂量。请按处方与实际服药情况记录。')}</Text><Text style={s.body}>{t('记录与提醒仅帮助管理用药，不判断诊断、剂量或药物相互作用。')}</Text></Panel><Button secondary label={t('返回')} onPress={()=>router.back()}/></Screen>;
}
