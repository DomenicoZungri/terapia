begin;
create table public.plans(
 owner uuid primary key references auth.users on delete cascade,
 viewer uuid unique references auth.users on delete set null,
 version int not null default 0,
 data jsonb not null default '{"plan":[],"logs":{},"notes":{}}',
 check (owner<>viewer));
create table public.devices(id uuid primary key references auth.users on delete cascade,subscription jsonb not null);
create table public.sent(token text primary key, created_at timestamptz default now());
alter table public.plans enable row level security;
alter table public.devices enable row level security;
alter table public.sent enable row level security;
revoke all on public.plans,public.devices,public.sent from public,anon,authenticated;
grant select,update(data,version) on public.plans to authenticated;
grant select,insert,update,delete on public.devices to authenticated;
grant all on public.plans,public.devices,public.sent to service_role;
create policy family on public.plans for select to authenticated using((select auth.uid()) in (owner,viewer));
create policy personal on public.plans for update to authenticated using((select auth.uid())=owner) with check((select auth.uid())=owner);
create policy phone on public.devices for all to authenticated using((select auth.uid())=id) with check((select auth.uid())=id);
commit;
