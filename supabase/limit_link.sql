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
 return (select jsonb_build_object('data',jsonb_build_object('plan',data->'plan','draft',data->'draft','photos',data->'photos','webPhotos',data->'webPhotos','notes','{}'::jsonb,'logs',coalesce((select jsonb_object_agg(k,v) from jsonb_each(data->'logs') l(k,v) where left(k,10)=to_char(now() at time zone 'Europe/Rome','YYYY-MM-DD')),'{}'::jsonb)),'version',version,'key',(select public_key from public.push_info),'deviceName',f.label,'alerts',f.subscription is not null) from public.plans where owner=f.owner);
end $$;



