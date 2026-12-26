begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  v1 uuid; v2 uuid;
begin
  insert into public.households(id) values (a), (b);
  insert into auth.users(id,email,raw_user_meta_data)
  values (ua,ua::text||'@example.invalid','{}'), (ub,ub::text||'@example.invalid','{}');
  insert into public.household_members(household_id,user_id,role)
  values (a,ua,'createur'), (b,ub,'createur');
  perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text,true);
  perform set_config('role','authenticated',true);
  insert into public.liste_cuisine(household_id,contenu) values(a,'{}') returning revision into v1;
  update public.liste_cuisine set contenu='{"extras":{}}' where household_id=a and revision=v1 returning revision into v2;
  if v2 is null or v2=v1 then raise exception 'Révision inchangée'; end if;
  update public.liste_cuisine set contenu='{}' where household_id=a and revision=v1;
  if found then raise exception 'Écrasement concurrent'; end if;
  perform set_config('request.jwt.claims',json_build_object('sub',ub,'role','authenticated')::text,true);
  if exists(select 1 from public.liste_cuisine where household_id=a) then raise exception 'Lecture hors foyer'; end if;
  update public.liste_cuisine set contenu='{}' where household_id=a;
  if found then raise exception 'Écriture hors foyer'; end if;
  perform set_config('role','postgres',true);
end;
$$;
rollback;
