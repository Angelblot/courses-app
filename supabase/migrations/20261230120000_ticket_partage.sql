-- Le ticket : la liste courte que les widgets du foyer affichent. L'application
-- la calcule et la publie, liée à la révision de la liste dont elle est tirée.
-- Le jeton d'un appareil (20261229170000_ajouts_directs.sql) permet désormais
-- d'ajouter des produits et de lire ce ticket, rien d'autre : ni prix, ni
-- recettes, ni commandes, ni compte, et jamais de modifier ni de retirer.
create table private.tickets (
  household_id uuid primary key references public.households(id) on delete cascade,
  revision uuid not null,
  lignes jsonb not null,
  publie_le timestamptz not null default now()
);
alter table private.tickets enable row level security;
revoke all on private.tickets from public, anon, authenticated;

-- L'appartenance est revérifiée à chaque appel : quitter le foyer suffit.
create function private.foyer_du_jeton(p_jeton text)
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare foyer uuid;
begin
  select j.household_id into foyer
  from private.jetons_ajout j
  join public.household_members m on m.user_id = j.user_id and m.household_id = j.household_id
  where j.empreinte = encode(sha256(convert_to(coalesce(p_jeton, ''), 'UTF8')), 'hex');
  if foyer is null then
    raise exception 'Jeton refusé' using errcode = '42501';
  end if;
  return foyer;
end;
$$;

-- Date ISO UTC, avec ou sans millisecondes. Une date illisible, ou en avance de
-- plus de cinq minutes, vaut absence de date : elle ne bloque jamais un ajout.
-- Le format est vérifié d'abord, car Postgres lit aussi « tomorrow ».
create function private.date_ajout(p_texte text)
returns timestamptz language plpgsql stable set search_path = ''
as $$
declare quand timestamptz;
begin
  if p_texte ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$' then
    if pg_input_is_valid(p_texte, 'timestamptz') then
      quand := p_texte::timestamptz;
    end if;
  end if;
  return case when quand <= now() + interval '5 minutes' then quand end;
end;
$$;

-- Faux si la révision n'est plus celle de la liste : l'application se
-- resynchronise puis recommence.
create function private.publier_ticket(p_foyer uuid, p_revision uuid, p_lignes jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  actuelle uuid;
  propres jsonb;
begin
  if p_foyer is null or p_foyer is distinct from private.mon_foyer() then
    raise exception 'Foyer inaccessible' using errcode = '42501';
  end if;
  if jsonb_typeof(p_lignes) is distinct from 'array' or jsonb_array_length(p_lignes) > 200
    or octet_length(p_lignes::text) > 65536 then
    raise exception 'Ticket invalide' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_lignes) l
    where jsonb_typeof(l->'cle') is distinct from 'string' or jsonb_typeof(l->'nom') is distinct from 'string'
      or jsonb_typeof(l->'rayon') is distinct from 'string' or jsonb_typeof(l->'icone') is distinct from 'string'
  ) then
    raise exception 'Ligne invalide' using errcode = '22023';
  end if;
  -- Seuls ces champs seront lisibles avec un jeton.
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'cle', l->'cle', 'nom', l->'nom', 'rayon', l->'rayon', 'icone', l->'icone',
      'ajouteLe', case when jsonb_typeof(l->'ajouteLe') = 'string' then l->'ajouteLe' end)) order by rang), '[]')
    into propres
  from jsonb_array_elements(p_lignes) with ordinality as x(l, rang);

  -- La liste d'abord, le ticket ensuite : même ordre que recevoir_ajouts.
  select revision into actuelle from public.liste_cuisine where household_id = p_foyer for share;
  if actuelle is null or actuelle is distinct from p_revision then
    return false;
  end if;
  insert into private.tickets (household_id, revision, lignes) values (p_foyer, p_revision, propres)
  on conflict (household_id) do update
    set revision = excluded.revision, lignes = excluded.lignes, publie_le = now();
  return true;
end;
$$;

