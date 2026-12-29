-- Siri et le widget déposent leurs ajouts dans la liste du foyer sans ouvrir
-- l'application. Ils n'ont pas de session : chaque appareil détient un jeton
-- aléatoire dont seule l'empreinte SHA-256 est connue ici. Ce jeton permet
-- d'ajouter des produits, jamais de lire, de modifier ni de retirer.
create table private.jetons_ajout (
  empreinte text primary key check (empreinte ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  enregistre_le timestamptz not null default now()
);
create index jetons_ajout_user_idx on private.jetons_ajout (user_id);
create index jetons_ajout_household_idx on private.jetons_ajout (household_id);

-- Reçus : un appareil qui n'a pas eu la réponse renvoie le même identifiant.
create table private.ajouts_recus (
  household_id uuid not null references public.households(id) on delete cascade,
  id text not null,
  recu_le timestamptz not null default now(),
  primary key (household_id, id)
);
alter table private.jetons_ajout enable row level security;
alter table private.ajouts_recus enable row level security;
revoke all on private.jetons_ajout, private.ajouts_recus from public, anon, authenticated;

create function private.enregistrer_jeton_ajout(p_empreinte text, p_foyer uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare moi uuid := auth.uid();
begin
  if moi is null or p_foyer is null or p_foyer is distinct from private.mon_foyer() then
    raise exception 'Foyer inaccessible' using errcode = '42501';
  end if;
  insert into private.jetons_ajout (empreinte, user_id, household_id)
  values (p_empreinte, moi, p_foyer)
  on conflict (empreinte) do update
    set household_id = excluded.household_id, enregistre_le = now()
    where jetons_ajout.user_id = moi;
  if not found then
    raise exception 'Jeton indisponible' using errcode = '42501';
  end if;
  -- Les réinstallations laissent des jetons orphelins : garder les dix derniers.
  delete from private.jetons_ajout where empreinte in (
    select empreinte from private.jetons_ajout where user_id = moi
    order by enregistre_le desc, empreinte offset 10
  );
end;
$$;

create function private.retirer_jeton_ajout(p_empreinte text)
returns void language sql security definer set search_path = ''
as $$
  delete from private.jetons_ajout
  where empreinte = p_empreinte and user_id = (select auth.uid());
$$;

-- Rend les identifiants enregistrés, déjà reçus compris. Un article illisible
-- est omis sans bloquer les autres : l'application le reprendra à l'ouverture.
-- La fusion suit importerAjouts (mobile/lib/widget-products.ts).
create function private.recevoir_ajouts(p_jeton text, p_ajouts jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  foyer uuid;
  liste jsonb;
  ajout jsonb;
  recus jsonb := '[]';
  change boolean := false;
  ref text; nom text; qte integer; origine text; groupe text; produit text; cle text;
begin
  -- L'appartenance est revérifiée à chaque envoi : quitter le foyer suffit.
  select j.household_id into foyer
  from private.jetons_ajout j
  join public.household_members m on m.user_id = j.user_id and m.household_id = j.household_id
  where j.empreinte = encode(sha256(convert_to(coalesce(p_jeton, ''), 'UTF8')), 'hex');
  if foyer is null then
    raise exception 'Jeton refusé' using errcode = '42501';
  end if;
  if jsonb_typeof(p_ajouts) is distinct from 'array' or jsonb_array_length(p_ajouts) > 50 then
    raise exception 'Envoi invalide' using errcode = '22023';
  end if;

  insert into public.liste_cuisine (household_id, contenu) values (foyer, '{}')
  on conflict (household_id) do nothing;
  select contenu into liste from public.liste_cuisine where household_id = foyer for update;
  liste := '{"selectedRecipes":{},"quotidien":{},"quotidienQty":{},"ligneQuantites":{},
    "lignePossedees":{},"choixProduits":{},"enPlus":{},"manques":{},"extras":{}}'::jsonb || liste;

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

    if produit is not null then
      cle := 'produit:' || produit;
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
      cle := 'siri-' || ref;
      liste := jsonb_set(liste, array['extras', cle], jsonb_build_object(
        'id', cle, 'name', nom, 'quantity', qte, 'unit', 'unité', 'rayon', 'autre'));
      liste := jsonb_set(liste, array['manques', 'extra:' || cle], jsonb_build_object(
        'name', nom, 'source', 'siri', 'valide', false));
    end if;
    recus := recus || to_jsonb(ref);
    change := true;
  end loop;

  if change then
    update public.liste_cuisine set contenu = liste where household_id = foyer;
  end if;
  return recus;
end;
$$;

revoke all on function private.enregistrer_jeton_ajout(text, uuid),
  private.retirer_jeton_ajout(text), private.recevoir_ajouts(text, jsonb) from public, anon, authenticated;
grant execute on function private.enregistrer_jeton_ajout(text, uuid),
  private.retirer_jeton_ajout(text) to authenticated;
grant execute on function private.recevoir_ajouts(text, jsonb) to anon;

-- Points d'entrée exposés, sans élévation de privilèges.
create function public.enregistrer_jeton_ajout(p_empreinte text, p_foyer uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.enregistrer_jeton_ajout(p_empreinte, p_foyer); $$;
create function public.retirer_jeton_ajout(p_empreinte text)
returns void language sql security invoker set search_path = ''
as $$ select private.retirer_jeton_ajout(p_empreinte); $$;
create function public.recevoir_ajouts(p_jeton text, p_ajouts jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.recevoir_ajouts(p_jeton, p_ajouts); $$;

revoke all on function public.enregistrer_jeton_ajout(text, uuid),
  public.retirer_jeton_ajout(text), public.recevoir_ajouts(text, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_jeton_ajout(text, uuid),
  public.retirer_jeton_ajout(text) to authenticated;
grant execute on function public.recevoir_ajouts(text, jsonb) to anon;

notify pgrst, 'reload schema';
