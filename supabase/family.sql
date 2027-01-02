alter table public.plans add column family2 uuid unique references auth.users on delete set null,
 add check(family2<>owner and family2<>viewer);
alter policy family on public.plans using ((select auth.uid()) in (owner,viewer,family2));
alter policy personal on public.plans using ((select auth.uid()) in (viewer,family2)) with check ((select auth.uid()) in (viewer,family2));

create schema if not exists terapia_private;
revoke all on schema terapia_private from public,anon,authenticated;
create table terapia_private.phones(
 owner uuid primary key references public.plans(owner) on delete cascade,
 digest text unique not null
);
alter table terapia_private.phones enable row level security;

-- A family account approves the digest shown on the patient's device.
-- The full random credential stays on that device.
create function public.link_phone(code text) returns boolean language plpgsql security definer set search_path='' as $$
declare patient uuid;
begin
 select owner into strict patient from public.plans where auth.uid() in (viewer,family2);
 if code is null then
  delete from terapia_private.phones where owner=patient;
 else
  if code !~ '^[0-9a-f]{24}$' then raise exception 'invalid code'; end if;
  insert into terapia_private.phones(owner,digest) values(patient,code)
   on conflict(owner) do update set digest=excluded.digest;
 end if;
 delete from public.devices where id=patient;
 return true;
end $$;
revoke all on function public.link_phone(text) from public,anon;
grant execute on function public.link_phone(text) to authenticated;

create function public.phone_agenda(secret text, action text default 'read', payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare patient uuid;
begin
 if length(secret)<>64 then return null; end if;
 select owner into patient from terapia_private.phones where digest=left(encode(sha256(convert_to(secret,'UTF8')),'hex'),24) for share;
 if patient is null then return null; end if;
 if action='subscribe' then
 insert into public.devices(id,subscription) values(patient,payload) on conflict(id) do update set subscription=excluded.subscription;
 elsif action='unsubscribe' then delete from public.devices where id=patient;
 end if;
 return (select jsonb_build_object('data',data,'version',version,'key',(select public_key from public.push_info)) from public.plans where owner=patient);
end $$;
revoke all on function public.phone_agenda(text,text,jsonb) from public;
grant execute on function public.phone_agenda(text,text,jsonb) to anon,authenticated;
