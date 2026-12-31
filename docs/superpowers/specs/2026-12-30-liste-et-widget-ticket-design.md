# La liste et le widget ticket

**Date :** 30 décembre 2026
**Statut :** approuvé par Angelo le 30 décembre 2026, codé en local, pas encore livré par TestFlight
**Maquettes validées :** [canevas du parcours](https://claude.ai/artifact/RqKYGxUxsMZPv237vJHqpP), planches `Main` (la liste), `WTicket`, `WiPad` et `WiPhone` (le widget)

Repères utilisés plus bas : **[Angelo]** décidé par Angelo, **[choix]** tranché en
écrivant ce document et donc à relire, **[pari]** à prouver avant de s'y fier.

> **Révisé le 31 décembre 2026**, après l'essai d'Angelo sur iPad et iPhone Duo : liste trop
> petite, et tout toucher ouvrait l'app. Le widget affiche moins de produits, plus gros, range
> les grands formats par rayon et se parcourt avec des flèches. La pile n'est plus nécessaire.
> `mobile/ios/TableeWidget/DESIGN.md` fait foi pour les formats, les pages et les touchers.

## Pourquoi

L'iPad reste allumé dans la cuisine. Dans la journée, on remarque qu'il manque du
café, on le dit à Siri ou on touche le widget, puis on oublie. Au moment des
courses, tout doit être là, au même endroit, sur tous les appareils du foyer.

Aujourd'hui, trois choses l'empêchent :

1. Le widget de la liste n'existe qu'en grand et en très grand, montre cinq noms
   complets par colonne (« Déodorant bille Anti-transpirant Protection 5 Sans
   Alcool ») et ne distingue pas ce qui vient d'être ajouté.
2. La même liste existe sur trois écrans (`/ma-liste`, `/cuisine`, `/liste`), avec
   des gestes différents. Le bouton « Préparer mes courses » n'est sur aucun.
3. Le widget n'affiche que ce que l'app a déposé **sur le même appareil**. Un
   produit ajouté depuis le téléphone n'apparaît pas sur l'iPad tant que Courses
   n'y a pas été ouverte.

## Ce que ce lot livre

- Un widget ticket, en petit, moyen, grand, très grand et sur l'écran verrouillé.
- Une liste commune à tous les widgets du foyer.
- Un seul écran de liste, avec « Préparer mes courses » comme action principale.
- Des noms courts et un rayon pour chaque produit, y compris ceux dictés à Siri.

### Réussi si

- Un produit dit à Siri sur l'iPad est en tête du ticket de l'iPad aussitôt, avec
  « à l'instant ».
- Le même produit arrive sur le widget du téléphone sans y ouvrir l'app, à son
  prochain rafraîchissement.
- Depuis la liste, un toucher lance la préparation des courses.
- Aucune fonction actuelle de la liste n'est perdue (tableau plus bas).

### Hors de ce lot

Les étapes du parcours de courses, la simulation de prix et l'envoi aux deux
drives, la cuisine pas à pas, les idées de repas. Elles suivent dans cet ordre
**[Angelo]** : parcours et drives, cuisine pas à pas, idées. Le widget « Les
essentiels » (photos à toucher pour ajouter) ne change pas.

### À éviter

- Un widget qui ressemble à une liste grise, ou qui prend tout l'écran **[Angelo]**.
- Un gros compteur « 23 à acheter », des flèches **[Angelo]**.
- Une date qui attire plus l'œil que le produit **[Angelo]**.
- Un widget qui affiche avec assurance une liste périmée.
- Cocher un achat par erreur en touchant le widget : il ne coche rien.

## Contraintes

- **iOS ne laisse pas défiler le contenu d'un widget au doigt.** WidgetKit
  (SDK 27.2) n'offre que des touchers. Le seul glissement disponible est celui de
  la pile de widgets d'iOS.
- iOS décide du moment des rafraîchissements. On demande 30 minutes, sans garantie.
- Le widget exige un nouveau build Xcode Cloud. L'écran de liste part en mise à
  jour JavaScript. Les deux moitiés doivent fonctionner l'une sans l'autre.
- `ios/` est écrit à la main : jamais de `expo prebuild --clean`.
- Cible de l'extension : iOS 17.
- Hugeicons, aucun emoji, thème clair, vraies photos dans l'app.

## Approches

### Forme du widget

| Approche | Avantage | Défaut | Suite |
|---|---|---|---|
| Colonnes de noms, grand format | Tout est visible | « Trop liste et trop gros » | Écartée **[Angelo]** |
| Étiquettes colorées | Compacte | Ordre et nouveautés peu lisibles | Écartée **[Angelo]** |
| Une page par rayon | Très visuelle | Cache les derniers ajouts | Écartée **[Angelo]** |
| Ticket avec flèches | Fonctionne à coup sûr | On appuie au lieu de glisser | Écartée **[Angelo]** |
| **Ticket en pages dans une pile iOS** | On glisse au doigt, format moyen | Pile à composer une fois par appareil | **Retenue [Angelo]** |

Le grand format, qui montre 24 produits sans glisser, reste proposé à côté.

### Alimentation du widget

| Approche | Avantage | Défaut |
|---|---|---|
| Rester sur la copie locale | Rien à changer au serveur | L'iPad ignore ce qui vient du téléphone |
| Le widget recalcule la liste depuis le serveur | Toujours juste | Recettes, stock et quantités à réécrire en Swift ou en SQL |
| **L'app publie le ticket prêt à afficher, le widget le lit** | Un seul calcul, déjà testé | Le jeton de l'appareil gagne un droit de lecture |

La troisième est retenue, droit de lecture compris **[Angelo]**. Elle change une règle
posée le 29 décembre : le jeton du widget ne pouvait qu'ajouter. Il pourra
désormais lire aussi le ticket, c'est-à-dire des noms de produits, des icônes et des
dates d'ajout. Ni prix, ni recettes, ni commandes, ni compte.

## Le ticket

### Apparence **[Angelo]**

Boîtier vert de l'app, fente sombre, papier crème `#FFFDF6`. En haut, « À acheter »
en 15 pt blanc et un « + » à droite. Chaque produit : une petite icône sur un carré
arrondi de couleur, puis son nom court en demi-gras. La date est en 11 pt, gris
`#66705F`, à droite du nom.

| Couleur | Fond | Icône |
|---|---|---|
| Frais | `#DCE8F2` | `#23435C` |
| Fruits et légumes | `#D9EBCB` | `#28501F` |
| Épicerie, boissons, inconnu | `#F8E3B8` | `#65420E` |
| Viande, charcuterie | `#F7D9D0` | `#74301F` |
| Maison, hygiène | `#E3DDF0` | `#46366B` |

Les surgelés prennent la couleur du frais **[choix]**.

| Format | Produits | Détail |
|---|---:|---|
| Moyen, iPad (379 × 170) | 8 par page | 2 colonnes de 4, texte 16 pt, ligne 29 pt |
| Moyen, iPhone (338 × 158) | 8 par page | 2 colonnes de 4 (1,17 / 1), 14,5 pt, ligne 26,5 pt |
| Grand (379 × 379) | 24 | 2 colonnes de 12, bas du papier dentelé |
| Très grand | 36 | 3 colonnes de 12 **[choix]**, conservé car déjà proposé aujourd'hui |
| Petit (158 × 158) | 4 | Les quatre derniers ajouts, sans date |
| Écran verrouillé, rectangulaire | 3 | « À acheter », puis « Café, lait, déodorant » |

Ces tailles sont celles de la maquette. Sur les autres écrans, le nombre de produits
ne change pas et la hauteur de ligne s'adapte. On remplit la première colonne de haut
en bas, puis la suivante.

### Ordre et dates

- Les derniers ajouts d'abord. Les produits sans date connue (repas, habituels,
  ajouts anciens) suivent, par ordre alphabétique.
