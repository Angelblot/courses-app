# Courses sur iPhone Duo et iPad

L’accueil, les recettes et Ma liste utilisent la largeur disponible après les zones sûres. Deux panneaux apparaissent à partir de 720 points utiles, avec une hauteur minimale de 480 points. Le seuil augmente avec la taille du texte. Le bouton Siri ouvre le mode d’emploi et les réglages. L’invocation vocale passe par les App Intents du système.

## Mise en service

1. Tester puis appliquer la migration Supabase `20261012090000_liste_cuisine.sql` après `20260914141753_securiser_acces_foyer.sql`. Elle ajoute une table vide avec une ligne par foyer, protégée par RLS. Le test transactionnel est dans `supabase/tests/liste_cuisine.sql`.
   Appliquer ensuite `20261229170000_ajouts_directs.sql` (test : `supabase/tests/ajouts_directs.sql`). Sans elle, les ajouts attendent l’ouverture de Courses. Après la mise à jour, ouvrir Courses une fois sur chaque appareil pour activer l’envoi direct.
2. Construire une nouvelle version iOS signée depuis le workspace Xcode existant avec le groupe `group.com.coursesapp.mobile` sur les deux cibles. Les changements natifs nécessitent une nouvelle installation ou une mise à jour TestFlight. Conserver les fichiers Swift du dépôt.
3. Sur chaque appareil connecté, ouvrir Réglages → Siri et widget → Partager la liste avec le foyer. La première connexion fusionne les brouillons. Désactiver le partage laisse les données déjà partagées dans le foyer et une copie sur l’appareil.
4. Ajouter le widget « Ma liste ». Il remplace « Ma liste · Cuisine » : un widget déjà posé devient le ticket. Il montre 4 produits en petit, 8 par page en moyen, 24 en grand et 36 en très grand. Au format moyen, on empile plusieurs exemplaires réglés sur des pages différentes ; Réglages → Siri et widget explique comment. Toucher le ticket ouvre la liste, « + » ouvre l’ajout, rien ne coche un achat. « Les essentiels » reste disponible.
5. Pour un produit du catalogue, dire « Siri, ajoute crème fraîche dans Courses ». Pour une saisie libre, dire « Siri, ajoute un produit dans Courses » puis donner le nom et confirmer. La phrase générique « ajoute à ma liste de courses » peut passer par Rappels si une liste est reliée.

## Synchronisation

Le widget affiche une copie locale du compte actif, sans session Supabase. Quand la liste est partagée avec le foyer, il la remplace par le ticket du foyer à chaque rafraîchissement, et Siri et le widget déposent leurs ajouts directement dans `liste_cuisine`, sans ouvrir Courses (`ios/TableeShared/TableeEnvoi.swift`, fonction `recevoir_ajouts`). L’autre appareil les voit à sa prochaine lecture, toutes les six secondes au premier plan.

- **Jeton d’ajout.** Chaque appareil en crée un au premier lancement connecté et le garde dans le trousseau partagé par l’app et le widget. Le serveur n’en connaît que l’empreinte. Il permet d’ajouter et de lire le ticket, c’est-à-dire des noms, des icônes et des dates d’ajout, jamais de retirer. Il cesse de fonctionner quand la personne quitte le foyer, et l’appareil l’oublie à la déconnexion ou à l’arrêt du partage.
- **Sans réseau.** L’ajout reste en attente sur l’appareil. Il repart à la prochaine actualisation du widget, au prochain ajout ou à l’ouverture de Courses. Le serveur retient les identifiants reçus : un renvoi ne crée pas de doublon.
- **Affichage du widget.** À chaque rafraîchissement, le widget envoie les ajouts en attente puis lit le ticket du foyer (`lire_ticket`). Les ajouts et les achats faits ailleurs y apparaissent donc sans ouvrir Courses, au moment choisi par iOS : le widget demande 30 minutes, ou 15 si le ticket est en retard ou si un ajout attend, et 2 si la copie de l’appareil est illisible, par exemple avant le premier déverrouillage. Un ticket en retard, ou des modifications locales pas encore synchronisées, laissent la copie de l’appareil. Sans liste à jour depuis 24 heures, le titre devient « Liste du 28 décembre ».
- **Liste privée.** Rien n’est envoyé.

La projection partagée contient les repas, les produits et les choix nécessaires à la liste. Les étapes de session, reçus d’import, comptes et drives restent locaux. Une mise à jour vérifie la révision serveur. Une collision entraîne une nouvelle lecture et une fusion par champ et identifiant au cycle suivant. Pour deux modifications concurrentes de la même valeur, la dernière écriture réconciliée l’emporte. Le partage est optatif. Sans migration, les brouillons locaux restent utilisables.

## Recette native

- Exécuter `sh tests/native/check-widget-store.sh` sur macOS puis compiler les cibles Courses et TableeWidget.
- Changer la taille de la fenêtre pendant une recherche, la modification des portions et le cochage. Vérifier également l’affichage avec une grande taille de texte.
- Tester une liste vide, un ajout vocal libre, un produit connu, plus de 24 articles et le retour depuis le widget. Contrôler le changement de compte, la déconnexion et le retour hors ligne sans doublons.
- Sur deux appareils du même foyer, cocher une ligne sur le téléphone et ajouter un produit sur l’iPad. Vérifier que les deux changements se retrouvent après synchronisation.

## Un nom pour plusieurs produits

Dans Réglages → Siri et widget, écrire « café », sélectionner par exemple le moulu et le déca, puis enregistrer. Les associations utilisent les phrases des fiches produits du foyer. Ouvrir Courses sur l’appareil qui doit écouter pour actualiser son catalogue. Dire « Siri, ajoute du café dans Courses ». Le raccourci générique « Ajoute un produit dans Courses » continue de demander le nom.

Sur iPhone et iPad, vérifier que les deux produits apparaissent dans le widget puis dans la liste après ouverture. Un café déjà présent garde sa quantité si elle est supérieure. Vérifier aussi une expression spécifique comme « déca », un troisième café non sélectionné et la suppression de l’association. Après une erreur réseau, vérifier la sélection et enregistrer à nouveau si nécessaire.
