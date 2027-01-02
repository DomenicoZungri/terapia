alter table terapia_private.phones drop constraint phones_pkey,
 add column device_id uuid default gen_random_uuid() primary key,
 add column label text not null default 'Telefono principale' check(length(label) between 1 and 60),
 add column subscription jsonb,
 add column linked_at timestamptz not null default now();
create unique index phone_names on terapia_private.phones(owner,lower(label));
update terapia_private.phones f set subscription=d.subscription from public.devices d where d.id=f.owner;
delete from public.devices d using terapia_private.phones f where f.owner=d.id;

drop function public.link_phone(text);
create function public.manage_phones(code text default null, device_name text default null, remove_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare patient uuid;
begin
 select owner into strict patient from public.plans where auth.uid() in(viewer,family2);
 if remove_id is not null then
   delete from terapia_private.phones where device_id=remove_id and owner=patient;
 elsif code is not null then
   if code !~ '^[0-9a-f]{24}$' then raise exception 'invalid code'; end if;
   insert into terapia_private.phones(owner,digest,label) values(patient,code,btrim(device_name));
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',device_id,'name',label,'alerts',subscription is not null) order by linked_at) from terapia_private.phones where owner=patient),'[]'::jsonb);
end $$;
revoke all on function public.manage_phones(text,text,uuid) from public,anon;
grant execute on function public.manage_phones(text,text,uuid) to authenticated;

create or replace function public.phone_agenda(secret text, action text default 'read', payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f terapia_private.phones%rowtype;
begin
 if length(secret)<>64 then return null; end if;
 select * into f from terapia_private.phones where digest=left(encode(sha256(convert_to(secret,'UTF8')),'hex'),24) for update;
 if not found then return null; end if;
 if action='forget' then
 delete from terapia_private.phones where device_id=f.device_id;
 return null;
 elsif action='subscribe' then
 if nullif(payload->>'endpoint','') is null or length(payload::text)>8192 then raise exception 'invalid subscription'; end if;
 update terapia_private.phones set subscription=payload where device_id=f.device_id returning * into f;
 elsif action='unsubscribe' then
 update terapia_private.phones set subscription=null where device_id=f.device_id returning * into f;
 end if;
 return (select jsonb_build_object('data',data,'version',version,'key',(select public_key from public.push_info),'deviceName',f.label,'alerts',f.subscription is not null) from public.plans where owner=f.owner);
end $$;

create function public.reminder_targets(recipient uuid)
returns table(target uuid,subscription jsonb) language sql stable security definer set search_path='' as $$
 select id,subscription from public.devices where id=recipient
 union all
 select device_id,subscription from terapia_private.phones where owner=recipient and subscription is not null
$$;
revoke all on function public.reminder_targets(uuid) from public,anon,authenticated;
grant execute on function public.reminder_targets(uuid) to service_role;
select cron.alter_job(jobid,command:=replace(command,'where exists(select from public.devices)','where (exists(select from public.devices) or exists(select from terapia_private.phones where subscription is not null))')) from cron.job where jobname='terapia-reminders';