- Dates affichées : « à l'instant » (moins d'une heure), « ce matin » (avant midi),
  « cet après-midi » (de midi à 18 h), « ce soir » (après 18 h), « hier ». Rien
  au-delà **[choix]**. Le calcul se fait dans le widget, au fuseau de l'appareil ;
  la chronologie contient une entrée à chaque changement de libellé.
- Si la date ne tient pas à côté du nom, c'est elle qui disparaît, jamais le nom.
- Redemander un produit déjà présent le remet en tête.

### Une ligne par besoin

Le ticket réunit les lignes qui portent le même nom court : trois références de café
et une note « Café » donnent un seul « Café », à la date la plus récente. Les
synonymes sûrs sont réunis aussi (sopalin et essuie-tout) et gardent le nom de
l'ajout le plus récent. Rien n'est fusionné dans la liste elle-même.

### Pages et pile

- Le widget a un réglage « Page », de 1 à 5, 1 par défaut. Il sert au format moyen ;
  les autres formats l'ignorent.
- On pose plusieurs exemplaires moyens, réglés page 1, 2, 3, et on les empile. Glisser
  vers le haut passe à la page suivante.
- Des points à droite indiquent la page affichée et le nombre de pages remplies.
- Une page sans produit montre un papier vide et « Fin du ticket ».
- Au-delà de la capacité (page 5, ou grand et très grand formats), la dernière ligne
  devient « et 6 autres ».
