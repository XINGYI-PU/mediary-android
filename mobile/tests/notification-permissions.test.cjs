const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');

function harness(){
 const context={exact:false,granted:true,pending:[{identifier:'old',content:{data:{owner:'mediary-medication-v1'}}},{identifier:'unrelated',content:{data:{}}}],scheduled:0,cancelled:[]};
 const notifications={
  AndroidImportance:{HIGH:4},IosAuthorizationStatus:{PROVISIONAL:3},SchedulableTriggerInputTypes:{DATE:'date'},
  setNotificationChannelAsync:async()=>{},getPermissionsAsync:async()=>({granted:context.granted}),
  getAllScheduledNotificationsAsync:async()=>context.pending,
  cancelScheduledNotificationAsync:async id=>{context.cancelled.push(id);context.pending=context.pending.filter(p=>p.identifier!==id);},
  scheduleNotificationAsync:async input=>{const identifier='new-'+(++context.scheduled);context.pending.push({identifier,content:input.content});return identifier;},
 };
 const mocks={
  'expo-notifications':notifications,'react-native':{Platform:{OS:'android'}},
  '@/domain/engine':{reminderJobs:()=>[{dueAt:Date.now()+60000,date:'2026-10-28',time:'22:00',medicines:[{name:'Test',dose:'1'}]}]},
  '@/i18n':{translator:()=>s=>s},'./exact-alarm':{exactAlarmPermission:async()=>context.exact},
 };
 const source=ts.transpileModule(fs.readFileSync(require.resolve('../src/services/notifications.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};vm.runInNewContext(source,{exports,require:name=>{assert.ok(name in mocks,name);return mocks[name];},Date});
 return {context,service:exports};
}
test('denied exact alarm permission cancels owned schedules, preserves other notifications and never reports active',async()=>{
 const {context,service}=harness();const status=await service.reconcileReminders({remindersEnabled:true},'zh');
 assert.equal(status.kind,'exactPermission');assert.equal(context.scheduled,0);assert.deepEqual(context.cancelled,['old']);assert.equal(context.pending[0].identifier,'unrelated');
});
test('granting permission resumes scheduling, and revocation cancels the cached schedule',async()=>{
 const {context,service}=harness();await service.reconcileReminders({remindersEnabled:true},'zh');
 context.exact=true;assert.equal((await service.reconcileReminders({remindersEnabled:true},'zh')).kind,'active');assert.equal(context.scheduled,1);
 context.exact=false;assert.equal((await service.reconcileReminders({remindersEnabled:true},'zh')).kind,'exactPermission');assert.ok(context.cancelled.includes('new-1'));
});
test('old binary with no permission module is not treated as authorized',async()=>{
 const {context,service}=harness();context.exact=null;
 assert.equal((await service.reconcileReminders({remindersEnabled:true},'zh')).kind,'nativeUnavailable');assert.equal(context.scheduled,0);
});
test('notification denial and stopped reminders still prevent scheduling even with exact permission',async()=>{
 const {context,service}=harness();context.exact=true;context.granted=false;
 assert.equal((await service.reconcileReminders({remindersEnabled:true},'zh')).kind,'permission');
 context.granted=true;assert.equal((await service.reconcileReminders({remindersEnabled:false},'zh')).kind,'off');assert.equal(context.scheduled,0);
});
