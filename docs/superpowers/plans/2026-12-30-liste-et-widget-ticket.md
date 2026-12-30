# Liste et widget ticket Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un widget ticket partagé par tout le foyer, et un seul écran de liste d'où l'on lance ses courses.

**Architecture:** L'app calcule le ticket (noms courts, rayons, icônes, dates) dans un module pur, puis le publie dans Supabase, lié à la révision de la liste. Le widget le lit avec le jeton de l'appareil et pose par-dessus les ajouts faits sur place. L'écran de liste utilise les mêmes noms et part en mise à jour JavaScript avant tout changement de `ios/`.

**Tech Stack:** Expo SDK 57, React Native 0.86, TypeScript, expo-router, zod 3.25, Supabase (Postgres 17), Swift, WidgetKit, App Intents, Xcode 27.2.

**Spec:** `docs/superpowers/specs/2026-12-30-liste-et-widget-ticket-design.md` (approuvée). Maquettes : https://claude.ai/artifact/RqKYGxUxsMZPv237vJHqpP, planches `Main`, `WTicket`, `WiPad`, `WiPhone`.

## Global Constraints

- **Autorisations.** Trois actions attendent un accord d'Angelo donné à ce moment-là : appliquer la migration, publier la mise à jour, pousser sur `main`. Les commits du plan restent locaux, sur `claude/determined-elbakyan-5e861a`.
- **Ordre.** Aucune modification de `ios/` avant la publication de la tâche 9 : elle changerait l'empreinte et bloquerait la mise à jour.
- `ios/` est écrit à la main : jamais de `expo prebuild --clean`. Cible de l'extension : iOS 17.
- Lire la documentation Expo v57 (https://docs.expo.dev/versions/v57.0.0/) avant de coder. Aucun nouveau module natif.
- Toute retouche visuelle passe par la skill `impeccable`, puis se compare aux maquettes. Le code Swift suit `swiftui-specialist` et `app-intents-specialist`.
- Interface en français, sans emoji ni tiret cadratin. Hugeicons sur les écrans touchés, Feather ailleurs. Thème clair, vraies photos.
- Papier `#FFFDF6`, sombre `#E9E6DA`. Date `#66705F`, 11 pt. Titre « À acheter », 15 pt, blanc.
- Couleurs fond / icône : frais et surgelés `#DCE8F2` / `#23435C` ; fruits et légumes `#D9EBCB` / `#28501F` ; épicerie, boissons, inconnu `#F8E3B8` / `#65420E` ; viande et charcuterie `#F7D9D0` / `#74301F` ; maison et hygiène `#E3DDF0` / `#46366B`.
- Textes exacts : « Fin du ticket », « et 6 autres », « Rien à acheter », « Ouvre Courses pour voir ta liste », « Liste du 28 décembre ».
- `ajouteLe` est une date ISO UTC, facultative, **dans** la note, jamais à la racine de la liste partagée.
- Un ticket compte 200 lignes au plus. Tout nouveau champ de `inbox.json` est facultatif.
- Le catalogue du foyer et le relevé des noms n'entrent jamais dans le dépôt.
- Les commandes se lancent depuis `mobile/`, sauf mention contraire. Tests : `nvm use 22 && node --test lib/*.test.mjs`, puis `npx tsc --noEmit`.

## Review Focus

1. **L'app dépose sa liste pendant que le widget lit le serveur.** La lecture commencée avant ne doit pas effacer ce dépôt. → tâche 10, `lectureAnterieureAuDepot`.
2. **Date illisible, ou avec des millisecondes** (`toISOString()` en écrit, `ISO8601DateFormatter` les refuse par défaut). La liste se synchronise et le produit reste affiché. → tâches 2, 3 et 10.
3. **Ajout dicté hors ligne à 8 h, livré à 18 h.** Il porte l'heure de la demande et passe après un ajout de midi. → tâches 2 et 10, `ajoutLivreTard`.
4. **Le catalogue n'est pas chargé.** L'app ne publie pas un ticket vide ou sans noms à la place du bon. → tâche 5, `aPublier`.
5. **Toucher le widget pendant un parcours ou un envoi incertain.** La liste active ne change pas sous les pieds de la personne. → tâche 7, `listeAOuvrir`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `supabase/migrations/20261230120000_ticket_partage.sql` | Table du ticket, publication, lecture, ajouts datés |
| `supabase/tests/ticket_partage.sql` | Cloisonnement, révision, ancien format |
| `mobile/lib/dates-ajout.ts` | Dater une note, garder la plus récente |
| `mobile/lib/icones-ticket.ts` | Type de produit → icône, secours par rayon |
| `mobile/lib/ticket.ts` | Noms courts, rayons, réunion des lignes, ordre |
| `mobile/lib/ticket-partage.ts` | Décider s'il faut publier |
| `mobile/lib/ecran-liste.ts` | Sections, résumé, bouton principal, liste à ouvrir |
| `mobile/scripts/icones.py`, `icones.txt` | Une source d'icônes : police de l'app et SVG du widget |
| `mobile/scripts/noms-ticket.mjs` | Relevé local des noms obtenus |
| `mobile/components/design/Icone.tsx` | Icône Hugeicons |
| `mobile/components/TicketSync.tsx` | Publication du ticket |
| `mobile/components/LigneListe.tsx`, `FicheLigne.tsx` | Une ligne, sa feuille |
| `mobile/components/Bilan.tsx` | Bilan du parcours, sorti de `app/liste.tsx` |
| `mobile/ios/TableeShared/TableeTicket.swift` | Dates, ordre, pages, choix de la copie (pur) |
| `mobile/ios/TableeWidget/TicketWidget.swift` | Réglage, chronologie, dessin |
| `mobile/ios/TableeWidget/Assets.xcassets` | SVG teintables |

---

### Task 1: Essai de la pile (point d'arrêt)

Prototype jetable, hors du dépôt. Il répond aux trois paris de la conception.

**Files:**
- Create: `/private/tmp/claude-501/s/314112521717/scratchpad/pile/` (projet Xcode minimal : une app, une extension)

**Interfaces:**
- Produces: trois réponses, écrites dans la conception sous « Pages et pile », « Touchers » et « Identité du widget ». La tâche 11 les applique.

- [ ] **Step 1: Créer l'app et sa première version de widget.** `StaticConfiguration(kind: "Essai")`, format grand, texte « avant ». Schéma d'URL `essai://`, l'app affiche la dernière adresse reçue.
- [ ] **Step 2: Installer sur un simulateur iPad créé pour l'essai**, avec `xcrun simctl create "Courses essai iPad" "iPad Pro 11-inch (M5) (16GB)"`, et poser le widget. Ne pas toucher aux simulateurs existants.
- [ ] **Step 3: Installer la seconde version par-dessus.** Même `kind`, passé en `AppIntentConfiguration` avec `@Parameter(title: "Page", default: 1, inclusiveRange: (1, 5)) var page: Int`, formats petit, moyen et grand, texte « page N ». En petit, un bouton dont l'intention a `openAppWhenRun = true` et ouvre `essai://ajout` par `EnvironmentValues().openURL`.
- [ ] **Step 4: Relever les trois résultats, avec captures.**
  - Pile : trois exemplaires moyens réglés 1, 2 et 3 s'empilent, se parcourent au doigt dans l'ordre et gardent leur page après `simctl shutdown` puis `boot`.
  - Identité : le widget posé à l'étape 2 affiche la seconde version sans être reposé.
  - Petit format : cinq touchers sur « + » donnent cinq fois `essai://ajout`, app fermée puis ouverte.
- [ ] **Step 5: Refaire la pile sur un simulateur iPhone** créé de la même façon.
- [ ] **Step 6: Écrire les résultats dans la conception, supprimer les deux simulateurs créés, envoyer les captures à Angelo et s'arrêter.** Si la pile échoue, attendre sa décision : le repli prévu est le grand format. Si seul le « + » du petit format échoue, le retirer sans attendre, comme prévu.

---

### Task 2: Ticket partagé dans Supabase

**Files:**
- Create: `supabase/migrations/20261230120000_ticket_partage.sql`
- Test: `supabase/tests/ticket_partage.sql`

**Interfaces:**
- Consumes: `private.jetons_ajout`, `private.mon_foyer()`, `public.liste_cuisine(household_id, revision, contenu)`, `private.recevoir_ajouts(text, jsonb)`.
- Produces, chacune en `private` (security definer) avec un point d'entrée `public` (security invoker) :
  - `publier_ticket(p_foyer uuid, p_revision uuid, p_lignes jsonb) returns boolean`, pour `authenticated`. `false` si la révision est périmée.
  - `lire_ticket(p_jeton text) returns jsonb`, pour `anon` : `{"revision": uuid|null, "aJour": boolean, "lignes": [LigneTicket]}`.
  - `recevoir_ajouts` inchangée de signature ; chaque ajout accepte aussi `ajouteLe`, `court`, `icone`, `rayon`.
  - `LigneTicket` en JSON : `{"cle","nom","rayon","icone","ajouteLe"?}`.

- [ ] **Step 1: Committer d'abord ce qui attend**, en deux commits : le correctif Siri (`lib/siri.ts`, `lib/siri.test.mjs`, `scripts/runtime-installe.txt`, `ios/Courses.xcodeproj/project.pbxproj`), puis la conception et ce plan.

```bash
git commit -m "fix(mobile): apprendre à Siri les noms courants pour ajouter sans confirmation"
git commit -m "docs: conception et plan de la liste et du widget ticket"
```

- [ ] **Step 2: Écrire le test SQL**, sur le modèle de `supabase/tests/ajouts_directs.sql` (`begin; do $$ … $$; rollback;`, deux foyers A et B, un jeton chacun). Chaque cas lève une exception nommée s'il échoue :

```sql
-- publication
if not public.publier_ticket(a, rev, '[{"cle":"lait","nom":"Lait","rayon":"pls","icone":"lait"}]') then raise exception 'Publication refusée'; end if;
if public.publier_ticket(a, gen_random_uuid(), '[]') then raise exception 'Révision périmée acceptée'; end if;
-- Un membre de B publie chez A, ou plus de 200 lignes : erreurs 42501 et 22023 attendues.
-- lecture (rôle anon)
if (public.lire_ticket(jeton_a)->>'aJour')::boolean is not true then raise exception 'Ticket à jour ignoré'; end if;
if public.lire_ticket(jeton_b)->'lignes' <> '[]' then raise exception 'Lecture hors foyer'; end if;
-- Après suppression de l'appartenance de ua : lire_ticket(jeton_a) lève 42501.
-- ajout récent : en tête, et le ticket reste à jour
perform public.recevoir_ajouts(jeton_a, '[{"id":"r1","name":"Café moulu 250 g","quantity":1,"source":"siri","court":"Café","icone":"cafe","rayon":"epicerie"}]');
if public.lire_ticket(jeton_a)#>>'{lignes,0,nom}' <> 'Café' then raise exception 'Ajout absent du ticket'; end if;
if (public.lire_ticket(jeton_a)->>'aJour')::boolean is not true then raise exception 'Ticket en retard après ajout'; end if;
-- redemander « café » : une seule ligne « Café »
-- ancien format sans court : nom = groupLabel, sinon name ; rayon et icône = 'autre'
-- ajouteLe valide et passé : repris tel quel dans manques et dans le ticket
-- ajouteLe = 'demain', '2026-99-99T00:00:00Z' ou futur de plus de 5 minutes : now(), ajout conservé
-- liste modifiée ensuite sans publication : aJour = false, et un nouvel ajout le laisse à false
```

Les commentaires ci-dessus sont des cas à écrire, avec le même style d'assertion.

- [ ] **Step 3: Lancer et constater l'échec.** Base jetable : conteneur `ticket-test-db`, image `public.ecr.aws/supabase/postgres:17.6.1.155`, toutes les migrations sauf la nouvelle, puis le test par `docker exec -i ticket-test-db psql -v ON_ERROR_STOP=1`. Ne pas toucher aux conteneurs `supabase_*_ami`.
Expected: `function public.publier_ticket(...) does not exist`.

- [ ] **Step 4: Écrire la migration.**
  - Table `private.tickets(household_id uuid primary key references public.households on delete cascade, revision uuid not null, lignes jsonb not null, publie_le timestamptz not null default now())`, RLS activée, tous droits retirés.
  - `publier_ticket` : `p_foyer` doit égaler `private.mon_foyer()`, sinon 42501. Tableau de 200 lignes et 65 536 octets au plus, sinon 22023. Verrouille la ligne de `liste_cuisine` (`for share`) avant d'écrire le ticket : même ordre de verrous que `recevoir_ajouts`.
  - `lire_ticket` : même contrôle de jeton et d'appartenance que `recevoir_ajouts`, sorti dans `private.foyer_du_jeton(p_jeton text) returns uuid`. Aucun ticket : `aJour` faux, `lignes` vide.
  - `recevoir_ajouts` : relit la révision sous son verrou `for update`. Après l'écriture, retire du ticket la ligne de même `lower(nom)`, place l'ajout en tête, coupe à 200, et porte la révision à la nouvelle **seulement** si elle égalait l'ancienne. Date mise en forme par `to_char(... at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`.
  - Nom du ticket sans `court` : `groupLabel`, sinon `name`, première lettre en majuscule. `rayon` hors des dix clés de `lib/rayons.ts` : `autre`.
  - Mettre à jour le commentaire d'en-tête : le jeton ajoute et lit le ticket, rien d'autre.
- [ ] **Step 5: Relancer ce test et `ajouts_directs.sql`.** Expected: aucun message `ERROR`, code 0 pour les deux. Supprimer le conteneur.
- [ ] **Step 6: Committer.** `git commit -m "feat(supabase): partager un ticket de liste lisible par les widgets du foyer"`
- [ ] **Step 7: Demander l'accord d'Angelo, puis appliquer** par `apply_migration` sur `qmymwicsgilhoihtfdjm`. Vérifier avec `list_migrations` et `get_advisors` (aucune nouvelle alerte de sécurité).

---

### Task 3: Dater les ajouts

**Files:**
- Create: `mobile/lib/dates-ajout.ts`
- Modify: `lib/session-courses.ts:23,121-122`, `lib/liste-partagee.ts:12-20,88-103`, `lib/ajout-groupe.ts:21`, `lib/rappels.ts:49`, `lib/widget-products.ts:35-95`, `contexts/WizardContext.tsx:228-240,290-300,335-350`, `components/AjoutDirect.tsx`
- Test: `mobile/lib/dates-ajout.test.mjs`

**Interfaces:**
- Produces:
  - `Manque` gagne `ajouteLe?: string`.
  - `maintenantIso(): string` ; `plusRecente(a?: string, b?: string): string | undefined` (ignore les dates illisibles).
  - `redater(e: Etat, key: string, quand: string): Etat` : remet la note en tête si elle existe, sinon rend `e` lui-même.
  - `ajouterGroupe(state, group, quantity, source?, quand?: string | null)` : par défaut maintenant ; `null` n'invente pas de date.
  - `importerRappels(state, liste, articles, quand?: string)`.
  - `w.redaterLigne(key: string): void` dans le contexte.

- [ ] **Step 1: Écrire les tests.**

```js
const T1='2026-12-30T08:00:00.000Z', T2='2026-12-30T12:00:00Z';
test('la plus récente, sans se laisser tromper par une date illisible',()=>{
 assert.equal(plusRecente(T1,T2),T2);
 assert.equal(plusRecente('demain',T1),T1);
 assert.equal(plusRecente(undefined,'demain'),undefined);
});
test('redater ne crée jamais de note',()=>{
 assert.equal(redater(vide,'produit:a',T2),vide);
 assert.equal(redater(avecNote(T1),'produit:a',T2).manques['produit:a'].ajouteLe,T2);
});
test('groupe : date posée, conservée, ou absente',()=>{
 assert.equal(ajouterGroupe(vide,cafe,1,'manuel',T2).manques['produit:a'].ajouteLe,T2);
 assert.equal(ajouterGroupe(vide,cafe,1,'siri',null).manques['produit:a'].ajouteLe,undefined);
 assert.equal(ajouterGroupe(avecNote(T2),cafe,1,'siri',T1).manques['produit:a'].ajouteLe,T2);
});
test('Siri et widget gardent l’heure de la demande, même après rattachement',()=>{
 const lu=importerAjouts(vide,[{id:'1',name:'œufs',quantity:1,source:'siri',createdAt:T1}]);
 assert.equal(lu.manques['extra:siri-1'].ajouteLe,T1);
 assert.equal(rattacherSiri(lu,[oeufs]).manques['produit:o'].ajouteLe,T1);
});
test('Rappels datés du moment de la reprise');       // importerRappels(..., T2) → ajouteLe T2
test('abandonner le parcours garde les dates');       // abandonner(avecNote(T1)) → T1
test('partage : la date voyage, une date illisible ne bloque rien',()=>{
 const lu=sharedSchema.parse(brouillonAvec({ajouteLe:12}));
 assert.equal(lu.manques['produit:a'].name,'Café');
 assert.equal(lu.manques['produit:a'].ajouteLe,undefined);
});
test('première réunion de deux listes : la date la plus récente');  // merge(undefined,local T1,distant T2) → T2, dans les deux sens
test('ancienne app qui efface la date : le produit reste, sans date'); // merge(base T1, local T1, distant sans date)
test('un schéma sans ajouteLe lit la liste');         // copie locale de l'ancien objet zod, parse sans exception
```

- [ ] **Step 2: Lancer** `node --test lib/dates-ajout.test.mjs`. Expected: FAIL, module introuvable.
- [ ] **Step 3: Implémenter.** Dans zod : `ajouteLe: z.string().max(40).optional().catch(undefined)`. `validerManque`, `abandonner` et la fusion passent par `plusRecente` quand deux notes se rejoignent. `ajouterProduitListe` et `ajouterExtra` posent `maintenantIso()` là où ils créent déjà une note, et seulement là : un ajout de catalogue pendant un parcours reste sans note.
- [ ] **Step 4: Dans `AjoutDirect.add`**, appeler `w.redaterLigne(line.key)` quand le produit est déjà dans la liste (`increment`), quand il est remis à acheter, et pour chaque référence d'un groupe déjà complet (« Déjà dans la liste »).
- [ ] **Step 5: Lancer toute la suite et `tsc`.** Expected: 0 échec, 0 erreur.
- [ ] **Step 6: Committer.** `git commit -m "feat(mobile): retenir quand chaque produit a été ajouté"`

---

### Task 4: Noms courts, rayons, icônes et ticket

**Files:**
- Create: `mobile/lib/ticket.ts`, `mobile/lib/icones-ticket.ts`, `mobile/scripts/icones.txt`, `mobile/scripts/icones.py`, `mobile/scripts/noms-ticket.mjs`, `mobile/components/design/Icone.tsx`, `mobile/lib/glyphes.ts` (généré), `mobile/assets/fonts/Hugeicons.ttf` (généré)
- Modify: `lib/siri.ts` (exporter `racine`, `motDuType`, `MOTS_COURANTS`), `components/design/Text.tsx:4-8` (ajouter la police à `fonts`)
- Test: `mobile/lib/ticket.test.mjs`

**Interfaces:**
- Consumes: `plusRecente` (tâche 3), `listeMaison`, `normalizeProductType(nom)`, `RAYONS`.
- Produces:
  - `type LigneTicket = {cle: string; nom: string; rayon: CleRayon; icone: string; ajouteLe?: string}`
  - `type Libelle = {nom: string; rayon: CleRayon; icone: string}`
  - `creerLibelles(produits: Product[]): Libelles`, avec `Libelles = {produit(p: Product): Libelle; note(texte: string): Libelle; ligne(l: LigneMaison): Libelle}`. `ligne` prend la fiche si `product_id` est connu, sinon la note.
  - `ticketDe(lignes: LigneMaison[], manques: Etat['manques'], libelles: Libelles): LigneTicket[]`
  - `iconeDe(type: string | null, rayon: CleRayon): NomIcone` ; `NomIcone` = clés de `GLYPHES` (`lib/glyphes.ts`).
  - `<Icone nom size? color? />`

- [ ] **Step 1: Écrire les tests**, avec une dizaine de fiches inventées :

```js
const L=creerLibelles([deo,crepes,cafe1,cafe2,pointe,lait]);
assert.equal(L.produit(deo).nom,'Déodorant');          // type « deodorant », fiche « Déodorant bille Anti-transpirant… »
assert.equal(L.produit(pointe).nom,'Stylo bille');     // type exclu « pointe », fiche « Stylo bille Bic 4 pièces », marque « Bic »
assert.equal(L.note('  piles LR6 ').nom,'Piles LR6');  // texte noté, première lettre en majuscule
assert.equal(L.note('lait').rayon,'pls');              // rayon des fiches du même type
assert.equal(L.note('piles').rayon,'maison');          // table de mots courants
assert.equal(L.note('xyzzy').rayon,'autre');
```

  Puis `ticketDe` : trois références groupées et une note « café » donnent **une** ligne « Café » à la date la plus récente ; « sopalin » à T2 et « Essuie-tout » à T1 donnent une ligne « Sopalin » ; ordre T2, T1, puis les non datés par ordre alphabétique français ; une ligne possédée est absente ; une date illisible vaut absence de date ; 230 lignes en donnent 200 ; les `cle` sont uniques. Enfin, chaque valeur de la table d'icônes et chaque secours de rayon existe dans `GLYPHES`.

- [ ] **Step 2: Lancer** `node --test lib/ticket.test.mjs`. Expected: FAIL, module introuvable.
- [ ] **Step 3: Produire les icônes.** `icones.txt` liste une quarantaine de paires `nom=hgi-…` ; chaque nom Hugeicons est vérifié dans https://use.hugeicons.com/font/icons.css. `icones.py` (fontTools, dans un environnement Python du dossier temporaire) lit la police du jeu gratuit et écrit la police réduite, `lib/glyphes.ts` et, avec `--svg <dossier>`, un SVG par icône. Vérifier la licence du jeu gratuit et la noter en tête d'`icones.txt`. Il comprend aussi les icônes de l'écran : ajouter, compte, liste, recettes, drive, recherche, fermer, chevron, coche, corbeille.
- [ ] **Step 4: Implémenter `ticket.ts` et `icones-ticket.ts`.** Clé de réunion : `racine(nom)`, passée par une table de synonymes `{sopalin: 'essuietout'}`. Nom d'un groupe : `groupLabel`. Types exclus au départ : `expert, pointe, voir, reflets, liquide, rouleau, spray, papier, tablettes`. Étape 4 du nom : retirer la marque, puis la contenance (`12 x`, `250 g`, `1L`, `4 pièces`), puis garder trois mots.
- [ ] **Step 5: Lancer la suite.** Expected: PASS.
- [ ] **Step 6: Relire les 315 vrais noms.** Exporter `id,name,brand,category,product_type,phrases_siri` par une lecture `execute_sql` vers le dossier temporaire, puis `node scripts/noms-ticket.mjs <fichier>`, qui imprime `type | nom court | rayon | icône | fiche`. Compléter exclusions et icônes jusqu'à ce qu'aucun nom ne soit incompréhensible seul. Montrer à Angelo les cas douteux, 20 au plus.
- [ ] **Step 7: Vérifier que `git status` ne montre ni export ni relevé, puis committer.** `git commit -m "feat(mobile): donner à chaque produit un nom court, un rayon et une icône"`

---

### Task 5: Publier le ticket

**Files:**
- Create: `mobile/lib/ticket-partage.ts`, `mobile/components/TicketSync.tsx`
- Modify: `components/WidgetSync.tsx:36-43`, `lib/siri.ts` (`catalogueSiri`), `lib/widget-products.ts:11-22`, `contexts/WizardContext.tsx:377` (monter `TicketSync` à côté de `WidgetSync`)
- Test: `mobile/lib/ticket-partage.test.mjs`

**Interfaces:**
- Consumes: `ticketDe`, `creerLibelles`, `project`, `Sharing.base`, `Sharing.revision`, la fonction SQL `publier_ticket`.
- Produces:
  - `modifsLocales(e: Etat): boolean` : `project(e)` diffère de `sharing.base`, quel que soit l'ordre des clés.
  - `aPublier(e: Etat, pret: boolean): {foyer: string; revision: string} | null`
  - Contenu ajouté à `syncProducts` : `ticket: {lignes: LigneTicket[]; partage: boolean; nonSynchronise: boolean; luLe: number | null}`. `luLe` vaut `lastSync` en millisecondes.
  - Les entrées de `voice` et de `products` gagnent `court`, `icone`, `rayon`, facultatifs.

- [ ] **Step 1: Écrire les tests.** `aPublier` rend `null` sans partage, sans révision, avec une modification locale, et si `pret` est faux (catalogue ou recettes en chargement ou en erreur) ; sinon le couple attendu. `modifsLocales` est faux après `accept(...)`, y compris quand les clés de `base` sont dans un autre ordre, et vrai après un ajout. `catalogueSiri` donne `court: 'Café'` au groupe « café ». Une entrée `libre:` reçoit le rayon de `note()`.
- [ ] **Step 2: Lancer.** Expected: FAIL, module introuvable.
- [ ] **Step 3: Implémenter.** `TicketSync` calcule le ticket de `primary(state)`, attend 350 ms et n'appelle `supabase.rpc('publier_ticket', …)` que si le texte `revision + lignes` diffère du dernier publié. Réponse `false` : appeler `syncNow()` ; la nouvelle révision relance l'effet. Erreur réseau : nouvel essai au retour au premier plan ou à la révision suivante, sans message à l'écran.
- [ ] **Step 4: Lancer la suite et `tsc`.** Expected: PASS. Les anciens champs `kitchen`, `products` et `voice` restent identiques : le widget installé les lit encore.
- [ ] **Step 5: Committer.** `git commit -m "feat(mobile): publier le ticket du foyer après chaque synchronisation"`

---

### Task 6: Un seul écran de liste

**Files:**
- Create: `mobile/lib/ecran-liste.ts`, `mobile/components/LigneListe.tsx`, `mobile/components/FicheLigne.tsx`
- Modify: `mobile/components/ListeCuisine.tsx`, `components/ArticleSwipe.tsx`, `components/Listes.tsx`
- Test: `mobile/lib/ecran-liste.test.mjs`

**Interfaces:**
- Consumes: `Libelles`, `LigneMaison`, `Icone`, `w.demarrerSession`, `w.abandonEnAttente`, `w.annulerAbandon`, `w.oublierAbandon`, `w.order`, `w.sessionEtape`, `w.reinitialiser`.
- Produces:
  - `sections(lignes, manques): {cle: string; titre: string; groupe: boolean; lignes: LigneMaison[]}[]`
  - `resume(lignes, manques): string`
  - `boutonPrincipal(e: Pick<Etat,'sessionEtape'|'order'>): {libelle: string; vers: 'parcours' | 'drive'}`
  - `<FicheLigne ligne onFermer undo />` ; `<LigneListe ligne libelle groupe onOuvrir onAssocier />`

- [ ] **Step 1: Écrire les tests.**

```js
assert.equal(resume(huitLignes,{a:{ajouteLe:'2026-12-01T09:00:00Z'}}),'8 produits notés depuis le 1er décembre');
assert.equal(resume(huitLignes,{}),'8 produits à acheter');
assert.equal(resume(uneLigne,{}),'1 produit à acheter');
assert.deepEqual(boutonPrincipal({sessionEtape:'recettes',order:commande}),{libelle:'Reprendre mes courses',vers:'parcours'});
assert.deepEqual(boutonPrincipal({order:commande}),{libelle:'Suivre mon drive',vers:'drive'});
assert.deepEqual(boutonPrincipal({}),{libelle:'Préparer mes courses',vers:'parcours'});
```

  Sections : les groupes d'abord ; Droguerie, Hygiène et Maison réunis en une section « Maison et hygiène » à la place de la première ; les autres rayons dans l'ordre de `RAYONS` ; une note libre « lait » rangée avec les produits laitiers ; un produit pris reste à sa place. Le résumé ne compte que les lignes à acheter, et ignore la date d'une ligne prise.

- [ ] **Step 2: Lancer.** Expected: FAIL, module introuvable. **Implémenter**, relancer. Expected: PASS.
- [ ] **Step 3: Charger `impeccable`, ouvrir la planche `Main`, puis refaire `ListeCuisine`.**
  - Titre « Ce qui manque », ou le nom de la liste active ; résumé dessous ; bouton compte à droite, qui ouvre « Mes listes ».
  - Ligne : photo, nom court, fiche exacte dessous, quantité. Dans un groupe, le nom de la fiche en titre. Note sans produit : recherche ambrée et « Choisir le produit », vers `AssocierSiri`.
  - En bas : « + » vers `/ajout` et le bouton principal, actif même liste vide. Retirer l'estimation, la coche, la progression et les liens vers `/liste`.
  - Deux volets : ajout rapide à droite, pas de « + » en bas.
- [ ] **Step 4: Adapter `ArticleSwipe`.** Même geste et même seuil (64). Sans coche ; un toucher appelle `onOuvrir` ; action d'accessibilité « Marquer comme pris » ou « Remettre dans la liste ».
- [ ] **Step 5: Écrire `FicheLigne`** avec `Feuille` : photo, nom complet, quantité (`Stepper`), « Déjà chez moi », changer de produit (`choixKey`, `candidats`), sources du besoin, confirmation du conditionnement (`aPreciser`), retirer. Reprendre les appels de `app/liste.tsx` (`diminuer`, `posseder`) : chaque retrait passe par `undo.proposer`. La feuille se ferme si la ligne disparaît.
- [ ] **Step 6: Reprendre l'annulation d'abandon** de `app/(tabs)/accueil.tsx:40` dans `ListeCuisine`, et ajouter « Vider la liste » à `Listes`, avec la confirmation existante, désactivé quand `locked`.
- [ ] **Step 7: Garder les états** : chargement, erreur, synchronisation en attente, partage non activé, recette disparue, liste vide (une phrase, l'ajout rapide, « Choisir un repas »).
- [ ] **Step 8: Lancer la suite et `tsc`, puis committer.** `git commit -m "feat(mobile): réunir la liste sur un seul écran et y lancer les courses"`

---

### Task 7: Retirer les écrans en double et passer à trois onglets

**Files:**
- Create: `mobile/components/Bilan.tsx`
- Modify: `app/liste.tsx`, `app/(tabs)/cuisine.tsx`, `app/(tabs)/ma-liste.tsx`, `app/wizard/[etape].tsx:15`, `app/(tabs)/_layout.tsx` (ligne 33 et les `Tabs.Screen`), `components/Navigation.tsx:11-16,35,64-66`, `lib/duo.ts` (`portraitMenu`, `bookMenu`), `app/(tabs)/drive.tsx:115,128`, `app/(tabs)/recettes/index.tsx:107-116`, `app/habitudes.tsx:61`, `app/siri.tsx:45`, `app/(tabs)/accueil.tsx:102`
- Test: `mobile/lib/ecran-liste.test.mjs`, `mobile/lib/duo.test.mjs`

**Interfaces:**
- Consumes: `ReglerSheet`, `EnvoiSheet` (tels quels).
- Produces:
  - `Bilan(): JSX.Element`, le rendu actuel de `Liste({session: true})`.
  - Adresse `coursesapp://ma-liste?liste=main`, utilisée par le widget.
  - `listeAOuvrir(demande: string | undefined, e: Pick<Etat,'activeList'|'sessionEtape'|'envoiEnDoute'>): string | null` dans `ecran-liste.ts`.
  - `/recettes?vue=repas` ouvre le filtre « Mes repas ».

- [ ] **Step 1: Écrire les tests.**

```js
assert.equal(listeAOuvrir('main',{activeList:'fete'}),'main');
assert.equal(listeAOuvrir('main',{activeList:'main'}),null);
assert.equal(listeAOuvrir('main',{activeList:'fete',sessionEtape:'recettes'}),null);
assert.equal(listeAOuvrir('main',{activeList:'fete',envoiEnDoute:'x'}),null);
assert.equal(listeAOuvrir('inconnue',{activeList:'fete'}),null);
// duo.test.mjs : trois onglets
assert.equal(portraitMenu(466,678,1,{left:0,right:84,top:0,bottom:34}).height,3*55+8);
assert.ok(bookMenu(948,666,1,{left:0,right:84,top:0,bottom:24}).height<=180);
```

- [ ] **Step 2: Lancer.** Expected: FAIL. **Implémenter**, relancer. Expected: PASS. Dans `duo.ts`, seule la hauteur change : les seuils qui décident d'afficher le menu restent ceux d'aujourd'hui.
- [ ] **Step 3: Déplacer le bilan** dans `Bilan.tsx` avec ses `Corrections`, en retirant les branches hors parcours. `app/liste.tsx` devient `<Redirect href="/ma-liste"/>` ; `app/(tabs)/cuisine.tsx` devient `<Redirect href="/ma-liste?liste=main"/>`, sans onglet (`href: null`). `app/(tabs)/ma-liste.tsx` lit le paramètre `liste`, appelle `w.chooseList` si `listeAOuvrir` rend une liste, puis efface le paramètre pour qu'un second toucher fonctionne.
- [ ] **Step 4: Trois onglets** Liste, Recettes, Drive dans les trois barres, en Hugeicons. Hauteur d'un onglet du menu latéral : `(rail.height - 8) / destinations.length`. `siri` et `membres` se rattachent à `ma-liste`.
- [ ] **Step 5: Rebrancher les liens.** Drive ouvre `EnvoiSheet` et `ReglerSheet` sur place, avec les mêmes données que le bilan (`manquesAPreciser`, `doublonsPossibles`, ingrédients sans produit). L'onglet Recettes lit `vue=repas` au moment où il reçoit le focus et choisit le filtre `planned`. Les autres liens vers `/liste` et `/cuisine` vont à `/ma-liste`. `rg "'/(liste|cuisine)'" app components` ne doit plus rien trouver.
- [ ] **Step 6: Lancer la suite et `tsc`, puis committer.** `git commit -m "refactor(mobile): retirer les listes en double et passer à trois onglets"`

---

### Task 8: Vérifier l'écran sur les appareils

**Files:**
- Modify: ce que les captures révèlent
- Create: captures dans `mobile/dist/captures/` (ignoré par git)

- [ ] **Step 1: Lancer l'app** sur un iPhone, un iPhone Duo (plié, à moitié, ouvert) et un iPad, contre une base locale jetable, jamais avec le compte d'Angelo. Rendre au Duo sa posture de départ.
- [ ] **Step 2: Parcourir et noter le résultat de chaque ligne** du tableau « Un seul écran : ce que devient chaque fonction » de la conception. Ajouter : liste vide, 60 produits, grands caractères, hors ligne, annulation d'un abandon, `coursesapp://cuisine`, `coursesapp://ma-liste?liste=main` pendant un parcours.
- [ ] **Step 3: Vérifier VoiceOver** par l'arbre d'accessibilité : nom, quantité, « Marquer comme pris ».
- [ ] **Step 4: Comparer chaque capture à la planche `Main`**, écrire les écarts, corriger, recommencer une fois.
- [ ] **Step 5: Committer les corrections.** `git commit -m "fix(mobile): ajuster l'écran de liste aux trois tailles d'appareil"`

---

### Task 9: Publier l'écran (point d'arrêt)

- [ ] **Step 1: Préparer sans publier** : `bash scripts/cloud-update.sh --prepare`. Expected: empreinte identique à `scripts/runtime-installe.txt` (`55de90136f56cf5b498470f60c86de48f2e4eb01`). Si elle diffère, chercher la cause ; ne pas modifier la référence.
- [ ] **Step 2: Vérifier que la migration de la tâche 2 est appliquée**, puis envoyer à Angelo les captures iPhone, Duo et iPad et attendre son accord.
- [ ] **Step 3: Publier** : `bash scripts/cloud-update.sh "Une seule liste et le bouton Préparer mes courses"`.
- [ ] **Step 4: Demander à Angelo d'ouvrir l'app sur l'iPad et le téléphone**, puis vérifier par une lecture SQL qu'un ticket existe pour le foyer et que sa révision est celle de la liste. Ne passer à la suite qu'ensuite.

---

### Task 10: Logique native du ticket

**Files:**
- Create: `mobile/ios/TableeShared/TableeTicket.swift`
- Modify: `ios/TableeShared/TableeStore.swift`, `ios/TableeShared/TableeEnvoi.swift`, `ios/Courses/TableeInbox.swift`, `ios/Courses/TableeIntent.swift`, `ios/Courses.xcodeproj/project.pbxproj`, `tests/native/check-widget-store.sh`
- Test: `mobile/tests/native/widget-ticket.swift`

**Interfaces:**
- Consumes: le contenu `ticket` de la tâche 5, `lire_ticket` et `recevoir_ajouts` de la tâche 2.
- Produces, dans `TableeTicket.swift`, sans import autre que Foundation :
  - `struct LigneTicket: Codable, Identifiable { let cle, nom, rayon, icone: String; var ajouteLe: String?; var id: String { cle } }`
  - `func dateIso(_ texte: String?) -> Date?`, avec ou sans millisecondes.
  - `func libelleAjout(_ date: Date?, maintenant: Date, calendrier: Calendar) -> String?`
  - `func changementsDeLibelle(_ dates: [Date], depuis: Date, calendrier: Calendar) -> [Date]`
  - `enum FormatTicket { case petit, moyen, grand, tresGrand, verrouille; var capacite: Int }` : 4, 8, 24, 36, 3.
  - `struct PageTicket { let lignes: [LigneTicket]; let autres: Int; let page: Int; let pages: Int }` et `func decouper(_ lignes: [LigneTicket], format: FormatTicket, page: Int) -> PageTicket`
  - Extension de `TableeData` : `mutating func deposerTicket(_ t: DepotTicket, le: Date)`, `mutating func recevoirTicket(_ lignes: [LigneTicket], aJour: Bool, lectureDebutee: Date) -> Bool`, `func lignesTicket() -> [LigneTicket]`, `func titreTicket(maintenant: Date, calendrier: Calendar) -> String`.
  - `TableeEnvoi.lireTicket(delai: TimeInterval = 5) async -> Bool?` : `true` à jour, `false` en retard, `nil` si rien n'a pu être lu.
- Nouveaux champs facultatifs de `TableeData` : `ticket: [LigneTicket]?`, `ticketLe: Date?` (fraîcheur), `deposeLe: Date?`, `nonSynchronise: Bool?`, `ticketPartage: Bool?`. `TableeMissing`, `TableeProduct`, `VoiceEntry` gagnent `court`, `icone`, `rayon`, facultatifs.

- [ ] **Step 1: Écrire les tests natifs** (`precondition`, comme `widget-store.swift`), calendrier Europe/Paris :

```swift
// libellés, « maintenant » = 30/12 à 19 h
precondition(libelle("18:30") == "à l'instant")
precondition(libelle("09:00") == "ce matin")
precondition(libelle("12:00") == "cet après-midi")
precondition(libelle("18:00", a: "20:00") == "ce soir")
precondition(libelleHier("23:50", a: "00:10") == "à l'instant")
precondition(libelleHier("10:00") == "hier")
precondition(libelleAvantHier == nil)
precondition(dateIso("2026-12-30T08:00:00.123Z") != nil && dateIso("2026-12-30T08:00:00Z") != nil && dateIso("demain") == nil)
// pages
precondition(decouper(n(23), format: .moyen, page: 3).lignes.count == 7)
precondition(decouper(n(23), format: .moyen, page: 4).lignes.isEmpty)
precondition(decouper(n(60), format: .moyen, page: 5).lignes.count == 7 && decouper(n(60), format: .moyen, page: 5).autres == 21)
precondition(decouper(n(60), format: .grand, page: 1).lignes.count == 23 && decouper(n(60), format: .grand, page: 1).autres == 37)
precondition(decouper(n(60), format: .petit, page: 1).autres == 0)
```

  Puis un cas nommé pour chacun :
  - `ancienFichier` : un `inbox.json` sans ticket donne les lignes de `kitchen`, nom complet, rayon `autre`, sans date.
  - `ticketEnRetard` : `recevoirTicket(aJour: false)` rend `false` et ne change rien.
  - `modificationsLocales` : `nonSynchronise == true` garde la copie locale.
  - `lectureAnterieureAuDepot` : une lecture commencée avant `deposeLe` est ignorée.
  - `surcouche` : un ajout en attente est en tête ; le même nom, accents et casse ignorés, ne paraît qu'une fois ; livré, il part à la première lecture à jour commencée après, que le ticket le contienne ou non.
  - `ajoutLivreTard` : ajout de 8 h placé après une ligne de midi, avant les non datées.
  - `groupe` : trois références de « café » en attente donnent une ligne « Café ».
  - `perime` : après 24 h, « Liste du 28 décembre » si le partage est actif, « À acheter » sinon.
  - `deconnecte` : sans compte, aucune ligne.

- [ ] **Step 2: Faire compiler `TableeTicket.swift` et le second test par `check-widget-store.sh`, puis lancer** `sh tests/native/check-widget-store.sh`. Expected: FAIL, symboles introuvables.
- [ ] **Step 3: Implémenter la partie pure.** `lignesTicket` trie : datées par date décroissante, puis non datées dans l'ordre reçu. Une date future vaut « à l'instant » jusqu'à une heure d'écart, rien au-delà. `changementsDeLibelle` couvre 48 h, sans doublon, 40 dates au plus. Un dépôt partagé avec `luLe` nul ne rajeunit pas `ticketLe`.
- [ ] **Step 4: Relancer.** Expected: PASS pour les deux fichiers de test.
- [ ] **Step 5: Relier le réseau et l'app.** `lireTicket` reprend l'adresse, la clé et la session réseau de `livrer`, note l'heure avant l'appel, puis appelle `recevoirTicket` et `settle(before:)` si le ticket est à jour. `livrer` envoie `ajouteLe` (depuis `createdAt`), `court`, `icone`, `rayon`. `syncProducts` décode `ticket` s'il existe. Siri et « Les essentiels » recopient `court`, `icone`, `rayon` dans l'ajout. Corriger les commentaires qui disent que le jeton n'ajoute que.
- [ ] **Step 6: Ajouter `TableeTicket.swift` aux deux cibles** dans `project.pbxproj`, sur le modèle de `TableeEnvoi.swift` (lignes 22, 23, 53, 145, 429, 438). Compiler le schéma `Courses` pour simulateur. Expected: `BUILD SUCCEEDED`.
- [ ] **Step 7: Committer.** `git commit -m "feat(ios): lire le ticket du foyer et y poser les ajouts de l'appareil"`

---

### Task 11: Dessiner le widget ticket

**Files:**
- Create: `mobile/ios/TableeWidget/TicketWidget.swift`, `mobile/ios/TableeWidget/Assets.xcassets/`, `mobile/components/AidePile.tsx`
- Modify: `ios/TableeWidget/TableeWidget.swift:203-315` (retirer `Kitchen*`, déclarer `TicketWidget` dans `TableeWidgets`), `ios/TableeWidget/DESIGN.md`, `ios/Courses.xcodeproj/project.pbxproj:267-273` (ressources de l'extension) et ses sources, `app/siri.tsx`, `docs/duo-cuisine.md`

**Interfaces:**
- Consumes: tout le bloc *Produces* de la tâche 10 ; `coursesapp://ma-liste?liste=main` ; `coursesapp://ajout` ; les réponses de la tâche 1.
- Produces: `TicketWidget`, `AppIntentConfiguration(kind: "TableeKitchen", intent: PageTicketIntent.self, …)`, nom « Ma liste », formats petit, moyen, grand, très grand, rectangulaire verrouillé.

- [ ] **Step 1: Produire les SVG** avec `scripts/icones.py --svg`, un jeu d'images par icône, rendu `template`, vecteurs conservés. Ajouter le catalogue à la phase Resources de l'extension.
- [ ] **Step 2: Écrire la chronologie.** `livrer`, puis `lireTicket`, puis lecture du fichier. Une entrée maintenant et une par changement de libellé, passage à 24 h compris. Nouvelle demande dans 15 minutes si le ticket est en retard ou si un ajout attend, sinon 30. L'aperçu de la galerie montre des produits d'exemple.
- [ ] **Step 3: Charger `impeccable` et `swiftui-specialist`, ouvrir les planches `WTicket`, `WiPad` et `WiPhone`, puis dessiner.**
  - Boîtier vert, fente, papier ; bas dentelé en grand. Remplissage par colonne : 2 × 4, 2 × 12, 3 × 12.
  - iPad moyen : 16 pt, ligne 29. iPhone moyen : colonnes 1,17 / 1, 14,5 pt, ligne 26,5. Ailleurs, la ligne s'adapte à la hauteur.
  - `ViewThatFits` retire la date avant de couper le nom. Points de page à droite, en moyen seulement.
  - Icône : `Image(icone)` si elle existe dans le catalogue, sinon celle du rayon.
  - Écran verrouillé : « À acheter », puis « Café, lait, déodorant ».
- [ ] **Step 4: Écrire les états** du tableau de la conception : vide, déconnecté, hors ligne, périmé, sombre, teinté (`widgetRenderingMode`, papier retiré), `dynamicTypeSize(...DynamicTypeSize.xLarge)`, `privacySensitive()`. VoiceOver lit « Café, ajouté ce matin ».
- [ ] **Step 5: Relier les touchers.** `widgetURL` vers la liste ; « + » en `Link` vers l'ajout, 40 × 36 pt au moins. En petit, le bouton d'intention de la tâche 1, ou rien si l'essai a échoué. Rien ne coche un produit.
- [ ] **Step 6: Expliquer la pile dans `app/siri.tsx`** avec `AidePile`, en trois étapes illustrées : poser trois tickets, régler leur page, les empiler et désactiver la rotation intelligente. Remplacer l'ancien texte sur « Ma liste · Cuisine ».
- [ ] **Step 7: Compiler, relancer les tests natifs et JavaScript.** Expected: `BUILD SUCCEEDED`, 0 échec. **Committer.** `git commit -m "feat(ios): afficher la liste du foyer sur un ticket"`

---

### Task 12: Vérifier et livrer le widget (point d'arrêt)

**Files:**
- Modify: ce que les captures révèlent ; `scripts/runtime-installe.txt` après installation du build

- [ ] **Step 1: Capturer sur simulateur** iPad, iPhone et Duo : cinq formats ; clair, sombre, teinté ; grands caractères ; 0, 3, 23 et 60 produits ; pile de trois pages.
- [ ] **Step 2: Installer par-dessus la version de `main`** avec un ancien widget posé. Expected: il devient un ticket ; `inbox.json` est relu sans perte des ajouts en attente.
- [ ] **Step 3: Essayer la boucle à deux appareils** contre la base locale : ajout sur l'iPad, en tête aussitôt avec « à l'instant » ; après un rafraîchissement forcé, présent sur le widget de l'iPhone sans y ouvrir l'app. Couper le réseau : la liste reste. Désactiver le partage : aucune requête.
- [ ] **Step 4: Comparer aux planches, corriger, committer.** `git commit -m "fix(ios): ajuster le ticket aux tailles réelles"`
- [ ] **Step 5: Envoyer les captures à Angelo et attendre son accord pour pousser sur `main`.** Avant de pousser : arbre propre, correctif Siri présent dans l'historique, suite complète au vert. Le push lance le build Xcode Cloud.
- [ ] **Step 6: Après installation, relire l'empreinte gravée** (`EXUpdates.bundle/fingerprint` dans l'app) et mettre à jour `scripts/runtime-installe.txt`.
- [ ] **Step 7: Laisser à Angelo les deux essais réels** : la pile au doigt sur l'iPad de la cuisine, et un ajout Siri sur l'iPad vu ensuite sur le téléphone. Le lot est terminé quand il les confirme.