- L'app explique la pile dans l'écran Siri et partage : poser, régler la page,
  empiler, désactiver la rotation intelligente. Trois étapes illustrées **[choix]**.

**[pari]** Que la pile accepte plusieurs exemplaires du même widget, que chacun garde
sa page et que le glissement soit agréable. C'est la **première tâche** du plan :
un widget minimal sur le simulateur iPad et iPhone, avant tout le reste. Validé si
trois exemplaires réglés 1, 2 et 3 s'empilent, se parcourent au doigt dans l'ordre et
gardent leur page après un redémarrage. Sinon on s'arrête et on montre le résultat à
Angelo, avec le grand format comme repli.

**Résultat du 30 décembre 2026, simulateurs iOS 27.2 : tenu, avec une réserve sur
l'iPad.** Trois exemplaires moyens tiennent dans une pile sur iPad et iPhone, se
suivent dans l'ordre dans les deux sens et gardent leur page après un arrêt complet.

- **iPhone :** un geste avance d'une page.
- **iPad :** le geste simulé saute presque toujours une page. La pile d'origine d'Apple
  fait pareil, donc cela ne vient pas du widget. À vérifier au doigt sur l'appareil.
- **Réglages d'iOS :** « Rotation intelligente » et « Suggestions de widgets » sont
  actives par défaut. L'aide demande de couper les deux.
- **Composer la pile :** appui long sur une pile, « Modifier la pile », « + », choisir
  l'app, « Ajouter le widget ». Créer une pile en glissant un widget sur un autre n'a
  pas pu être simulé : à vérifier sur l'appareil avant d'illustrer cette étape.
- **Réglage « Page » :** un nombre s'y tape au pavé numérique. Un choix dans une liste,
  « Page 1 » à « Page 5 », serait plus simple **[choix]**. À fixer avant la première
  diffusion : changer de type ensuite modifierait le réglage enregistré.

### Touchers

- Toucher le ticket ouvre l'écran de liste, sur la liste « Cette semaine ».
- Toucher « + » ouvre l'ajout d'un produit (`coursesapp://ajout`, déjà en service).
  Zone d'au moins 40 × 36 pt.
- En petit format, iOS n'accepte pas de second lien. Le « + » y est un bouton
  d'intention qui ouvre l'app sur l'ajout. Si le simulateur montre que ce n'est pas
  fiable, on retire ce « + » et tout le widget ouvre la liste **[choix]**.
  **Résultat du 30 décembre 2026 : gardé.** Six appuis sur six sur iPad, deux sur deux
  sur iPhone, app fermée ou ouverte. L'essai portait sur une app SwiftUI et iOS 27.2 :
  l'ouverture app fermée est à retester dans Courses.

### États

| Situation | Affichage |
|---|---|
| Liste vide | « Rien à acheter » sur le papier, « + » présent |
| Jamais ouvert, ou déconnecté | « Ouvre Courses pour voir ta liste » |
| Hors ligne | Dernière liste connue ; les ajouts faits ici restent en tête |
| Aucune liste à jour depuis plus de 24 h | « Liste du 28 décembre » à la place de « À acheter » **[choix]** |
| Mode sombre | Même objet, papier assombri à `#E9E6DA` **[choix]** |
| Écran d'accueil teinté ou transparent | Papier retiré, noms et icônes dans la teinte du système |
| Grands caractères | Agrandissement plafonné à `xLarge` ; VoiceOver lit nom et date |
| Écran verrouillé, contenu masqué | Produits marqués sensibles, comme aujourd'hui |

