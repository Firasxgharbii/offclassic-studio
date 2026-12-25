# OffClassic Studio
## Audit initial
Next 16.1.1, React 19, compilateur React, TS strict et Tailwind 4 conservés. Lint initial réussi. Une page française, directives CSS anciennes, liens et sitemap sans routes correspondantes, image sociale absente, projets et coordonnées de démonstration. Aucun test ni service de données.
## Version publique
- [x] Accueil, navigation, catalogue, six départements et SEO FR/EN
- [x] Préparation de demandes par courriel et tests de navigation
- [ ] Avant publication, confirmer domaine et boîte de réception, vérifier dépendances, navigateurs, accessibilité, performance et contenus juridiques
## Étapes suivantes
- [ ] Portfolio après réception de travaux approuvés et droits de diffusion
- [ ] Configurateur avec variantes, quantités, fichiers privés, règles de prix et validation serveur
- [ ] Soumissions persistantes, protection anti-abus, consentement, notifications et suivi
- [ ] Comptes par organisation, rôles client et administrateur, journal d’audit, tableaux de bord
- [ ] Commandes liées aux soumissions acceptées, fournisseurs, achats, production et livraison
- [ ] Factures CAD et taxes validées, adaptateur Stripe côté serveur, événements signés et idempotents, rapprochement et remboursements
- [ ] Abonnements synchronisés avec la facturation, registre de points par organisation, cartes NFC et QR révocables

## Direction typographique
- [x] Signature vectorielle originale, titres Instrument Serif, devise Bodoni Moda, textes Manrope et détails Geist Mono
- [x] Signatures FR et EN, palette ivoire, animations par masque, lettres et mots avec réduction des mouvements
- [x] Contrôle Chrome des 18 routes à 320, 390, 768, 1024 et 1440 px
- [ ] Compléter les essais sur appareils physiques et sur Safari et Firefox

## Cycle commercial local
- [x] Migration Prisma PostgreSQL et exécution locale avec PGlite
- [x] API de comptes, sessions, demandes, CRM, fournisseurs, commandes, brouillons et fidélité
- [x] Tests des droits et de la séparation des comptes en mémoire
- [x] Intégration des parcours dans les pages et contrôles Chrome
- [x] 26 fiches FR/EN, recherche et catégories, panier de session, aperçu SVG et import de logo
- [x] Compte, contacts et suivi, tableau de bord administrateur et cartes QR
- [x] 74 routes et 370 contrôles de largeur sur la version compilée

## Jalon du 14 décembre 2026 · parcours commercial local
- [x] Estimation par quantité à partir du tarif indicatif administré en cents CAD, prix sur demande par défaut
- [x] Consentement horodaté, contrôle et réencodage serveur des aperçus PNG
- [x] Offres révisables et historique, décision du compte propriétaire, commande unique après acceptation
- [x] Étapes de livraison contrôlées et cumul des brouillons plafonné au montant accepté
- [x] Demandes d’abonnement, examen et retrait sans facturation
- [x] Révocation de carte et blocage des mouvements, conservation du registre
- [ ] Refaire les contrôles Chrome sur ce jalon. Port local et démarrage Chrome refusés dans la session
- [ ] Avant production, compléter l’audit avec les acteurs, les comptes multiutilisateurs, la pagination, les notifications et les contrôles anti-abus partagés
- [ ] Valider fiscalité, tarifs et modalités. Les intégrations de paiement, d’abonnement facturé, NFC et de stockage des originaux restent ouvertes

## Loyalty Studio V1 — 16 décembre 2026

- [x] Tableau de bord FR-CA / EN-CA, six modèles vectoriels et éditeur Fabric, export et restauration.
- [x] Révisions par organisation, permissions de lecture et écriture, tests API et Playwright.
- [ ] Avant production, traiter les avis npm, vérifier 003_loyalty sur PostgreSQL de préproduction, distribuer les quotas, limiter la rétention et tester la charge.
- [ ] Ajouter invitations et administration des équipes, pagination, campagnes, succursales et règles de programme au-delà des points.
- [ ] Valider les gabarits natifs et les autorisations Wallet séparément. Voir LOYALTY_REPORT.md.

## Loyalty Studio V2 — jalon produit

- [x] Indicateurs du registre filtrés sur 7, 30 et 90 jours, migration additive 004_metrics, dates historiques inconnues préservées.
- [x] Dix modèles, favoris, aperçu et recherche. Tiroirs mobiles, grille aimantée, déplacement groupé, versions et PNG 3×.
- [x] Parcours commerçant, caméra conditionnelle, manifestes et écran de repli hors ligne. Audit npm sans alerte avec les versions verrouillées.
- [ ] Compléter les campagnes consenties, équipes, succursales, adhésion publique, règles de tampons et récompenses. Valider les intégrations Wallet et Stripe test.
- [ ] Étendre à 30 modèles, tester sur appareils physiques et mesurer Lighthouse. Voir LOYALTY_V2_REPORT.md.

## Loyalty Studio V3 — parcours commerçant et client

- [x] Publication autonome de la dernière révision, QR et affiche, inscription mobile par navigateur, avantages, consentement et historique.
- [x] Trente modèles par langue et page blanche. Établissements, invitations, permissions par entreprise, caisse transactionnelle, coupons et journal.
- [x] Signatures locales de test et webhooks Stripe test, contrôles de double validation et de restauration de révision.
- [ ] Vérifier les migrations 005 et 006 et les verrous sur PostgreSQL de préproduction, restaurer une sauvegarde complète et valider les quotas.
- [ ] Finaliser les habilitations par lieu, la récupération de carte, les règles antifraude, l’administration globale et les limites d’abonnement.
- [ ] Valider les services Wallet et Stripe avec les comptes habilités et une file de mises à jour durable. Voir LOYALTY_V3_REPORT.md.

## Loyalty Studio V4 — préparation de production

- [x] Console FR-CA et EN-CA avec onze vues, forfaits configurables, restrictions en base et journal des modifications.
- [x] Traitement Wallet asynchrone par fournisseur, tentatives progressives et reprise administrative. Webhooks Stripe de test ordonnés et dédoublonnés.
- [x] Recette locale, essais de concurrence, charge SQL avec 1 000 entreprises, 100 000 adhérents et 1 000 000 d’écritures initiales. Sauvegarde et restauration dans une base neuve.
- [x] Préparer les fichiers VPS dans ops/ et les mesures dans LOYALTY_V4_REPORT.md.
- [ ] Préproduction isolée avec HTTPS, PostgreSQL cible, vérification des droits Unix et PostgreSQL, rotation des secrets, supervision hors machine et test de retour arrière.
- [ ] Valider Checkout test, les certificats Apple, le compte émetteur Google, les notifications et la révocation sur appareils physiques. Vérifier les droits d’administration avant ouverture.
- [ ] Mesurer la charge HTTP prolongée et les files avec latences fournisseur, effectuer la revue de confidentialité et tester les scénarios de perte d’appareil et de panne réseau.

## V5 · Audit de sortie

- [x] Recette HTTP à deux sessions, correction de la sélection en caisse, diagnostic local et guides fournisseurs et VPS.
- [ ] Lever les réserves de la [checklist](RELEASE_CHECKLIST.md) après revue du [rapport V5](LOYALTY_V5_REPORT.md).
