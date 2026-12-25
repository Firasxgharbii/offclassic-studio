# OffClassic Loyalty Studio · Recette V5

**Décision proposée — différer le lancement commercial.** Le parcours principal fonctionne localement. La [liste de sortie](RELEASE_CHECKLIST.md) distingue la recette restante des accès fournisseurs nécessaires. Aucun serveur distant modifié, aucun paiement, aucune migration de production.

## Anomalies corrigées

Le compte commerçant propose un accès direct au Studio même sans carte. En caisse, le code saisi et le résultat de recherche partagent désormais une seule sélection. Une modification invalide le résultat, y compris lors d’un retour au code initial. La confirmation présente le libellé de l’avantage. La caisse évite un solde nul trompeur et recharge les données après une opération.

## Résultats reproduits localement

| Contrôle | Observation |
| --- | --- |
| npm run lint, npx tsc --noEmit, npx prisma validate, npm run build, git diff --check | Succès |
| npm test | 74 réussites, aucun échec ni test ignoré |
| npm run test:api et npm run test:db | Succès sur données de test |
| scripts/club.test.mjs, operations.test.mjs et pass.test.mjs | Succès, dont isolation, rôle interdit, retrait d’employé, carte révoquée, consentement, signatures et rejeu Stripe, reprise Wallet, diagnostic expurgé et signature CMS locale |
| npm audit | 0 vulnérabilité signalée lors du contrôle, portée limitée aux avis connus |
| scripts/verify-pg-v4.sh | Sur PostgreSQL isolé, 1 succès sur 32 pour la dernière place et 1 sur 32 pour la même récompense. Concurrence SQL, sans mesure de débit HTTP |
| Restauration isolée | Somme vérifiée, archive de 9 806 400 octets. Comptages après restauration de 1 000 comptes, 100 000 membres, 100 000 cartes et 1 003 050 opérations. Les comptages seuls ne prouvent pas une égalité ligne par ligne |

## Parcours et rendu

Après compilation, exécuter `node scripts/release.mjs` sur un poste de test sans secrets, port 35496 libre, avec Chrome installé. Le test lance Next en mode production avec une base de test locale. Deux contextes Chromium indépendants communiquent par HTTP avec les gestionnaires réels. Le client tactile utilise le lien d’inscription de l’affiche. La caisse saisit la valeur du QR, change de carte et vérifie la disparition des commandes. Après le crédit de deux points, le client voit l’avantage, puis sa disparition et l’inscription dans l’historique après utilisation. Le test relit les deux points distribués par API. Aucun appel de paiement.

- [Avantage mobile](loyalty-captures/v5-benefit.png) et [statistiques](loyalty-captures/v5-statistics.png).
- Les scripts Chromium club-browser, loyalty, commerce et visual ont réussi. Les suites Studio et administration couvrent les largeurs 320, 360, 390, 430, 768, 1024, 1280, 1440 et 1920 px avec des données de recette. Le scénario club-browser intercepte les appels et vérifie également la génération PDF et une panne réseau. Le contrôle statique visual couvre 74 routes sur cinq largeurs sans débordement détecté, avec API simulée indisponible.
- Revue visuelle de la planche des 30 modèles, du [tableau de bord](loyalty-captures/1440-0.png), de [l’éditeur](loyalty-captures/1440-1.png), de [l’administration](loyalty-captures/v4-admin-0-390.png) et des cartes clients. Aucun défaut de composition bloquant relevé sur cet échantillon. Les tests de structure vérifient les modèles dans les deux langues. Les profils iPhone et Pixel sont émulés sous Chromium.
- [Firefox natif à 390 px](loyalty-captures/v5-firefox.png) montre le chargement initial uniquement. Moteurs Playwright Firefox et WebKit absents. Aucune conclusion sur Safari, la caméra ou l’impression physique. La couverture ne certifie pas chaque bouton et chaque combinaison de permissions.

## Intégrations

`node scripts/diagnose.mjs` a renvoyé 1 sans configuration fournisseur. Le contrôle reste hors ligne et retourne des codes et des booléens. Les tests de signature locaux ne prouvent ni l’émission Wallet ni la livraison de webhooks hébergés. Suivre les guides liés dans la checklist. Aucune nouvelle mesure de charge ou Lighthouse en V5.
