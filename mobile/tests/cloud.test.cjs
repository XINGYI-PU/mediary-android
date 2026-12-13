const {test}=require('node:test');
const assert=require('node:assert/strict');
const {makeCloudRepository}=require('../src/domain/cloud');
const {cloudConfig}=require('../src/domain/cloud-config');
const {createState}=require('../src/domain/engine');
function fixture(){
 let snapshot={state:null,revision:0,receipts:[]},lost=false,offline=false,conflict=false,requests=0;
 const transport={
  async read(){if(offline)throw Error('Offline');return structuredClone(snapshot);},
  async commit(input){if(conflict){conflict=false;return {...snapshot,conflict:true};}snapshot={state:input.state,revision:snapshot.revision+1,receipts:[...snapshot.receipts,input.requestId]};if(lost){lost=false;throw Error('Acknowledgement lost');}return structuredClone(snapshot);},
 };
 let nextId=0;
 return {repo:makeCloudRepository(transport,{requestId:()=>`request-${++requests}`,makeId:()=>`plan-${++nextId}`,zone:()=>({offsetMinutes:480}),now:()=>Date.now()}),get snapshot(){return snapshot;},set lost(value){lost=value;},set offline(value){offline=value;},set conflict(value){conflict=value;},get requests(){return requests;}};
}
test('cloud starts empty; user and guest repositories have no shared storage',async()=>{
 const a=fixture(),b=fixture();await a.repo.mutate('consent');await a.repo.mutate('addGroup',{requestId:'long-request-01',time:'09:00',medicines:[{name:'Account A',dose:'1'}]});
 assert.equal((await a.repo.load()).plans.length,1);assert.equal((await b.repo.load()).plans.length,0);assert.equal(b.snapshot.state,null);
});
test('cloud lost acknowledgement is replayed once, including clear',async()=>{
 const f=fixture();await f.repo.mutate('consent');f.lost=true;
 const input={requestId:'long-request-01',time:'09:00',medicines:[{name:'Test',dose:'1'}]};
 await assert.rejects(f.repo.mutate('addGroup',input));const revision=f.snapshot.revision;
 assert.equal((await f.repo.mutate('addGroup',input)).plans.length,1);assert.equal(f.snapshot.revision,revision);
 f.lost=true;await assert.rejects(f.repo.mutate('clear'));assert.equal((await f.repo.mutate('clear')).consent,false);assert.equal(f.snapshot.revision,revision+1);
});
test('offline cloud mutation cannot report saved or fall back to local state',async()=>{
 const f=fixture();f.offline=true;await assert.rejects(f.repo.mutate('consent'));
 await assert.rejects(f.repo.mutate('language',{value:'en'}),e=>e.rejected===true);
 assert.equal(f.snapshot.state,null);f.offline=false;await f.repo.mutate('consent');assert.equal(f.requests,1);
});
test('cloud refresh confirms a lost acknowledgement, and explicit retry resumes the original action',async()=>{
 const f=fixture();await f.repo.mutate('consent');f.lost=true;
 await assert.rejects(f.repo.mutate('language',{value:'en'}));await f.repo.load();await f.repo.mutate('language',{value:'ko'});assert.equal(f.snapshot.state.languagePreference,'ko');
 f.offline=true;await assert.rejects(f.repo.mutate('language',{value:'en'}));f.offline=false;
 assert.equal((await f.repo.retryPending()).languagePreference,'en');await f.repo.mutate('language',{value:'zh'});assert.equal(f.snapshot.state.languagePreference,'zh');
});
test('cloud CAS conflict rejects overwrite and permits a fresh submission',async()=>{
 const f=fixture();await f.repo.mutate('consent');f.conflict=true;
 await assert.rejects(f.repo.mutate('language',{value:'en'}),e=>e.rejected===true);
 assert.equal(f.snapshot.state.languagePreference,'system');await f.repo.mutate('language',{value:'ko'});assert.equal(f.snapshot.state.languagePreference,'ko');
});
test('cloud corruption is rejected, with no automatic data reset',async()=>{
 const repo=makeCloudRepository({read:async()=>({state:{schemaVersion:999},revision:1,receipts:[]}),commit:async()=>{throw Error('Must not write');}},{requestId:()=>'',zone:()=>({offsetMinutes:480})});
 await assert.rejects(repo.load());await assert.rejects(repo.mutate('consent'));
});
test('cloud configuration permits public keys and HTTPS, blocks secret keys and public HTTP',()=>{
 const jwt=role=>'e30.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.signature';
 assert.ok(cloudConfig().error);assert.equal(cloudConfig('https://example.supabase.co','sb_publishable_example').error,'');
 assert.equal(cloudConfig('http://127.0.0.1:56321',jwt('anon'),true).error,'');
 assert.ok(cloudConfig('http://127.0.0.1:56321',jwt('anon')).error);assert.ok(cloudConfig('http://example.com',jwt('anon'),true).error);
 assert.ok(cloudConfig('https://example.com',jwt('service_role')).error);assert.ok(cloudConfig('https://example.com','sb_secret_key').error);
 assert.ok(cloudConfig('https://user:password@example.com',jwt('anon')).error);
});
