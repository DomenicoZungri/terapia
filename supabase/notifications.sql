create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault;
select vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'terapia_scheduler');
create table public.push_info(id boolean primary key check(id), public_key text not null);
alter table public.push_info enable row level security;
revoke all on public.push_info from public,anon,authenticated;
grant select on public.push_info to authenticated;
grant select on public.push_info to service_role;
create policy read_key on public.push_info for select to authenticated using(true);
create function public.reminder_credentials(ticket text, pub text default null, priv text default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
if ticket is null or not exists(select from vault.decrypted_secrets where name='terapia_scheduler' and decrypted_secret=ticket) then return null; end if;
if pub is not null and priv is not null and not exists(select from public.push_info) then
 perform vault.create_secret(priv,'terapia_vapid');
 insert into public.push_info values(true,pub);
end if;
return jsonb_build_object('publicKey',(select public_key from public.push_info),'privateKey',(select decrypted_secret from vault.decrypted_secrets where name='terapia_vapid'));
end $$;
revoke execute on function public.reminder_credentials(text,text,text) from public,anon,authenticated;
grant execute on function public.reminder_credentials(text,text,text) to service_role;
select cron.schedule('terapia-reminders','* * * * *',$job$
select net.http_post(url:='https://jxzdfdkmdefekhraucvl.supabase.co/functions/v1/terapia-reminders',headers:=jsonb_build_object('x-schedule',(select decrypted_secret from vault.decrypted_secrets where name='terapia_scheduler')),body:='{}'::jsonb,timeout_milliseconds:=15000) where exists(select from public.devices) and exists(select from public.plans where jsonb_array_length(data->'plan')>0)
$job$);
select cron.schedule('terapia-cleanup','15 2 * * *',$job$delete from public.sent where created_at<now()-interval '7 days'$job$);
