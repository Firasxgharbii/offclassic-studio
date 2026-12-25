# OffClassic Loyalty Studio V2

Ce jalon prolonge la V1 sur /loyalty-studio et /en/loyalty-studio. Aucune publication, transaction financière ou migration de production.

## Mesures et données

Le compte propriétaire reste la frontière d’organisation. La migration additive 004_metrics indexe les écritures et date les nouvelles cartes. Les anciennes conservent une date inconnue. Les migrations 003 et 004 sont nécessaires sur PostgreSQL. Les tests utilisent PGlite en mémoire.

Le total en circulation et le solde portent sur les cartes non révoquées à présent. Les filtres couvrent les 7, 30 ou 90 derniers jours glissants. Les émissions datées sont regroupées en 7 ou 10 intervalles chronologiques. L’activité compte les cartes ayant une écriture, y compris celles révoquées depuis. La proportion de cartes avec plusieurs écritures est un indicateur d’usage. Elle ne mesure pas la rétention de personnes uniques. Crédits, débits et huit dernières opérations viennent du registre. Les installations Wallet, les adhésions uniques et les récompenses confirmées restent inconnues.

## Parcours

Les styles partagés définissent couleurs, typographies, espacement, états de focus, notifications, formulaires, dialogues et listes. Le menu compact et la barre basse donnent accès aux actions fréquentes. Les animations respectent la réduction des mouvements. Les manifestes FR et EN et le service worker limité à la navigation du studio permettent un écran de reconnexion hors ligne. Aucune mise en cache applicative des données privées. Un enregistrement local volontaire utilise toujours le profil navigateur partagé.

Les dix modèles couvrent dix secteurs. Onde, Escale, Pulse et Marché complètent les six compositions V1. Recherche, favoris locaux, collections, aperçu et duplication sont disponibles. Fabric est chargé à l’ouverture de l’éditeur. Les panneaux disposent de réglages de largeur et de tiroirs mobiles. Cocher plusieurs calques puis déplacer l’un sur le canevas pour les déplacer ensemble. Grouper conserve cette liaison. La rotation et le redimensionnement restent individuels. La grille de 10, 20 ou 40 px aimante les centres. Motifs à pois et à rayures, duplication clavier, export PNG 3× et JSON. La sauvegarde automatique est facultative après six secondes sans modification. Enregistrer avant de quitter. Les comptes autorisés peuvent rappeler les douze dernières révisions.

Les membres disposent d’une recherche parmi les cent premières cartes et d’un QR de carte existante. Le propriétaire peut confirmer un mouvement de points. Les gestionnaires peuvent enregistrer les designs, les employés les consulter. La caméra exige getUserMedia et BarcodeDetector. Le collage et le lecteur USB restent disponibles. Les brouillons de campagne sont temporaires et exportables en texte. Les abonnements et le profil renvoient au compte commercial.

## Dépendances

npm audit a évolué de 20 alertes à 13, puis 4, 3 et enfin 0 sur 609 paquets. Correctifs compatibles sans force, Next.js et eslint-config-next 16.5.2, Sharp 0.35.6 et surcharge ciblée effect 3.22.1 pour @prisma/config. Réévaluer la surcharge lors de la prochaine mise à jour Prisma. Le processus enfant TypeScript de Next ne renvoyait aucun JSON dans cet environnement. Le réglage useTypeScriptCli désactivé sélectionne l’API TypeScript avec vérification stricte. Un audit sans alerte ne garantit pas la sécurité de l’application.

## Contrôles

ESLint, npx tsc --noEmit, Prisma validate et build webpack réussis. 82 pages statiques générées. npm test valide les 74 parcours historiques. Les suites API et base de données passent. Les assertions couvrent les droits interorganisations, la reprise d’un crédit, les refus de solde négatif et les agrégats d’un crédit de 20 et d’un débit de 5.

Playwright utilise Chrome avec mouvements réduits, build local et API interceptée. Les 13 sections en français sont parcourues à 320, 360, 390, 430, 768, 1024, 1280, 1440 et 1920 px. Aucun dépassement horizontal du document sur ces 117 cas. Les captures montrent l’état anonyme. Les interactions de l’éditeur sont testées en anglais à 1280 px et en français à 390 px. Le contrôle de largeur ne détecte pas toutes les superpositions internes.

## Limites et suite

- Firefox, WebKit et Lighthouse absents de l’environnement. Aucun score de performance. Installation PWA, caméra physique, gestes multipoints, mode paysage sur appareil et lecteurs d’écran à vérifier.
- À compléter dans l’éditeur, les repères dynamiques entre objets, la transformation collective complète, les dégradés, les polices externes sous licence et vingt créations supplémentaires. Les favoris restent propres au navigateur.
- Les aperçus Apple et Google sont illustratifs. Aucune émission signée ni notification. Restent à créer l’inscription publique avec QR dédié, l’espace client, les tampons transactionnels, l’attribution automatique des récompenses et la preuve du consentement marketing.
- L’envoi marketing, les succursales, l’administration des affectations d’équipe et le parcours Stripe test ne sont pas livrés. Les abonnements commerciaux existants sont conservés. Avant mise en production, prévoir quotas distribués, pagination au-delà de cent cartes, gestion des conflits entre onglets, rétention des versions et tests PostgreSQL concurrents.

## Captures

| Section | Ordinateur | Mobile |
|---|---|---|
| Vue d’ensemble | [1440 px](loyalty-captures/1440-0.png) | [390 px](loyalty-captures/390-0.png) |
| Design Studio | [1440 px](loyalty-captures/1440-1.png) | [390 px](loyalty-captures/390-1.png) |
| Modèles | [1440 px](loyalty-captures/1440-2.png) | [390 px](loyalty-captures/390-2.png) |
| Clients | [1440 px](loyalty-captures/1440-3.png) | [390 px](loyalty-captures/390-3.png) |
| Cartes numériques | [1440 px](loyalty-captures/1440-4.png) | [390 px](loyalty-captures/390-4.png) |
| Programmes | [1440 px](loyalty-captures/1440-5.png) | [390 px](loyalty-captures/390-5.png) |
| Récompenses | [1440 px](loyalty-captures/1440-6.png) | [390 px](loyalty-captures/390-6.png) |
| Scanner | [1440 px](loyalty-captures/1440-7.png) | [390 px](loyalty-captures/390-7.png) |
| Campagnes | [1440 px](loyalty-captures/1440-8.png) | [390 px](loyalty-captures/390-8.png) |
| Statistiques | [1440 px](loyalty-captures/1440-9.png) | [390 px](loyalty-captures/390-9.png) |
| Établissements | [1440 px](loyalty-captures/1440-10.png) | [390 px](loyalty-captures/390-10.png) |
| Abonnements | [1440 px](loyalty-captures/1440-11.png) | [390 px](loyalty-captures/390-11.png) |
| Paramètres | [1440 px](loyalty-captures/1440-12.png) | [390 px](loyalty-captures/390-12.png) |

Le dernier passage Playwright a également validé, avec données de test interceptées, la saisie et la confirmation d’un débit refusé (409), la fermeture du dialogue au clavier, la recherche par code QR et la duplication du modèle Escale après recherche. Les permissions réelles sont couvertes séparément par scripts/api.test.mjs.
