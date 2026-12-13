import type {State} from '@/domain/engine';
import {translator,type Language} from '@/i18n';
export type ReminderStatus={kind:'off'|'active'|'empty'|'unsupported'|'permission'|'exactPermission'|'nativeUnavailable'|'error';count:number;coveredUntil?:string};
export function initializeNotifications(){}
export async function reconcileReminders(state:State,_language:Language):Promise<ReminderStatus>{return {kind:state.remindersEnabled?'unsupported':'off',count:0};}
export async function requestReminderPermission(){return false;}
export async function stopReminders(_dismissPresented=false){}
export async function sendTestNotification(language:Language='zh'):Promise<string>{throw Error(translator(language)('浏览器预览不发送系统提醒。请在 Android App 中开启。'));}
