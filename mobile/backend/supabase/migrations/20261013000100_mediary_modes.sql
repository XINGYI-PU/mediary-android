-- One atomic domain snapshot per authenticated account. No guest data is uploaded.
-- Table writes go through the CAS function; direct client writes are revoked.
create table public.mediary_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb,
  revision integer not null default 0 check (revision >= 0),
  receipts jsonb not null default '[]'::jsonb check (jsonb_typeof(receipts) = 'array' and jsonb_array_length(receipts) <= 100),
  updated_at timestamptz not null default now(),
  constraint bounded_state check (state is null or (
    jsonb_typeof(state) = 'object' and octet_length(state::text) <= 2097152
    and state->>'schemaVersion' = '1'
    and jsonb_typeof(state->'plans') = 'array' and jsonb_array_length(state->'plans') <= 20
    and jsonb_typeof(state->'records') = 'array' and jsonb_array_length(state->'records') <= 1500
    and jsonb_typeof(state->'consent') = 'boolean'
    and jsonb_typeof(state->'remindersEnabled') = 'boolean'
    and state->>'languagePreference' in ('system','zh','en','ko')
    and jsonb_typeof(state->'groupReceipts') = 'array' and jsonb_array_length(state->'groupReceipts') <= 50
    and jsonb_typeof(state->'slotReceipts') = 'array' and jsonb_array_length(state->'slotReceipts') <= 50
    and jsonb_typeof(state->'importReceipts') = 'array' and jsonb_array_length(state->'importReceipts') <= 50
  ) is true)
);
alter table public.mediary_states enable row level security;
revoke all on public.mediary_states from public, anon, authenticated;
grant select on public.mediary_states to authenticated;
create policy own_state_read on public.mediary_states for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.mediary_commit(p_user_id uuid, p_expected_revision integer, p_request_id uuid, p_state jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_row public.mediary_states%rowtype;
  next_receipts jsonb;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 or p_request_id is null or p_state is null then
    raise exception 'Invalid commit' using errcode = '22023';
  end if;
  insert into public.mediary_states(user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select * into current_row from public.mediary_states where user_id = auth.uid() for update;
  if current_row.receipts ? p_request_id::text then
    return jsonb_build_object('state',current_row.state,'revision',current_row.revision,'receipts',current_row.receipts);
  end if;
  if current_row.revision <> p_expected_revision then
    return jsonb_build_object('conflict',true,'state',current_row.state,'revision',current_row.revision,'receipts',current_row.receipts);
  end if;
  select coalesce(jsonb_agg(value order by ordinality), '[]'::jsonb) into next_receipts
    from jsonb_array_elements(current_row.receipts || jsonb_build_array(p_request_id::text)) with ordinality
    where ordinality > greatest(jsonb_array_length(current_row.receipts) + 1 - 100, 0);
  update public.mediary_states set state=p_state,revision=revision+1,receipts=next_receipts,updated_at=now()
    where user_id=auth.uid() returning * into current_row;
  return jsonb_build_object('state',current_row.state,'revision',current_row.revision,'receipts',current_row.receipts);
end;
$$;
revoke all on function public.mediary_commit(uuid,integer,uuid,jsonb) from public,anon;
grant execute on function public.mediary_commit(uuid,integer,uuid,jsonb) to authenticated;
