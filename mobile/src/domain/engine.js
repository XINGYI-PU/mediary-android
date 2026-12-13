const d = require('./shared');
const KEY = 'mediary-data-v1';
const DAY = 86400000;
function createState(zone=d.deviceTimezone()) {
  return {schemaVersion:1,plans:[],records:[],timezone:zone,consent:false,languagePreference:'system',remindersEnabled:false,groupReceipts:[],slotReceipts:[],importReceipts:[]};
}
function normalizeState(raw,now=Date.now(),zone=d.deviceTimezone()) {
  if(!raw)return createState(zone);
  if(raw.schemaVersion!==1 || !Array.isArray(raw.plans) || raw.plans.length>20 || !Array.isArray(raw.records))throw Error('本机数据读取失败，请重试');
  const state={...createState(zone),...raw,timezone:d.validateTimezone(zone)};
  const ids=new Set();
  state.plans=raw.plans.map(p=>{
    if(typeof p.id!=='string' || !p.id || ids.has(p.id) || typeof p.active!=='boolean')throw Error('本机数据读取失败，请重试');
    ids.add(p.id);return {...d.validatePlan(p),id:p.id,active:p.active};
  });
  const recordIds=new Set();
  state.records=raw.records.map(r=>{
    if(!r || !d.validDate(r.date) || !/^\d\d:\d\d$/.test(r.time) || !['taken','skipped'].includes(r.status) || typeof r.name!=='string' || typeof r.dose!=='string' || !Number.isFinite(r.recordedAt) || r.id!==d.recordId(r.planId,r.date,r.time) || recordIds.has(r.id))throw Error('本机数据读取失败，请重试');
    recordIds.add(r.id);return {...r,note:r.note||''};
  }).filter(r=>r.date>=d.dateKey(now-89*DAY,zone)).sort((a,b)=>b.recordedAt-a.recordedAt).slice(0,1500);
  if(!['system','zh','en','ko'].includes(state.languagePreference) || typeof state.consent!=='boolean' || typeof state.remindersEnabled!=='boolean')throw Error('本机数据读取失败，请重试');
  for(const key of ['groupReceipts','slotReceipts','importReceipts']) {
    if(!Array.isArray(state[key]) || state[key].some(r=>!r || typeof r.id!=='string' || typeof r.fingerprint!=='string'))throw Error('本机数据读取失败，请重试');
    state[key]=state[key].slice(-50);
  }
  return state;
}
const signature=p=>JSON.stringify([p.name,p.dose,p.times,p.startDate||'',p.endDate||'']);
function receipt(state,key,id,fingerprint,message) {
  if(typeof id!=='string' || id.length<12 || id.length>100)throw Error('保存内容已变化，请重新确认');
  const old=state[key].find(r=>r.id===id);
  if(old && old.fingerprint!==fingerprint)throw Error(message);
  return !!old;
}
function applyAction(current,action,input={},now=Date.now(),makeId=()=>String(now)+'_'+Math.random().toString(36).slice(2)) {
  const state=JSON.parse(JSON.stringify(current));
  if(!state.consent && !['consent','language','clear'].includes(action))throw Error('请先阅读并同意数据说明');
  if(action==='consent')state.consent=true;
  else if(action==='language'){if(!['system','zh','en','ko'].includes(input.value))throw Error('无效语言');state.languagePreference=input.value;}
  else if(action==='reminders'){state.remindersEnabled=input.enabled===true;}
  else if(action==='addGroup' || action==='importPlans') {
    const plans=action==='addGroup'?d.validateGroup(input):input.plans?.map(p=>{if(p.confirmed!==true||p.dailyFixed!==true)throw Error('请逐项确认每日固定计划');return d.validatePlan(p);});
    if(!plans || !plans.length || plans.length>20)throw Error('请逐项确认后再导入');
    const key=action==='addGroup'?'groupReceipts':'importReceipts',id=input.requestId||input.importId,fp=JSON.stringify(plans);
    if(receipt(state,key,id,fp,'导入内容已变化，请重新核对'))return state;
    if(state.plans.length+plans.length>20)throw Error('最多保存20个计划');
    const seen=new Set(state.plans.map(signature));
    for(const p of plans){if(seen.has(signature(p)))throw Error('包含重复计划，请核对后再导入');seen.add(signature(p));}
    state.plans.push(...plans.map(p=>({...p,id:makeId(),active:true})));
    state[key]=state[key].concat({id,fingerprint:fp}).slice(-50);
  } else if(action==='updateSlot' || action==='deleteSlot') {
    const fp=JSON.stringify({action,input});
    if(receipt(state,'slotReceipts',input.requestId,fp,'保存内容已变化，请重新确认'))return state;
    const mutation=d.prepareSlotMutation(state.plans,input,action);
    state.plans=mutation.plans.map(p=>p.id?p:{...p,id:makeId()});
    state.slotReceipts=state.slotReceipts.concat({id:input.requestId,fingerprint:fp}).slice(-50);
  } else if(action==='updatePlan') {
    const plan=state.plans.find(p=>p.id===input.id);if(!plan)throw Error('计划不存在，请刷新后重试');
    const updated={...plan,...d.validatePlan({...plan,...input})};
    if(input.expectedPlan && JSON.stringify(d.planSnapshot(plan))!==JSON.stringify(d.planSnapshot(input.expectedPlan))){
      if(JSON.stringify(d.planSnapshot(plan))===JSON.stringify(d.planSnapshot(updated)))return state;
      throw Error('本时段计划已变化，请刷新后重试');
    }
    Object.assign(plan,updated);
  } else if(action==='deletePlan'){
    if(!state.plans.some(p=>p.id===input.id))throw Error('计划不存在，请刷新后重试');
    state.plans=state.plans.filter(p=>p.id!==input.id);
  } else if(action==='setActive'){
    const p=state.plans.find(p=>p.id===input.id);if(!p)throw Error('计划不存在');
    if(typeof input.active!=='boolean' || typeof input.expectedActive!=='boolean')throw Error('本时段计划已变化，请刷新后重试');
    if(p.active===input.active)return state;
    if(p.active!==input.expectedActive)throw Error('本时段计划已变化，请刷新后重试');
    p.active=input.active;
  } else if(action==='toggle'){
    const p=state.plans.find(p=>p.id===input.id);if(!p)throw Error('计划不存在');
    p.active=!p.active;
  } else if(action==='markGroup')d.markGroup(state,input,now);
  else if(action==='mark')d.mark(state,input,now);
  else if(action==='clear')return {...createState(state.timezone),languagePreference:state.languagePreference};
  else throw Error('不支持的操作');
  return state;
}
function makeRepository(storage,options={}) {
  let tail=Promise.resolve();
  const serialize=fn=>{const next=tail.then(()=>options.lock?options.lock(fn):fn());tail=next.catch(()=>{});return next;};
  async function read(){const text=await storage.getItem(KEY);return normalizeState(text?JSON.parse(text):null,options.now?.()??Date.now(),options.zone?.()??d.deviceTimezone());}
  return {
    load:()=>serialize(read),
    mutate:(action,input)=>serialize(async()=>{
      const state=await read();let draft;
      try{draft=applyAction(state,action,input,options.now?.()??Date.now(),options.makeId);}catch(error){error.rejected=true;throw error;}
      // Commit is acknowledged only after durable storage succeeds. Unknown writes retry the same receipt.
      await storage.setItem(KEY,JSON.stringify(draft));return draft;
    }),
  };
}
function timeSlots(rows){const slots=new Map();for(const p of rows){if(!slots.has(p.time))slots.set(p.time,{time:p.time,medicines:[]});slots.get(p.time).medicines.push(p);}return [...slots.values()].sort((a,b)=>a.time.localeCompare(b.time));}
function viewModel(state,now=Date.now()) {
  const date=d.dateKey(now,state.timezone),today=[],plans=[],other=[];
  for(const p of state.plans)for(const time of p.times){
    const r=state.records.find(r=>r.id===d.recordId(p.id,date,time));
    const row={...p,planId:p.id,time,date,status:r?.status||'',dueToday:d.inCourse(p,date)};
    if(p.active && d.inCourse(p,date))today.push(row);
    (p.active && (!p.endDate||p.endDate>=date)?plans:other).push(row);
  }
  const days=new Map();
  for(const r of state.records){if(!days.has(r.date))days.set(r.date,[]);days.get(r.date).push(r);}
  return {date,todaySlots:timeSlots(today),planSlots:timeSlots(plans),otherSlots:timeSlots(other),taken:today.filter(p=>p.status==='taken').length,skipped:today.filter(p=>p.status==='skipped').length,total:today.length,history:[...days].sort((a,b)=>b[0].localeCompare(a[0])).map(([date,rows])=>({date,slots:timeSlots(rows)}))};
}
function reminderJobs(state,now=Date.now(),limit=64,horizonDays=7) {
  const groups=new Map(),end=now+horizonDays*DAY,recorded=new Set(state.records.map(r=>r.id));
  for(const p of state.plans.filter(p=>p.active))for(const time of p.times){
    let cursor=now;
    for(let day=0;day<=horizonDays;day++){
      const dose=d.nextDose([{...p,times:[time]}],cursor,state.timezone);
      if(!dose || dose.dueAt>end)break;
      cursor=dose.dueAt+1;
      if(recorded.has(d.recordId(p.id,dose.date,time)))continue;
      if(!groups.has(dose.dueAt))groups.set(dose.dueAt,{dueAt:dose.dueAt,date:dose.date,time,medicines:[]});
      groups.get(dose.dueAt).medicines.push({id:p.id,name:p.name,dose:p.dose});
    }
  }
  return [...groups.values()].sort((a,b)=>a.dueAt-b.dueAt).slice(0,limit);
}
module.exports={KEY,createState,normalizeState,applyAction,makeRepository,viewModel,reminderJobs};