### Identité du widget

Le ticket remplace « Ma liste · Cuisine » en gardant son identifiant
`TableeKitchen`. Un widget déjà posé devrait donc devenir un ticket. **[pari]** à
vérifier en installant la nouvelle version par-dessus l'ancienne ; au pire, il faut
le reposer. Nom dans la galerie : « Ma liste ».

**Résultat du 30 décembre 2026 : tenu sur iPad.** Le widget déjà posé a pris la nouvelle
version sans être reposé (installation sur simulateur, pas par TestFlight). Il garde
aussi sa page quand on change son format.

## Noms, rayons et icônes

Un module pur et testé, `mobile/lib/ticket.ts`, sert au widget **et** à l'écran.

**Nom court**, premier qui convient :

1. le nom du groupe Siri (« café »), sur le ticket seulement ;
2. pour une note libre, le texte noté ;
3. pour un produit, son type, écrit correctement (`deodorant` devient « Déodorant »),
   avec les mots courants et la remise d'accents déjà présents dans `lib/siri.ts` ;
4. le nom de la fiche, sans marque ni contenance, limité à trois mots.

Certains types du catalogue ne veulent rien dire seuls : `expert`, `pointe`, `voir`,
`reflets`, `liquide`, `rouleau`, `spray`, `papier`, `tablettes`… Une liste
d'exclusion les envoie à l'étape 4. Un script local passe **les 315 fiches actuelles** du
foyer et imprime les noms obtenus, pour relecture avant livraison. Ni le catalogue ni
ce relevé n'entrent dans le dépôt ; les tests automatiques utilisent un court extrait.

**Rayon** d'une note libre : celui des produits du même type dans le catalogue, sinon
une petite table de mots courants, sinon « Autres ». Il sert à l'affichage et ne
modifie pas les données.

**Icône** : choisie en JavaScript et transmise par son nom. Une table associe les
types à une quarantaine d'icônes Hugeicons, avec une icône de secours par rayon. Les
dessins sont embarqués dans l'extension (jeu gratuit, SVG teintables) ; un nom
inconnu du widget donne l'icône du rayon. On corrige donc une association sans build.

## Données

### Date d'ajout

Chaque note de la liste partagée (`manques`) reçoit un champ facultatif `ajouteLe`,
date ISO. Il est posé par tous les chemins qui créent une note : saisie, scan, catalogue, groupe,
Rappels, Siri et widget (pour ces deux derniers, l'heure de la demande). Associer une
note à un produit conserve sa date.

- Le champ vit **dans** la note, jamais à la racine : le schéma racine refuse les clés
  inconnues, et une version plus ancienne de l'app cesserait de se synchroniser.
- Une ancienne version efface les dates en réécrivant la liste. Sans gravité : le
  produit passe parmi les non datés. Tous les appareils reçoivent la mise à jour.
- Les notes existantes restent sans date. On n'en invente pas.
- Pendant un parcours de courses, un ajout depuis le catalogue ne crée pas de note : il
  n'a donc pas de date. De même, augmenter la quantité d'un produit venu d'un repas ne
  le remet pas en tête **[choix]**.

### Le ticket partagé

Une migration ajoute une table privée d'une ligne par foyer (contenu, révision de la
liste, date de publication) et trois changements :

- **`publier_ticket`**, pour un membre connecté : enregistre le ticket calculé par
  l'app. Refusé si la révision fournie n'est plus celle de la liste ; l'app se
  resynchronise puis recommence.
- **`lire_ticket`**, avec le jeton de l'appareil : rend le ticket du foyer. Mêmes
  contrôles que l'ajout, dont l'appartenance au foyer revérifiée à chaque appel.
- **`recevoir_ajouts`** (existante) : pose `ajouteLe`, et place aussitôt l'ajout en
  tête du ticket. Elle accepte en plus nom court, icône et rayon, facultatifs, pour
  que les appareils déjà installés continuent de fonctionner.

`lire_ticket` rend aussi la révision actuelle de la liste. Le ticket est dit **à jour**
quand il porte cette révision. `recevoir_ajouts` conserve cet état : si le ticket était
à jour avant l'ajout, il l'est encore après.

Une ligne du ticket contient : clé, nom court, rayon, icône, date facultative. Taille
limitée à 200 lignes. L'app publie après chaque synchronisation réussie, seulement si
le couple révision et contenu a changé.

