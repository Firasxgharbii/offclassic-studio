# OffClassic Loyalty Studio V1

## Utilisation

Ouvrir /loyalty-studio ou /en/loyalty-studio. Les treize entrées de navigation donnent accès au studio, aux données disponibles et aux limites des modules en préparation. Le menu se replie dans l’éditeur. La session du compte commercial reste valable.

Créer une carte vierge ou choisir Heritage, Maison, Atelier, Social, District ou Privilege. Chaque texte, ligne et motif se sélectionne séparément. Glisser depuis la palette ou utiliser les boutons. Les propriétés permettent aussi de régler les coordonnées, les dimensions, la rotation, la police, le centrage et l’opacité au clavier. Le texte se modifie dans les propriétés. Les flèches déplacent la sélection. Ctrl ou Commande + Z annule, avec Maj rétablit. Historique de 40 modifications pendant la session d’édition.

Importer un PNG, JPEG ou WebP de 2 Mio et 12 mégapixels maximum. Le navigateur décode puis réduit le fichier à 900 pixels de grand côté. Le serveur revalide les PNG avec Sharp. Limites supplémentaires de 1,5 million de caractères par image encodée, 80 calques et 2,9 Mo par document. Le JSON versionné permet de reprendre un projet. Le PNG est destiné à la présentation.

En mode local, un seul brouillon est partagé par les utilisateurs du même profil navigateur. Éviter les données personnelles et exporter avant de quitter ou de changer de modèle. Une session connectée sauvegarde des révisions et restaure la dernière de l’organisation. Aucun enregistrement automatique.

## Données et limites

Le compte propriétaire sert d’organisation. La migration additive 003_loyalty suit 002_workflow. Le mode PGlite initialise les tables manquantes. Aucune migration sur PostgreSQL externe. Le schéma Prisma décrit les relations et l’API utilise les requêtes paramétrées existantes. Le propriétaire et les gestionnaires enregistrent, les employés consultent. Les affectations se font en base. Le journal des révisions conserve auteur, organisation, date et document. Il ne couvre pas toutes les lectures. Les écritures de points restent dans le compte propriétaire, avec registre atomique et identifiant de requête pour les reprises du formulaire. Les anciens appels sans identifiant restent compatibles et sans dédoublonnage.

Les totaux portent sur les cartes actives. Les listes et la recherche QR par collage ou lecteur USB couvrent les 100 premières cartes. Aucune capture caméra. Les libellés des cartes servent de liste de membres. Les récompenses se débitent en points dans le compte. Tampons, remise, récompense, VIP, abonnement et coupon sont des types de design sans automatisation. Les abonnements commerciaux conservent leur parcours existant. Campagnes et succursales restent à implémenter.

Les deux adaptateurs de src/server/wallet.ts préparent des champs natifs et refusent l’émission. L’aperçu mobile est libre et ne garantit pas le rendu fournisseur. Restent les identifiants, certificats, signatures, autorisations, ressources graphiques et tests sur appareils. Aucun paiement ni déploiement.

Les quotas en mémoire sont propres au processus. Avant montée en charge, prévoir stockage séparé des images, rétention des révisions, quotas distribués, tests concurrents sur PostgreSQL et revue des permissions.

## Audit npm

Le registre a signalé 20 vulnérabilités, dont 2 critiques (Next.js et cross-spawn), 13 élevées, 4 modérées et 1 faible. Ces résultats incluent les dépendances transitives et ne déterminent pas à eux seuls l’exposition en production. Prioriser Next.js (16.5.2 proposé par npm), remonter la chaîne cross-spawn et tester Sharp 0.35.6 séparément. La suggestion Prisma 6.12.0 ferait reculer le projet depuis la version 7. Aucun correctif forcé ni changement de dépendance. Refaire l’audit après mises à jour et avant publication.

## Vérifications locales réussies

- npm run lint, npx tsc --noEmit, npx prisma validate et npm run build (82 pages statiques). TypeScript a été relancé après la régénération des types Next.
- npm test (74 tests) et npm run test:api (scénario intégré sur PGlite en mémoire, droits intercomptes, révisions et reprise de crédit).
- node scripts/loyalty.mjs avec Playwright et Chrome sur le build local, API anonyme interceptée. Anglais à 1280 px et français à 390 px, mouvements réduits. Création, texte, duplication, annulation et rétablissement, sauvegarde locale, restauration, téléchargement PNG, aperçu et largeur de page. Le test ne vérifie pas la fidélité pixel par pixel, les gestes tactiles ni la connexion à PostgreSQL distant.
