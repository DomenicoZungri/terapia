begin;
do $$declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); t text; dev uuid;begin
insert into auth.users(id) values(a),(b);
insert into public.plans(owner,viewer) values(a,b);
perform set_config('request.jwt.claim.sub',b::text,true);
set local role authenticated;
for i in 1..5 loop
t:=repeat(i::text,64);
perform public.manage_phones(left(encode(sha256(convert_to(t,'UTF8')),'hex'),24),'Test '||i);
if public.phone_agenda(t,'subscribe',jsonb_build_object('endpoint','https://example.invalid/'||i)) is null then raise exception 'pair';end if;
end loop;
dev:=(public.manage_phones()->2->>'id')::uuid;
perform public.manage_phones(remove_id=>dev);
if public.phone_agenda(repeat('3',64)) is not null or jsonb_array_length(public.manage_phones())<>4 then raise exception 'revoke';end if;
perform public.phone_agenda(repeat('2',64),'unsubscribe');
reset role;
if (select count(*) from public.reminder_targets(a))<>3 then raise exception 'push';end if;
set local role anon;
perform public.phone_agenda(repeat('4',64),'forget');
if public.phone_agenda(repeat('4',64)) is not null or public.phone_agenda(repeat('5',64)) is null then raise exception 'forget';end if;
reset role;end$$;select 'ok' as tests;rollback;
