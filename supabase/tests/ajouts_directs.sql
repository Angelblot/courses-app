begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  pa uuid := gen_random_uuid(); pb uuid := gen_random_uuid();
  jeton text := 'jeton-de-test'; h text; r jsonb; c jsonb; v1 uuid; v2 uuid;
begin
  h := encode(sha256(convert_to(jeton,'UTF8')),'hex');
  insert into public.households(id) values (a), (b);
  insert into auth.users(id,email,raw_user_meta_data)
  values (ua,ua::text||'@example.invalid','{}'), (ub,ub::text||'@example.invalid','{}');
  insert into public.household_members(household_id,user_id,role)
  values (a,ua,'createur'), (b,ub,'createur');
  insert into public.products(id,user_id,household_id,name) values (pa,ua,a,'Lait'), (pb,ub,b,'Beurre');

  perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text,true);
  perform set_config('role','authenticated',true);
  begin
    perform public.enregistrer_jeton_ajout(h,b);
    raise exception 'Jeton accepté pour un autre foyer';
  exception when insufficient_privilege then null; end;
  perform public.enregistrer_jeton_ajout(h,a);
  perform public.enregistrer_jeton_ajout(h,a);
  begin
    perform 1 from private.jetons_ajout;
    raise exception 'Jetons lisibles';
  exception when insufficient_privilege then null; end;

  -- Un autre compte ne peut ni détourner ni retirer ce jeton.
  perform set_config('request.jwt.claims', json_build_object('sub',ub,'role','authenticated')::text,true);
  begin
    perform public.enregistrer_jeton_ajout(h,b);
    raise exception 'Jeton détourné';
  exception when insufficient_privilege then null; end;
  perform public.retirer_jeton_ajout(h);

  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  perform set_config('role','anon',true);
  begin
    perform public.recevoir_ajouts('faux','[]');
    raise exception 'Faux jeton accepté';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.liste_cuisine;
    raise exception 'Liste lisible sans session';
  exception when insufficient_privilege then null; end;

  r := public.recevoir_ajouts(jeton, jsonb_build_array(
    jsonb_build_object('id','R1','name','Lait','quantity',2,'source','widget','productID',pa),
    jsonb_build_object('id','R2','name',' Piles ','quantity',1,'source','siri'),
    jsonb_build_object('id','R3','name','Beurre','quantity',1,'source','siri','productID',pb),
    jsonb_build_object('id','R4','name','','quantity',1,'source','siri'),
    jsonb_build_object('id','R5','name','Sel','quantity',0,'source','siri')));
  if r <> '["R1","R2","R3"]' then raise exception 'Reçus inattendus : %', r; end if;

  perform set_config('role','postgres',true);
  select contenu,revision into c,v1 from public.liste_cuisine where household_id=a;
  if c->'quotidien'->>pa::text <> 'needed' or (c->'quotidienQty'->>pa::text)::int <> 2
    or c->'extras'->'siri-R2'->>'name' <> 'Piles' then raise exception 'Ajout absent : %', c; end if;
  -- Le produit d'un autre foyer ne passe pas : il devient un simple nom.
  if c->'quotidien' ? pb::text or not c->'extras' ? 'siri-R3' then raise exception 'Produit hors foyer'; end if;
  if exists(select 1 from public.liste_cuisine where household_id=b) then raise exception 'Écriture hors foyer'; end if;

  -- Retiré du foyer depuis, un ajout renvoyé ne revient pas.
  update public.liste_cuisine set contenu = contenu #- '{extras,siri-R2}' where household_id=a returning revision into v1;
  perform set_config('role','anon',true);
  r := public.recevoir_ajouts(jeton,'[{"id":"R2","name":"Piles","quantity":1,"source":"siri"}]');
  perform set_config('role','postgres',true);
  select contenu,revision into c,v2 from public.liste_cuisine where household_id=a;
  if r <> '["R2"]' or v1 <> v2 or c->'extras' ? 'siri-R2' then raise exception 'Renvoi appliqué deux fois'; end if;

  -- Quitter le foyer coupe l'accès sans autre geste.
  delete from public.household_members where user_id=ua;
  perform set_config('role','anon',true);
  begin
    perform public.recevoir_ajouts(jeton,'[]');
    raise exception 'Ancien membre accepté';
  exception when insufficient_privilege then null; end;
  perform set_config('role','postgres',true);
end;
$$;
rollback;