create function private.lire_ticket(p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare foyer uuid := private.foyer_du_jeton(p_jeton);
begin
  return (
    select jsonb_build_object('revision', c.revision,
      'aJour', coalesce(t.revision = c.revision, false),
      'lignes', coalesce(t.lignes, '[]'))
    from (select foyer as id) f
    left join public.liste_cuisine c on c.household_id = f.id
    left join private.tickets t on t.household_id = f.id
  );
end;
$$;

-- Pose un ajout sur un ticket. Il prend la place que lui donne sa date : en
-- tête, sauf s'il a été demandé avant d'autres et livré après eux. La ligne du
-- même nom ou de la même clé disparaît, et la date la plus récente est gardée.
create function private.poser_sur_ticket(p_lignes jsonb, p_ligne jsonb, p_quand timestamptz)
returns jsonb language sql stable set search_path = ''
as $$
  with lignes as (
    select l, rang, private.date_ajout(l->>'ajouteLe') as quand,
      coalesce(lower(l->>'nom') = lower(p_ligne->>'nom') or l->>'cle' = p_ligne->>'cle', false) as remplacee
    from jsonb_array_elements(p_lignes) with ordinality as x(l, rang)
  ), ajout as (
    select greatest(p_quand, (select max(quand) from lignes where remplacee)) as quand
  ), place as (
    select ajout.quand, (select min(l.rang) from lignes l
      where not l.remplacee and (l.quand is null or l.quand <= ajout.quand)) as rang
    from ajout
  ), toutes as (
    select l, rang, 1 as apres from lignes where not remplacee
    union all
    select p_ligne || jsonb_build_object('ajouteLe',
      to_char(quand at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')), coalesce(rang, 201), 0 from place
  )
  select jsonb_agg(l order by rang, apres)
  from (select * from toutes order by rang, apres limit 200) gardees;
$$;

-- Rend les identifiants enregistrés, déjà reçus compris. Un article illisible
-- est omis sans bloquer les autres : l'application le reprendra à l'ouverture.
-- La fusion suit importerAjouts (mobile/lib/widget-products.ts). Chaque ajout
-- porte l'heure de sa demande et rejoint le ticket déjà publié, s'il existe ;
-- `ajouteLe`, `court`, `icone` et `rayon` sont facultatifs.
create or replace function private.recevoir_ajouts(p_jeton text, p_ajouts jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  foyer uuid := private.foyer_du_jeton(p_jeton);
  liste jsonb;
  ticket jsonb;
  avant uuid;
  apres uuid;
  ajout jsonb;
  recus jsonb := '[]';
  change boolean := false;
  ref text; nom text; qte integer; origine text; groupe text; produit text; cle text;
  note text; quand timestamptz; court text; icone text; rayon text;
begin
  if jsonb_typeof(p_ajouts) is distinct from 'array' or jsonb_array_length(p_ajouts) > 50 then
    raise exception 'Envoi invalide' using errcode = '22023';
  end if;

  insert into public.liste_cuisine (household_id, contenu) values (foyer, '{}')
  on conflict (household_id) do nothing;
  select contenu, revision into liste, avant from public.liste_cuisine where household_id = foyer for update;
  liste := '{"selectedRecipes":{},"quotidien":{},"quotidienQty":{},"ligneQuantites":{},
    "lignePossedees":{},"choixProduits":{},"enPlus":{},"manques":{},"extras":{}}'::jsonb || liste;
  -- Lu sous le verrou de la liste : aucune publication ne peut s'intercaler.
  select lignes into ticket from private.tickets where household_id = foyer;

  for ajout in select value from jsonb_array_elements(p_ajouts) loop
    ref := ajout->>'id';
    nom := left(btrim(ajout->>'name'), 120);
    continue when ref is null or ref !~ '^[A-Za-z0-9-]{1,100}$' or coalesce(nom, '') = ''
      or coalesce(ajout->>'quantity', '') !~ '^[1-9][0-9]?$';
    insert into private.ajouts_recus (household_id, id) values (foyer, ref) on conflict do nothing;
    if not found then
      recus := recus || to_jsonb(ref);
      continue;
    end if;

    qte := (ajout->>'quantity')::integer;
    origine := case when ajout->>'source' = 'widget' then 'widget' else 'siri' end;
    groupe := case when origine = 'siri' then left(nullif(btrim(ajout->>'groupLabel'), ''), 120) end;
    -- Un produit supprimé entre-temps reste noté, par son nom.
    select p.id::text into produit from public.products p
    where p.household_id = foyer and p.id::text = lower(ajout->>'productID');

    cle := case when produit is not null then 'produit:' || produit else 'siri-' || ref end;
    note := case when produit is not null then cle else 'extra:' || cle end;
    -- L'heure de la demande, sans faire reculer celle d'une demande plus récente.
    quand := greatest(coalesce(private.date_ajout(ajout->>'ajouteLe'), now()),
      private.date_ajout(liste#>>array['manques', note, 'ajouteLe']));

    if produit is not null then
      liste := jsonb_set(liste, array['manques', cle], jsonb_strip_nulls(jsonb_build_object(
        'name', nom, 'source', origine, 'valide', false, 'groupLabel', groupe)));
      liste := jsonb_set(liste, array['quotidien', produit], '"needed"');
      liste := jsonb_set(liste, array['quotidienQty', produit], to_jsonb(
        greatest(coalesce((liste->'quotidienQty'->>produit)::numeric, 0), qte)));
      liste := jsonb_set(liste, array['lignePossedees', cle], 'false');
      if (liste->'ligneQuantites'->>cle)::numeric = 0 then
        liste := liste #- array['ligneQuantites', cle];
      end if;
    else
      liste := jsonb_set(liste, array['extras', cle], jsonb_build_object(
        'id', cle, 'name', nom, 'quantity', qte, 'unit', 'unité', 'rayon', 'autre'));
      liste := jsonb_set(liste, array['manques', note], jsonb_build_object(
        'name', nom, 'source', 'siri', 'valide', false));
    end if;
    liste := jsonb_set(liste, array['manques', note, 'ajouteLe'], to_jsonb(
      to_char(quand at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));

    if ticket is not null then
      court := case when jsonb_typeof(ajout->'court') = 'string' then left(nullif(btrim(ajout->>'court'), ''), 120) end;
      if court is null then
        court := coalesce(groupe, nom);
        court := upper(left(court, 1)) || substr(court, 2);
      end if;
      icone := case when ajout->>'icone' ~ '^[A-Za-z0-9_-]{1,60}$' then ajout->>'icone' else 'autre' end;
      -- Les dix clés de mobile/lib/rayons.ts.
      rayon := case when ajout->>'rayon' in ('fruits_legumes', 'pls', 'charcuterie', 'boissons', 'epicerie',
        'droguerie', 'parfumerie', 'maison', 'surgeles', 'autre') then ajout->>'rayon' else 'autre' end;
      ticket := private.poser_sur_ticket(ticket, jsonb_build_object(
        'cle', note, 'nom', court, 'rayon', rayon, 'icone', icone), quand);
    end if;
    recus := recus || to_jsonb(ref);
    change := true;
  end loop;

  if change then
    update public.liste_cuisine set contenu = liste where household_id = foyer returning revision into apres;
    -- Un ticket déjà en retard le reste : seul celui qui suivait la liste avance.
    update private.tickets t set lignes = ticket,
      revision = case when t.revision = avant then apres else t.revision end
    where t.household_id = foyer;
  end if;
  return recus;
end;
$$;

revoke all on function private.foyer_du_jeton(text), private.date_ajout(text),
  private.poser_sur_ticket(jsonb, jsonb, timestamptz), private.publier_ticket(uuid, uuid, jsonb),
  private.lire_ticket(text) from public, anon, authenticated;
grant execute on function private.publier_ticket(uuid, uuid, jsonb) to authenticated;
grant execute on function private.lire_ticket(text) to anon;

-- Points d'entrée exposés, sans élévation de privilèges.
create function public.publier_ticket(p_foyer uuid, p_revision uuid, p_lignes jsonb)
returns boolean language sql security invoker set search_path = ''
as $$ select private.publier_ticket(p_foyer, p_revision, p_lignes); $$;
create function public.lire_ticket(p_jeton text)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.lire_ticket(p_jeton); $$;

revoke all on function public.publier_ticket(uuid, uuid, jsonb), public.lire_ticket(text)
  from public, anon, authenticated;
grant execute on function public.publier_ticket(uuid, uuid, jsonb) to authenticated;
grant execute on function public.lire_ticket(text) to anon;

notify pgrst, 'reload schema';
