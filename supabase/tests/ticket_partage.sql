begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  pa uuid := gen_random_uuid();
  jeton_a text := 'jeton-a'; jeton_b text := 'jeton-b';
  en_a text := json_build_object('sub',ua,'role','authenticated')::text;
  en_b text := json_build_object('sub',ub,'role','authenticated')::text;
  lait jsonb := '[{"cle":"lait","nom":"Lait","rayon":"pls","icone":"lait"}]';
  iso text := 'YYYY-MM-DD"T"HH24:MI:SS"Z"';
  -- L'heure du serveur, telle qu'elle est écrite dans une note.
  ici text := to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
  matin text := to_char((now() - interval '10 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
  midi text := to_char((now() - interval '6 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
  rev uuid; rev2 uuid; t jsonb; c jsonb; mauvaise text; n integer := 0;
begin
  insert into public.households(id) values (a), (b);
  insert into auth.users(id,email,raw_user_meta_data)
  values (ua,ua::text||'@example.invalid','{}'), (ub,ub::text||'@example.invalid','{}');
  insert into public.household_members(household_id,user_id,role)
  values (a,ua,'createur'), (b,ub,'createur');
  insert into public.products(id,user_id,household_id,name) values (pa,ua,a,'Café en grains');

  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',en_b,true);
  perform public.enregistrer_jeton_ajout(encode(sha256(convert_to(jeton_b,'UTF8')),'hex'),b);
  perform set_config('request.jwt.claims',en_a,true);
  perform public.enregistrer_jeton_ajout(encode(sha256(convert_to(jeton_a,'UTF8')),'hex'),a);
  if public.publier_ticket(a,gen_random_uuid(),lait) is distinct from false then raise exception 'Publication sans liste acceptée'; end if;
  insert into public.liste_cuisine(household_id,contenu) values (a,'{}') returning revision into rev;

  -- Avant toute publication : rien à lire, mais la révision est connue.
  perform set_config('role','anon',true);
  if public.lire_ticket(jeton_a) is distinct from jsonb_build_object('revision',rev,'aJour',false,'lignes','[]'::jsonb) then
    raise exception 'Ticket absent mal rendu : %', public.lire_ticket(jeton_a); end if;
  if public.lire_ticket(jeton_b) is distinct from '{"revision":null,"aJour":false,"lignes":[]}' then
    raise exception 'Liste absente mal rendue'; end if;

  -- Publication.
  perform set_config('role','authenticated',true);
  if public.publier_ticket(a,rev,lait) is not true then raise exception 'Publication refusée'; end if;
  if public.publier_ticket(a,gen_random_uuid(),'[]') is distinct from false then raise exception 'Révision périmée acceptée'; end if;
  if public.publier_ticket(a,null,'[]') is distinct from false then raise exception 'Révision absente acceptée'; end if;
  begin
    perform public.publier_ticket(a,rev,(select jsonb_agg(jsonb_build_object('cle',i::text,'nom','N'||i,'rayon','autre','icone','autre'))
      from generate_series(1,201) i));
    raise exception 'Plus de 200 lignes acceptées';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.publier_ticket(a,rev,jsonb_build_array(jsonb_build_object('cle','x','nom',repeat('x',65536),'rayon','autre','icone','autre')));
    raise exception 'Ticket trop lourd accepté';
  exception when invalid_parameter_value then null; end;
  foreach t in array array['{}'::jsonb,'null'::jsonb,'["lait"]'::jsonb,'[{"cle":"x","nom":12,"rayon":"pls","icone":"lait"}]'::jsonb,null] loop
    begin
      perform public.publier_ticket(a,rev,t);
      raise exception 'Ticket invalide accepté : %', t;
    exception when invalid_parameter_value then null; end;
  end loop;
  begin
    perform 1 from private.tickets;
    raise exception 'Table des tickets lisible';
  exception when insufficient_privilege then null; end;

  -- Un membre de B ne publie pas chez A, même avec la bonne révision.
  perform set_config('request.jwt.claims',en_b,true);
  begin
    perform public.publier_ticket(a,rev,'[]');
    raise exception 'Publication hors foyer';
  exception when insufficient_privilege then null; end;
  begin
    perform public.publier_ticket(null,rev,'[]');
    raise exception 'Publication sans foyer';
  exception when insufficient_privilege then null; end;
  begin
    perform public.lire_ticket(jeton_a);
    raise exception 'Lecture ouverte à authenticated';
  exception when insufficient_privilege then null; end;

  -- Lecture, avec le jeton seul.
  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  perform set_config('role','anon',true);
  begin
    perform public.publier_ticket(a,rev,'[]');
    raise exception 'Publication ouverte à anon';
  exception when insufficient_privilege then null; end;
  begin
    perform private.foyer_du_jeton(jeton_a);
    raise exception 'Foyer du jeton exposé';
  exception when insufficient_privilege then null; end;
  foreach mauvaise in array array['faux','',null] loop
    begin
      perform public.lire_ticket(mauvaise);
      raise exception 'Faux jeton accepté';
    exception when insufficient_privilege then null; end;
  end loop;
  if (public.lire_ticket(jeton_a)->>'aJour')::boolean is not true then raise exception 'Ticket à jour ignoré'; end if;
  if public.lire_ticket(jeton_a)->'lignes' is distinct from lait then raise exception 'Lignes altérées'; end if;
  if public.lire_ticket(jeton_b)->'lignes' is distinct from '[]' then raise exception 'Lecture hors foyer'; end if;

  -- Ajout récent : en tête, et le ticket reste à jour.
  perform public.recevoir_ajouts(jeton_a,'[{"id":"r1","name":"Café moulu 250 g","quantity":1,"source":"siri","court":"Café","icone":"cafe","rayon":"epicerie"}]');
  t := public.lire_ticket(jeton_a);
  if t#>>'{lignes,0,nom}' is distinct from 'Café' then raise exception 'Ajout absent du ticket'; end if;
  if (t->>'aJour')::boolean is not true then raise exception 'Ticket en retard après ajout'; end if;
  if t->>'revision' is null or (t->>'revision')::uuid = rev then raise exception 'Révision inchangée'; end if;
  if t#>'{lignes,0}' is distinct from jsonb_build_object('cle','extra:siri-r1','nom','Café','rayon','epicerie','icone','cafe','ajouteLe',ici)
    then raise exception 'Ligne inattendue : %', t#>'{lignes,0}'; end if;
  if t#>>'{lignes,1,nom}' is distinct from 'Lait' then raise exception 'Ligne publiée perdue'; end if;

  -- Redemander « café » : une seule ligne, remise en tête.
  perform public.recevoir_ajouts(jeton_a,'[{"id":"r2","name":"Pain","quantity":1,"source":"siri"},{"id":"r3","name":"café","quantity":1,"source":"siri"}]');
  t := public.lire_ticket(jeton_a);
  if (select array_agg(l->>'nom' order by o) from jsonb_array_elements(t->'lignes') with ordinality x(l,o)) is distinct from array['Café','Pain','Lait']
    then raise exception 'Café en double ou mal placé : %', t; end if;

  -- Un renvoi ne change ni la liste ni le ticket.
  perform public.recevoir_ajouts(jeton_a,'[{"id":"r2","name":"Pain","quantity":1,"source":"siri"}]');
  if public.lire_ticket(jeton_a) is distinct from t then raise exception 'Renvoi appliqué deux fois'; end if;

  -- Ancien format : nom du groupe, sinon nom complet ; rayon et icône de secours.
  perform public.recevoir_ajouts(jeton_a, jsonb_build_array(
    jsonb_build_object('id','r4','name','Éponge grattante','quantity',1,'source','siri','groupLabel','éponge'),
    jsonb_build_object('id','r5','name','piles LR6','quantity',1,'source','siri'),
    jsonb_build_object('id','r6','name','Riz','quantity',1,'source','siri','rayon','inventé','icone','<b>','court',12)));
  t := public.lire_ticket(jeton_a)->'lignes';
  if t#>>'{2,nom}' is distinct from 'Éponge' or t#>>'{1,nom}' is distinct from 'Piles LR6' or t#>>'{0,nom}' is distinct from 'Riz' then raise exception 'Ancien format mal nommé : %', t; end if;
  for n in 0..2 loop
    if t#>>array[n::text,'rayon'] is distinct from 'autre' or t#>>array[n::text,'icone'] is distinct from 'autre' then raise exception 'Secours absent : %', t->n; end if;
  end loop;

  -- Dicté le matin, livré le soir : l'heure de la demande est gardée, et
  -- l'ajout passe après celui de midi, avant les lignes sans date.
  perform public.recevoir_ajouts(jeton_a, jsonb_build_array(
    jsonb_build_object('id','r7','name','Sel','quantity',1,'source','siri','ajouteLe',midi),
    jsonb_build_object('id','r8','name','Café en grains','quantity',1,'source','siri','court','Grains','productID',pa,'ajouteLe',matin)));
  t := public.lire_ticket(jeton_a)->'lignes';
  if (select array_agg(l->>'nom' order by o) from jsonb_array_elements(t) with ordinality x(l,o))
    is distinct from array['Riz','Piles LR6','Éponge','Café','Pain','Sel','Grains','Lait'] then raise exception 'Ordre inattendu : %', t; end if;
  if t#>>'{5,ajouteLe}' is distinct from midi or t#>>'{6,ajouteLe}' is distinct from matin or t#>>'{6,cle}' is distinct from 'produit:'||pa then raise exception 'Date de la demande perdue : %', t; end if;
  perform set_config('role','postgres',true);
  select contenu into c from public.liste_cuisine where household_id=a;
  if c#>>array['manques','extra:siri-r7','ajouteLe'] is distinct from midi or c#>>array['manques','produit:'||pa,'ajouteLe'] is distinct from matin
    or (c ? 'ajouteLe') is distinct from false then raise exception 'Date absente de la note : %', c; end if;

  -- Une demande plus ancienne, livrée après, ne fait pas reculer la date.
  perform set_config('role','anon',true);
  perform public.recevoir_ajouts(jeton_a, jsonb_build_array(
    jsonb_build_object('id','r9','name','Café en grains','quantity',1,'source','siri','court','Grains','productID',pa,'ajouteLe',midi),
    jsonb_build_object('id','r10','name','Café en grains','quantity',1,'source','siri','court','Grains','productID',pa,'ajouteLe',matin)));
  t := public.lire_ticket(jeton_a)->'lignes';
  if (select array_agg(l->>'ajouteLe') from jsonb_array_elements(t) l where l->>'nom'='Grains') is distinct from array[midi] then raise exception 'Date reculée sur le ticket : %', t; end if;
  perform set_config('role','postgres',true);
  select contenu into c from public.liste_cuisine where household_id=a;
  if c#>>array['manques','produit:'||pa,'ajouteLe'] is distinct from midi then raise exception 'Date reculée dans la note : %', c->'manques'; end if;
  perform set_config('role','anon',true);

  -- Même produit sous un autre nom court : la clé reste unique.
  perform public.recevoir_ajouts(jeton_a, jsonb_build_array(
    jsonb_build_object('id','r11','name','Café en grains','quantity',1,'source','widget','court','Café grains','productID',pa)));
  t := public.lire_ticket(jeton_a)->'lignes';
  if (select count(*) from jsonb_array_elements(t) l where l->>'cle'='produit:'||pa) is distinct from 1 then raise exception 'Clé en double : %', t; end if;

  -- Date avec millisecondes : acceptée, ramenée à la seconde.
  perform public.recevoir_ajouts(jeton_a, jsonb_build_array(
    jsonb_build_object('id','ms','name','Miel','quantity',1,'source','siri','ajouteLe',replace(midi,'Z','.123Z'))));
  if (select l->>'ajouteLe' from jsonb_array_elements(public.lire_ticket(jeton_a)->'lignes') l where l->>'nom'='Miel') is distinct from midi
    then raise exception 'Millisecondes mal lues'; end if;

  -- Date illisible ou trop future : l'heure du serveur, et l'ajout est gardé.
  n := 0;
  foreach mauvaise in array array['demain','tomorrow','infinity','2026-99-99T00:00:00Z','2026-02-30T00:00:00.000Z','',
    to_char((now() + interval '6 minutes') at time zone 'UTC',iso)] loop
    n := n + 1;
    if public.recevoir_ajouts(jeton_a, jsonb_build_array(jsonb_build_object('id','d'||n,'name','Date '||n,'quantity',1,'source','siri','ajouteLe',mauvaise)))
      is distinct from jsonb_build_array('d'||n) then raise exception 'Ajout perdu pour la date %', mauvaise; end if;
    if public.lire_ticket(jeton_a)#>>'{lignes,0,nom}' is distinct from 'Date '||n or public.lire_ticket(jeton_a)#>>'{lignes,0,ajouteLe}' is distinct from ici
      then raise exception 'Date % non remplacée : %', mauvaise, public.lire_ticket(jeton_a)#>'{lignes,0}'; end if;
  end loop;
  if public.recevoir_ajouts(jeton_a,'[{"id":"d0","name":"Date 0","quantity":1,"source":"siri","ajouteLe":{"a":1}}]') is distinct from '["d0"]'
    then raise exception 'Ajout perdu pour une date objet'; end if;

  -- Une note déjà illisible dans la liste, ou dans le ticket, ne bloque rien.
  perform set_config('role','postgres',true);
  update public.liste_cuisine set contenu = jsonb_set(contenu,array['manques','produit:'||pa,'ajouteLe'],'12')
  where household_id=a returning revision into rev;
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',en_a,true);
  if public.publier_ticket(a,rev,'[{"cle":"x","nom":"Thé","rayon":"epicerie","icone":"the","ajouteLe":"demain"},
    {"cle":"y","nom":"Sucre","rayon":"epicerie","icone":"sucre","ajouteLe":12,"prix":3}]') is not true then raise exception 'Date illisible : publication refusée'; end if;
  perform set_config('role','anon',true);
  if public.lire_ticket(jeton_a)#>'{lignes,1}' is distinct from '{"cle":"y","nom":"Sucre","rayon":"epicerie","icone":"sucre"}' then
    raise exception 'Champ étranger au ticket rendu'; end if;
  perform public.recevoir_ajouts(jeton_a, jsonb_build_array(
    jsonb_build_object('id','r12','name','Café en grains','quantity',1,'source','siri','court','Grains','productID',pa,'ajouteLe',matin)));
  t := public.lire_ticket(jeton_a);
  if t#>>'{lignes,0,nom}' is distinct from 'Grains' or t#>>'{lignes,0,ajouteLe}' is distinct from matin or jsonb_array_length(t->'lignes') is distinct from 3
    then raise exception 'Ancienne date illisible bloquante : %', t; end if;

  -- Ticket plein : l'ajout entre, la dernière ligne sort.
  perform set_config('role','authenticated',true);
  if public.publier_ticket(a,(t->>'revision')::uuid,(select jsonb_agg(jsonb_build_object('cle',i::text,'nom','N'||i,'rayon','autre','icone','autre') order by i)
    from generate_series(1,200) i)) is not true then raise exception 'Ticket de 200 lignes refusé'; end if;
  perform set_config('role','anon',true);
  perform public.recevoir_ajouts(jeton_a,'[{"id":"r13","name":"Citron","quantity":1,"source":"siri"}]');
  t := public.lire_ticket(jeton_a);
  if jsonb_array_length(t->'lignes') is distinct from 200 or t#>>'{lignes,0,nom}' is distinct from 'Citron' or t#>>'{lignes,199,nom}' is distinct from 'N199'
    then raise exception 'Ticket mal coupé'; end if;

  -- Liste modifiée sans publication : en retard, et un ajout ne le masque pas.
  perform set_config('role','authenticated',true);
  update public.liste_cuisine set contenu = contenu where household_id=a returning revision into rev2;
  perform set_config('role','anon',true);
  if (public.lire_ticket(jeton_a)->>'aJour')::boolean is not false then raise exception 'Retard non signalé'; end if;
  if (public.lire_ticket(jeton_a)->>'revision')::uuid is distinct from rev2 then raise exception 'Révision courante absente'; end if;
  perform public.recevoir_ajouts(jeton_a,'[{"id":"r14","name":"Persil","quantity":1,"source":"siri"}]');
  t := public.lire_ticket(jeton_a);
  if (t->>'aJour')::boolean is not false or t#>>'{lignes,0,nom}' is distinct from 'Persil' then raise exception 'Retard masqué par un ajout'; end if;

  -- Sans ticket publié, un ajout n'en fabrique pas un incomplet.
  perform public.recevoir_ajouts(jeton_b,'[{"id":"b1","name":"Beurre","quantity":1,"source":"siri"}]');
  t := public.lire_ticket(jeton_b);
  if (t->>'aJour')::boolean is not false or t->'lignes' is distinct from '[]' then raise exception 'Ticket incomplet créé'; end if;

  -- Quitter le foyer coupe la lecture ; rejoindre l'autre ne la rouvre pas.
  perform set_config('role','postgres',true);
  delete from public.household_members where user_id=ua;
  perform set_config('role','anon',true);
  begin
    perform public.lire_ticket(jeton_a);
    raise exception 'Ancien membre lit encore';
  exception when insufficient_privilege then null; end;
  perform set_config('role','postgres',true);
  insert into public.household_members(household_id,user_id,role) values (b,ua,'membre');
  perform set_config('role','anon',true);
  begin
    perform public.lire_ticket(jeton_a);
    raise exception 'Jeton de l''ancien foyer accepté';
  exception when insufficient_privilege then null; end;
  perform set_config('role','postgres',true);
end;
$$;
rollback;
