-- Optional shared shopping draft. Existing local drafts are never uploaded
-- until the user explicitly enables sharing on this device.
create table public.liste_cuisine (
  household_id uuid primary key references public.households(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  contenu jsonb not null check (jsonb_typeof(contenu) = 'object' and octet_length(contenu::text) <= 524288)
);
alter table public.liste_cuisine enable row level security;
revoke all on public.liste_cuisine from public, anon, authenticated;
grant select, insert(household_id, contenu), update(contenu) on public.liste_cuisine to authenticated;
create policy liste_membres on public.liste_cuisine for all to authenticated
  using (household_id = (select private.mon_foyer()))
  with check (household_id = (select private.mon_foyer()));

create function private.revision_liste_cuisine() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end;
$$;
revoke all on function private.revision_liste_cuisine() from public, anon, authenticated;
create trigger revision_liste_cuisine before update on public.liste_cuisine
  for each row execute function private.revision_liste_cuisine();
