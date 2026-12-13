const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const {createState}=require('../src/domain/engine');
test('PostgreSQL migration enforces RLS, authenticated CAS, bounded writes and idempotent replay',async()=>{
 const db=new PGlite();
 const a=randomUUID(),b=randomUUID(),first=randomUUID();
 try{
  // Test-only substitutes for the Auth-managed schema and Data API roles.
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
  await db.query('insert into auth.users values ($1),($2)',[a,b]);
  await db.exec(readFileSync(require.resolve('../backend/supabase/migrations/20261013000100_mediary_modes.sql'),'utf8'));
  async function asUser(id,operation){
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role authenticated');try{return await operation();}finally{await db.exec('reset role');}
  }
  async function commit(owner,revision,id,state){const {rows}=await db.query('select public.mediary_commit($1,$2,$3,$4::jsonb) as result',[owner,revision,id,JSON.stringify(state)]);return rows[0].result;}
  const state={...createState({offsetMinutes:480}),consent:true};
  const saved=await asUser(a,()=>commit(a,0,first,state));assert.equal(saved.revision,1);
  assert.equal((await asUser(b,()=>db.query('select * from public.mediary_states'))).rows.length,0);
  await assert.rejects(asUser(b,()=>commit(a,1,randomUUID(),state)),/Not authorized/);
  await assert.rejects(asUser(a,()=>db.query('update public.mediary_states set state=$1::jsonb',[JSON.stringify(state)])),/permission denied/);
  await assert.rejects(asUser(a,()=>db.query('insert into public.mediary_states(user_id) values ($1)',[b])),/permission denied/);
  const other=await asUser(b,()=>commit(b,0,randomUUID(),{...state,languagePreference:'ko'}));assert.equal(other.revision,1);
  const conflict=await asUser(a,()=>commit(a,0,randomUUID(),{...state,languagePreference:'en'}));assert.equal(conflict.conflict,true);assert.equal(conflict.state.languagePreference,'system');
  const replay=await asUser(a,()=>commit(a,0,first,{...state,languagePreference:'en'}));assert.equal(replay.revision,1);assert.equal(replay.state.languagePreference,'system');
  await assert.rejects(asUser(a,()=>commit(a,1,randomUUID(),{})),/bounded_state/);
  await assert.rejects(asUser(a,()=>commit(a,1,randomUUID(),{...state,plans:Array(21).fill({})})),/bounded_state/);
  assert.equal((await asUser(a,()=>db.query('select revision from public.mediary_states'))).rows[0].revision,1);
  await db.exec('set role anon');await assert.rejects(db.query('select * from public.mediary_states'),/permission denied/);await assert.rejects(commit(a,1,randomUUID(),state),/permission denied/);await db.exec('reset role');
  await asUser(a,()=>commit(a,1,randomUUID(),{...createState({offsetMinutes:480}),languagePreference:'en'}));assert.equal((await asUser(b,()=>db.query('select state from public.mediary_states'))).rows[0].state.languagePreference,'ko');
  // Hard account deletion cascades only its own state; stale JWTs cannot recreate it.
  await db.query('delete from auth.users where id=$1',[a]);
  assert.equal((await db.query('select * from public.mediary_states where user_id=$1',[a])).rows.length,0);
  assert.equal((await asUser(b,()=>db.query('select state from public.mediary_states'))).rows[0].state.languagePreference,'ko');
  await assert.rejects(asUser(a,()=>commit(a,0,randomUUID(),state)),/foreign key/);
 }finally{await db.close();}
});
