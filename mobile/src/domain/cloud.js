const {normalizeState,applyAction}=require('./engine');

// A cloud repository never uses guest storage or a durable medication cache.
// Its transport is pinned to an account; server CAS prevents concurrent overwrite.
function makeCloudRepository(transport,options={}) {
  let tail=Promise.resolve(),pending=null;
  const serialize=fn=>{const next=tail.then(fn);tail=next.catch(()=>{});return next;};
  const normalize=raw=>normalizeState(raw,options.now?.()??Date.now(),options.zone?.());
  const load=()=>serialize(async()=>{
    const current=await transport.read(),state=normalize(current.state);
    if(pending && current.receipts?.includes(pending.id))pending=null;
    return state;
  });
  const mutate=(action,input)=>serialize(async()=>{
      const fingerprint=JSON.stringify([action,input??null]);
      if(pending && pending.fingerprint!==fingerprint)throw Object.assign(Error('请先重试未确认的云端保存'),{rejected:true});
      if(!pending)pending={fingerprint,id:options.requestId(),action,input:input===undefined?undefined:JSON.parse(JSON.stringify(input))};
      try {
        const current=await transport.read();
        if(current.receipts?.includes(pending.id)){pending=null;return normalize(current.state);}
        let draft;
        try{draft=applyAction(normalize(current.state),action,input,options.now?.()??Date.now(),options.makeId);}
        catch(error){error.rejected=true;throw error;}
        const committed=await transport.commit({state:draft,revision:current.revision,requestId:pending.id});
        if(committed.conflict)throw Object.assign(Error('云端数据已变化，请刷新后重试'),{rejected:true});
        const saved=normalize(committed.state);pending=null;return saved;
      } catch(error){if(error.rejected)pending=null;throw error;}
    });
  return {load,mutate,retryPending:()=>pending?mutate(pending.action,pending.input):load()};
}
module.exports={makeCloudRepository};
