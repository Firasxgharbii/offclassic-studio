# OffClassic Studio — rapport du 14 décembre 2026

## État de livraison

Le parcours commercial fonctionne au niveau de l’API locale et le site bilingue compile. La validation dans un navigateur reste bloquée. Aucune mise en production, transaction réelle, modification système ou intervention dans un autre projet. Les tests ont utilisé des bases éphémères. Aucune migration n’a été lancée sur une base métier existante.

## Point de reprise

Le dernier commit visible était b86d864. Les changements non commités comprenaient déjà le catalogue de 26 fiches, le configurateur, le panier, les comptes, l’administration, les cartes QR, les styles et les scripts de navigation. Ces travaux ont été conservés. Les contrôles Chrome consignés précédemment dans ROADMAP.md concernent la version antérieure.

## Développement de la session

- **Catalogue et configurateur** — Un administrateur peut saisir un prix unitaire indicatif en cents CAD. Le configurateur multiplie le prix par la quantité et présente l’estimation avant taxes et livraison. Aucun prix inventé. Le serveur décode les aperçus PNG, limite chaque dimension à 160 pixels et réencode les images. Sharp est déclaré directement.
- **Soumissions** — Consentement obligatoire à l’enregistrement et date conservée en base. Le courriel texte reste facultatif. Le studio saisit le montant avant taxes et peut réviser une offre ouverte. Le compte propriétaire accepte ou refuse la version affichée. Une décision concurrente ou périmée est rejetée. Le journal SQL enregistre les changements d’état et de montant.
- **Administration et espace client** — Les commandes exigent une acceptation et restent uniques par demande. Le suivi avance de la confirmation à la production, puis à l’expédition et à la livraison. Le cumul des brouillons est réservé dans la même instruction SQL que leur création et plafonné au montant accepté. Les demandes invitées nécessitent un suivi manuel.
- **Fidélisation** — Révocation définitive avec confirmation, disparition du QR dans le compte, blocage des écritures et conservation du solde et de l’historique. Les demandes de service récurrent peuvent être déposées, examinées et retirées.
- **Présentation** — Libellés FR-CA et EN-CA, éléments natifs utilisables au clavier, estimation annoncée aux technologies d’assistance, montants en caractères éditoriaux, historique dépliable et grille adaptée aux petites largeurs. Aucune animation supplémentaire.
- **Données** — Migration prisma/migrations/002_workflow/migration.sql et schéma Prisma actualisés. Reprise des brouillons existants sans attribuer rétroactivement de consentement. Les anciennes offres sans montant doivent être rechiffrées avant décision. Les anciennes commandes sans montant accepté nécessitent un rapprochement manuel avant tout nouveau brouillon.
- **Documentation** — README.md décrit le mode local, les comptes et la promotion administrateur. ROADMAP.md sépare les acquis locaux des intégrations ouvertes.

## Vérifications

| Contrôle | Résultat |
| --- | --- |
| npm run lint | Réussi |
| npm run build | Réussi, TypeScript et génération de 80 pages Next compris |
| npm test | 74 routes réussies sur le dernier build |
| npm run test:db | Réussi, contraintes, migration avec données antérieures et adaptateur Stripe désactivé |
| npm run test:api | Réussi, authentification, séparation des comptes, logo valide et invalide, consentement, offres révisées, commandes, plafond de facturation, abonnements et cartes |
| prisma validate et git diff --check | Réussis |
| npm run test:commerce | Bloqué avant le parcours par listen EPERM sur 127.0.0.1:35492 |
| npm run test:visual | Bloqué au lancement de Chrome par setsockopt, Operation not permitted |

Les scripts Playwright restent à rejouer dans un environnement autorisant ces opérations. Le scénario commercial inclut désormais la case de consentement et la révocation. Vérifier aussi avec deux sessions distinctes le chiffrage, la décision et le suivi, au clavier et sur mobile. Les tests HTML ne vérifient pas le rendu interactif. Aucun contournement des permissions. Le répertoire .git est en lecture seule dans la session. Aucun commit, travaux conservés dans le dossier du projet, y compris les fichiers non suivis.

## Limites et priorités avant publication

1. Les comptes isolent les données par propriétaire. Il reste à gérer plusieurs collaborateurs par organisation, la vérification du courriel, la récupération de compte, les rôles fins et un audit complet avec acteur. La limitation de débit reste en mémoire par processus. Prévoir pagination, quotas, sauvegardes et politique de conservation.
2. Les tarifs sont indicatifs et les offres manuelles. Confirmer les règles commerciales, les taxes et les modalités. Les factures sont des brouillons. Aucun débit, remboursement, rapprochement, événement Stripe ou renouvellement automatique. Les demandes d’abonnement ne créent aucun contrat facturé.
3. Les logos conservés sont des aperçus accessibles au propriétaire et, pour les demandes, à l’administration. Aucun dépôt privé d’originaux de production. Les QR contiennent une référence interne. Aucune lecture NFC ni validation publique. La révocation bloque le registre local, sans effacer les copies du code déjà distribuées.
4. Aucun courriel automatique, achat fournisseur externe ou suivi transporteur synchronisé. Les utilisateurs doivent actualiser leur compte pour voir les changements. Vérifier domaine, boîte de réception, contenus juridiques, droits du portfolio, dépendances, accessibilité, performance et navigateurs avant diffusion.
