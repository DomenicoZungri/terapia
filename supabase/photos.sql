create table terapia_private.photos (
 patient uuid references public.plans(owner) on delete cascade,
 label text not null check(length(label) between 1 and 200),
 ref uuid not null unique default gen_random_uuid(),
 jpeg text not null check(length(jpeg) between 40 and 350000 and left(jpeg,27)='data:image/jpeg;base64,/9j/'),
 primary key(patient,label)
);
alter table terapia_private.photos enable row level security;
create function public.save_package(label_in text, photo text, expected integer) returns boolean language plpgsql security definer set search_path='' as $$
declare patient_id uuid; refs jsonb; image_id uuid;
begin
 select owner,coalesce(data->'photos','{}'::jsonb) into strict patient_id,refs from public.plans where auth.uid() in(viewer,family2) and version=expected for update;
 if photo is null then
  delete from terapia_private.photos where patient=patient_id and label=label_in;
  refs:=refs-label_in;
 else
  insert into terapia_private.photos(patient,label,jpeg) values(patient_id,label_in,photo)
   on conflict on constraint photos_pkey do update set jpeg=excluded.jpeg,ref=excluded.ref returning ref into image_id;
  refs:=jsonb_set(refs,array[label_in],to_jsonb(image_id));
 end if;
 update public.plans set data=jsonb_set(data,'{photos}',refs),version=version+1 where owner=patient_id;
 return true;
end $$;
revoke all on function public.save_package(text,text,integer) from public,anon;
grant execute on function public.save_package(text,text,integer) to authenticated;
create function public.read_package(photo_id uuid, secret text default null) returns text language sql stable security definer set search_path='' as $$
select img.jpeg from terapia_private.photos img join public.plans p on img.patient=p.owner
where img.ref=photo_id and (auth.uid() in(p.owner,p.viewer,p.family2) or exists(select from terapia_private.phones f where f.owner=p.owner and length(secret)=64 and f.digest=left(encode(sha256(convert_to(secret,'UTF8')),'hex'),24)))
$$;
revoke all on function public.read_package(uuid,text) from public;
grant execute on function public.read_package(uuid,text) to anon,authenticated;
