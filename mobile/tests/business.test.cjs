const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const e=require('../src/domain/engine'),d=require('../src/domain/shared');
const zone={name:'UTC',offsetMinutes:0},now=Date.UTC(2026,9,9,8);
let counter=0;
const makeId=()=> 'p_'+(++counter);
const base=()=>({...e.createState(zone),consent:true});
const group=(id,name='药A')=>({requestId:'rx_request_'+id,time:'09:00',medicines:[{name,dose:'1片',startDate:'',endDate:'',note:'饭后'}]});
const act=(state,action,input)=>e.applyAction(state,action,input,now,makeId);
const memory=()=>{let text=null;return {getItem:async()=>text,setItem:async(_k,v)=>{text=v;},peek:()=>text};};

test('shared medical rules exactly match the existing project',()=>assert.equal(fs.readFileSync(path.resolve(__dirname,'../../cloudfunctions/api/domain.js'),'utf8'),fs.readFileSync(path.resolve(__dirname,'../src/domain/shared.js'),'utf8')));
test('privacy consent gates writes and validation rejects the whole group',()=>{
 const raw=e.createState(zone);assert.throws(()=>act(raw,'addGroup',group('a')));assert.equal(raw.plans.length,0);
 const s=base(),input=group('a');input.medicines.push({name:'药B',dose:''});assert.throws(()=>act(s,'addGroup',input));assert.equal(s.plans.length,0);
});
test('same request replays once and changed payload is rejected',()=>{
 const input=group('a'),s=act(base(),'addGroup',input);assert.equal(act(s,'addGroup',input).plans.length,1);
 assert.throws(()=>act(s,'addGroup',{...input,medicines:[{name:'药B',dose:'2片'}]}));
});
test('group mark is atomic, idempotent and never overwrites taken/skipped status',()=>{
 let s=act(base(),'addGroup',{...group('a'),medicines:[{name:'药A',dose:'1片'},{name:'药B',dose:'2片'}]});
 const input={planIds:s.plans.map(p=>p.id),time:'09:00',date:'2026-10-09',status:'taken'};
 assert.throws(()=>act(s,'markGroup',{...input,planIds:[s.plans[0].id,'missing']}));assert.equal(s.records.length,0);
 s=act(s,'markGroup',input);const replay=act(s,'markGroup',{...input,status:'skipped'});
 assert.equal(replay.records.length,2);assert.ok(replay.records.every(r=>r.status==='taken'));
});
test('slot edit preserves other times and historical name/dose/note snapshots',()=>{
 let s=act(base(),'addGroup',group('a'));s=act(s,'updatePlan',{id:s.plans[0].id,times:['09:00','18:00']});
 s=act(s,'markGroup',{planIds:[s.plans[0].id],time:'09:00',date:'2026-10-09',status:'taken'});
 const before=structuredClone(s.records),old=d.planSnapshot(s.plans[0]);
 s=act(s,'updateSlot',{requestId:'slot_request_a',time:'09:00',newTime:'10:00',expectedPlans:[old],medicines:[{...old,name:'新药名',dose:'3片',note:'新备注'}]});
 assert.deepEqual(s.plans[0].times,['10:00','18:00']);assert.deepEqual(s.records,before);
 s=act(s,'deleteSlot',{requestId:'slot_request_b',time:'10:00',expectedPlans:s.plans.map(d.planSnapshot)});
 assert.deepEqual(s.plans[0].times,['18:00']);assert.deepEqual(s.records,before);
});
test('stale snapshots and moving a slot onto an existing time reject without partial updates',()=>{
 let s=act(base(),'addGroup',group('a'));s=act(s,'updatePlan',{id:s.plans[0].id,times:['09:00','18:00']});const old=d.planSnapshot(s.plans[0]);
 assert.throws(()=>act(s,'updateSlot',{requestId:'slot_request_a',time:'09:00',newTime:'18:00',expectedPlans:[old],medicines:[old]}));
 const changed=act(s,'updatePlan',{id:old.id,note:'changed'});
 assert.throws(()=>act(changed,'deleteSlot',{requestId:'slot_request_b',time:'09:00',expectedPlans:[old]}));
 assert.deepEqual(s.plans[0].times,['09:00','18:00']);
});
test('pause uses an idempotent target state and paused plans cannot be marked',()=>{
 let s=act(base(),'addGroup',group('a')),input={id:s.plans[0].id,expectedActive:true,active:false};
 s=act(s,'setActive',input);s=act(s,'setActive',input);assert.equal(s.plans[0].active,false);
 assert.throws(()=>act(s,'markGroup',{planIds:[input.id],time:'09:00',date:'2026-10-09',status:'taken'}));
});
test('unacknowledged committed save is safely retried with the same receipt',async()=>{
 const store=memory();await store.setItem('',JSON.stringify(base()));let fail=true;
 const adapter={getItem:store.getItem,setItem:async(k,v)=>{await store.setItem(k,v);if(fail){fail=false;throw Error('ack lost');}}};
 const repo=e.makeRepository(adapter,{now:()=>now,zone:()=>zone,makeId});
 await assert.rejects(repo.mutate('addGroup',group('a')));
 const replay=await repo.mutate('addGroup',group('a'));assert.equal(replay.plans.length,1);
});
test('failed persistence never returns a successful mutation and queue can recover',async()=>{
 const store=memory();await store.setItem('',JSON.stringify(base()));let fail=true;
 const repo=e.makeRepository({getItem:store.getItem,setItem:async(k,v)=>{if(fail)throw Error('full');await store.setItem(k,v);}},{now:()=>now,zone:()=>zone,makeId});
 await assert.rejects(repo.mutate('addGroup',group('a')));assert.equal(JSON.parse(store.peek()).plans.length,0);
 fail=false;assert.equal((await repo.mutate('addGroup',group('a'))).plans.length,1);
});
test('concurrent writes are serialized and do not lose plans',async()=>{
 const store=memory();await store.setItem('',JSON.stringify(base()));const repo=e.makeRepository(store,{now:()=>now,zone:()=>zone,makeId});
 await Promise.all([repo.mutate('addGroup',group('a')),repo.mutate('addGroup',group('b','药B'))]);assert.equal((await repo.load()).plans.length,2);
});
test('bad stored data is preserved instead of silently reset',async()=>{
 let writes=0;const repo=e.makeRepository({getItem:async()=>'{broken',setItem:async()=>{writes++;}});
 await assert.rejects(repo.load());await assert.rejects(repo.mutate('clear'));assert.equal(writes,0);
});
test('single-plan stale edit cannot overwrite changes but replayed edit is accepted',()=>{
 const s=act(base(),'addGroup',group('a')),old=d.planSnapshot(s.plans[0]),input={id:old.id,expectedPlan:old,dose:'2片'};
 const changed=act(s,'updatePlan',input);assert.equal(act(changed,'updatePlan',input).plans[0].dose,'2片');
 assert.throws(()=>act(act(s,'updatePlan',{id:old.id,note:'other'}),'updatePlan',input));
});
test('reminders combine remaining same-time medicines and exclude recorded/paused/ended doses',()=>{
 let s=act(base(),'addGroup',{...group('a'),medicines:[{name:'药A',dose:'1片'},{name:'药B',dose:'2片'}]});
 let jobs=e.reminderJobs(s,now);assert.equal(jobs[0].medicines.length,2);
 s=act(s,'markGroup',{planIds:[s.plans[0].id],time:'09:00',date:'2026-10-09',status:'taken'});
 jobs=e.reminderJobs(s,now);assert.equal(jobs[0].medicines.length,1);assert.equal(jobs[0].medicines[0].name,'药B');
 s=act(s,'setActive',{id:s.plans[1].id,expectedActive:true,active:false});assert.notEqual(e.reminderJobs(s,now)[0].date,'2026-10-09');
});
test('reminders are bounded and DST fallback schedules one local dose',()=>{
 const s=base();for(let i=0;i<20;i++)s.plans.push({...d.validatePlan({name:'药'+i,dose:'1片',times:Array.from({length:6},(_,j)=>String(9+j).padStart(2,'0')+':'+String(i).padStart(2,'0'))}),id:'p'+i,active:true});
 assert.equal(e.reminderJobs(s,now).length,64);
 const dst={...base(),timezone:{name:'America/New_York',offsetMinutes:-240},plans:[{...d.validatePlan({name:'药',dose:'1片',times:['01:30']}),id:'dst',active:true}]};
 const jobs=e.reminderJobs(dst,Date.UTC(2026,10,1,4));assert.equal(jobs[0].dueAt,Date.UTC(2026,10,1,5,30));assert.equal(jobs.filter(j=>j.date==='2026-11-01').length,1);
});
test('import requires every item reviewed, keeps one multi-time plan and replays once',()=>{
 const plan={name:'药A',dose:'1片',times:['09:00','18:00'],dailyFixed:true,confirmed:true},input={importId:'rx_import_12345',plans:[plan]};
 const s=act(base(),'importPlans',input);assert.equal(s.plans.length,1);assert.equal(act(s,'importPlans',input).plans.length,1);
 assert.throws(()=>act(base(),'importPlans',{...input,plans:[{...plan,confirmed:false}]}));
});
test('clear removes clinical data/receipts, disables reminders and preserves language',()=>{
 let s=act(base(),'addGroup',group('a'));s=act(s,'language',{value:'ko'});s=act(s,'reminders',{enabled:true});s=act(s,'clear');
 assert.equal(s.plans.length,0);assert.equal(s.records.length,0);assert.equal(s.remindersEnabled,false);assert.equal(s.consent,false);assert.equal(s.languagePreference,'ko');assert.equal(s.groupReceipts.length,0);
});