### Quelle copie le widget affiche

1. À chaque rafraîchissement : envoyer les ajouts en attente, puis lire le ticket.
2. Un ticket à jour remplace la copie locale, **sauf** si l'app a signalé des
   modifications locales pas encore synchronisées.
   Un ticket en retard sur la liste est ignoré : le widget garde sa copie et redemande
   un rafraîchissement 15 minutes plus tard. Cela couvre l'instant entre l'écriture de
   la liste et celle du ticket, et une ancienne version de l'app qui ne publie pas.
3. Quand l'app est ouverte sur l'appareil, elle dépose sa copie comme aujourd'hui.
4. Les ajouts faits sur l'appareil et pas encore confirmés s'affichent par-dessus.
   Ils quittent cette surcouche dès la première lecture à jour commencée après leur
   livraison, qu'elle les contienne ou non : quelqu'un a pu les prendre entre-temps.
   Une lecture qui ne remplace pas la copie locale ne les retire pas : cette copie peut
   les ignorer, et ils disparaîtraient du widget.

Un foyer qui n'a pas activé le partage n'envoie rien et ne lit rien : son widget
reste sur la copie locale.

Tous les nouveaux champs du fichier partagé avec l'extension sont facultatifs, pour
relire celui d'une version précédente.

**Délai à connaître :** sur l'appareil qui ajoute, c'est immédiat. Sur les autres,
c'est au prochain rafraîchissement accordé par iOS, souvent de l'ordre de la demi-heure.

## L'écran de liste

### Contenu **[Angelo]**

- Titre « Ce qui manque », puis « 8 produits notés depuis le 1er décembre » : le nombre
  de lignes à acheter et la plus ancienne date connue. Sans date : « 8 produits à
  acheter ».
- À droite, le bouton Compte et foyer. Il ouvre la feuille « Mes listes » actuelle,
  qui mène déjà au compte, aux commandes et à Siri. Sur une autre liste que « Cette
  semaine », son nom remplace le titre.
- Les produits par rayon : photo, nom court, fiche exacte en dessous, quantité.
- Ordre des rayons existant ; Droguerie, Hygiène et Maison réunis sous « Maison et
  hygiène » **[choix]**.
- Les groupes Siri (« café » pour trois références) gardent leur section à part, avant
  les rayons, comme aujourd'hui. Sous ce titre, chaque ligne porte le nom de sa fiche,
  et non trois fois « Café » **[choix]**.
- Une note sans produit : icône de recherche ambrée et « Choisir le produit ». Le
  toucher ouvre la feuille d'association actuelle.
- En bas : « + » et **« Préparer mes courses »**. « + » ouvre l'ajout.

### Bouton principal

| Situation | Libellé | Effet |
|---|---|---|
| Parcours commencé | Reprendre mes courses | Rouvre l'étape en cours |
| Sinon, commande en cours | Suivre mon drive | Ouvre l'onglet Drive, où on la termine |
| Sinon, même liste vide | Préparer mes courses | Démarre le parcours existant, étape repas |

La première ligne qui convient l'emporte. Comme aujourd'hui, la commande en cours est
propre à l'appareil qui l'a lancée, et reste affichée jusqu'à ce qu'on la termine.

Abandonner le parcours ramène à cet écran. L'annulation de l'abandon, proposée
aujourd'hui sur un écran devenu inaccessible, s'y affiche donc, et les dates d'ajout
sont conservées. Le reste de l'abandon ne change pas.

L'estimation du total quitte cet écran, absente de la maquette ; elle reviendra avec
la simulation de prix du lot suivant **[choix]**.

### Gestes

- Glisser à droite : pris. Glisser à gauche : remettre. Comportement actuel inchangé.
  Un produit pris reste visible, barré, à sa place.
- Toucher une ligne ouvre une feuille en bas : photo, nom complet, quantité, « Déjà
  chez moi », changer de produit, d'où vient le besoin (« 320 g pour Galette
  forestière »), confirmation d'un conditionnement à préciser, retirer.
- La coche disparaît de la ligne, comme sur la maquette. VoiceOver garde l'action
  « Marquer comme pris » **[choix]**.
- Tout retrait s'annule depuis le bandeau actuel.

### Icônes

