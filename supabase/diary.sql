create table terapia_private.diary(
 patient uuid references public.plans(owner) on delete cascade,
 entry_day date not null,
 answers jsonb not null default '{}',
 changed timestamptz not null default now(),
 primary key(patient,entry_day)
);
alter table terapia_private.diary enable row level security;
revoke all on terapia_private.diary from public, anon, authenticated;

create function public.patient_diary(entry_date date, secret text default null,
 field_name text default null, answer text default null, previous text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 subject uuid;
 patient_mode boolean;
 local_day date := (now() at time zone 'Europe/Rome')::date;
 current_entry terapia_private.diary%rowtype;
begin
 if secret is not null then
  if length(secret)<>64 then raise insufficient_privilege; end if;
  select owner,true into subject,patient_mode from terapia_private.phones
   where digest=left(encode(sha256(convert_to(secret,'UTF8')),'hex'),24) for share;
 else
  select owner,owner=auth.uid() into subject,patient_mode from public.plans
   where auth.uid() in (owner,viewer,family2);
 end if;
 if subject is null or entry_date is null or entry_date>local_day or (patient_mode and entry_date<>local_day) then raise insufficient_privilege; end if;
 if field_name is not null then
  if not patient_mode then raise insufficient_privilege; end if;
  if answer is null or not (
    (field_name in ('sleep','walk','mood') and answer in ('Bene','Così così','Male')) or
    (field_name='tremor' and answer in ('Nessuno','Poco','Molto')) or
    (field_name='dizzy' and answer in ('Sì','No')) or
    (field_name='text' and length(answer)<=2000)
  ) then raise exception 'invalid answer'; end if;
  insert into terapia_private.diary(patient,entry_day) values(subject,entry_date) on conflict do nothing;
  select * into current_entry from terapia_private.diary where patient=subject and entry_day=entry_date for update;
  if (current_entry.answers->>field_name) is distinct from previous and (current_entry.answers->>field_name) is distinct from answer then
   return jsonb_build_object('conflict',true,'answers',current_entry.answers,'changed',current_entry.changed);
  end if;
  update terapia_private.diary set answers=jsonb_set(answers,array[field_name],to_jsonb(answer)),changed=clock_timestamp()
  where patient=subject and entry_day=entry_date returning * into current_entry;
 else
  select * into current_entry from terapia_private.diary where patient=subject and entry_day=entry_date;
 end if;
 return jsonb_build_object('answers',coalesce(current_entry.answers,'{}'::jsonb),'changed',current_entry.changed);
end $$;
revoke all on function public.patient_diary(date,text,text,text,text) from public;
grant execute on function public.patient_diary(date,text,text,text,text) to anon,authenticated;