test('records retain the original timezone snapshot, prune old dates and cap at 1500',()=>{
 const s=base(),make=(index,date,at)=>({id:d.recordId('historic_'+index,date,'09:00'),planId:'historic_'+index,name:'药',dose:'1片',note:'备'.repeat(200),date,time:'09:00',status:'taken',recordedAt:at,recordedLocal:date+'T09:00',timezone:zone});
 s.records=Array.from({length:1510},(_,i)=>make(i,'2026-10-09',now-i));
 s.records.push(make(9000,'2026-06-01',Date.UTC(2026,5,1)));
 const normalized=e.normalizeState(s,now,{name:'Asia/Seoul',offsetMinutes:540});
 assert.equal(normalized.records.length,1500);assert.equal(normalized.records[0].timezone.name,'UTC');assert.equal(normalized.records[0].note.length,200);
});
test('native storage migration deletes the old copy only after successful durable copying',async()=>{
 const {migrationStorage}=require('../src/domain/migration');let modern=null,old=JSON.stringify(base()),fail=true;
 const primary={getItem:async()=>modern,setItem:async(_k,v)=>{if(fail)throw Error('disk');modern=v;},removeItem:async()=>{modern=null;}};
 const legacy={getItem:async()=>old,setItem:async(_k,v)=>{old=v;},removeItem:async()=>{old=null;}};
 const adapter=migrationStorage(primary,legacy);
 await assert.rejects(adapter.getItem('data'));assert.ok(old);assert.equal(modern,null);
 fail=false;assert.equal(await adapter.getItem('data'),modern);assert.equal(old,null);
});
test('20-plan capacity, course bounds and all-or-nothing imports remain enforced',()=>{
 let s=base();for(let i=0;i<20;i++)s=act(s,'addGroup',group('cap_'+i,'药'+i));
 assert.throws(()=>act(s,'addGroup',group('overflow','额外药')));
 const p=s.plans[0];s=act(s,'updatePlan',{id:p.id,startDate:'2026-10-10',endDate:'2026-10-12'});
 assert.throws(()=>act(s,'markGroup',{planIds:[p.id],time:'09:00',date:'2026-10-09',status:'taken'}));
 assert.throws(()=>act(s,'updatePlan',{id:p.id,startDate:'2026-10-12',endDate:'2026-10-10'}));
});