L'écran et les onglets passent à Hugeicons, comme les maquettes. La police est
embarquée comme ressource et chargée par l'app, sans module natif nouveau, pour rester
livrable en mise à jour. Les écrans non touchés gardent Feather **[choix]**.

### Grand écran

iPad et iPhone Duo ouvert gardent deux volets : la liste à gauche, l'ajout rapide
actuel à droite. Le « + » disparaît alors du bas. L'action principale reste sous la
liste.

### États

Chargement, erreur de lecture, liste non synchronisée, partage non activé et recette
disparue gardent leurs messages, sous le titre. Liste vide : une phrase, l'ajout
rapide et « Choisir un repas ».

### Un seul écran : ce que devient chaque fonction

| Aujourd'hui | Demain |
|---|---|
| `/ma-liste` | L'écran unique |
| `/cuisine` : liste en double | Retirée ; l'adresse mène à `/ma-liste`, y compris depuis un ancien widget |
| `/cuisine` : « Ce soir » | Onglet Recettes, filtre « Mes repas » |
| `/cuisine` : aide Siri | Écran Siri, depuis « Mes listes » |
| `/liste` : quantités, déjà chez moi, choix du produit | Feuille de la ligne |
| `/liste` : vider la liste | Feuille « Mes listes », avec confirmation |
| `/liste` : vérifier un envoi incertain | L'onglet Drive ouvre directement la feuille de vérification |
| `/liste` : préciser les produits | Même feuille que le bilan, ouverte depuis l'onglet Drive |
| `/liste` hors parcours | L'adresse mène à `/ma-liste` |
| Bilan du parcours, même composant que `/liste` | Inchangé, déplacé dans `components/` |
| « Parcourir le catalogue » | Reste dans l'ajout |

### Onglets

La cible est **Liste · Cuisine · Commandes** **[Angelo]**. Ce lot n'a pas encore de quoi
remplir les deux derniers. Il passe donc à **Liste · Recettes · Drive** ; Recettes
deviendra Cuisine et Drive deviendra Commandes quand leurs lots arriveront
**[choix]**. Les trois barres de navigation (téléphone, Duo, iPad) suivent.

## Livraison

1. **Essai de la pile** sur simulateur. Point d'arrêt.
2. **Migration Supabase**, compatible avec les versions installées. Appliquée après
   accord d'Angelo.
3. **Écran, noms et dates** en JavaScript. Captures iPhone, Duo et iPad montrées à
   Angelo avant toute publication. À publier avant toute modification de `ios/` : une
   mise à jour ne s'installe que sur un build à l'empreinte identique.
4. **Widget**, dans un build Xcode Cloud. Captures montrées avant le push.
   Le correctif Siri, déjà en service par mise à jour, doit être committé avant ce
   build : sans cela, le nouveau build reviendrait à l'ancien comportement.

L'app doit tolérer un widget ancien (il lit toujours `name` et `detail`), et le
nouveau widget une app qui n'envoie pas encore les nouveaux champs (nom complet, icône
de secours, aucune date).

## Vérifications

- **JavaScript** : noms courts, réunion des lignes, ordre,
  rayons, `ajouteLe` sur chaque chemin d'ajout, fusion entre deux appareils, lecture
  par un ancien schéma.
- **SQL**, à côté de `supabase/tests/ajouts_directs.sql` : un autre foyer ne lit rien,
  un membre parti ne lit plus rien, révision périmée refusée, ticket en retard signalé, ajout Siri visible dans
  le ticket, ancien format accepté.
- **Swift**, dans `tests/native/` : anciens fichiers relus, priorité entre copie locale
  et distante, surcouche des ajouts, libellés de date, découpage en pages.
- **Simulateurs iPad, iPhone et Duo** : tous les formats, clair, sombre et teinté,
  grands caractères, liste vide, 3, 23 et 60 produits, mise à jour par-dessus
  l'ancienne version.
- **Appareils réels**, par Angelo : pile sur l'iPad, ajout Siri sur l'iPad vu ensuite
  sur le téléphone.

## Laissé à qui construit

Découpage des fichiers, forme exacte des tables et du ticket, choix des quarante
icônes, dessin du papier en SwiftUI, animation de la feuille, textes d'aide de la pile.
Les retouches visuelles passent par la skill `impeccable` et se comparent aux
maquettes.
