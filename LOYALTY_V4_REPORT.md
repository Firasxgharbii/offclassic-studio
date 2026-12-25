# OffClassic Loyalty Studio V4

**Décision proposée — réserver cette version à la préproduction.** Le parcours métier local est opérationnel. Les essais sur les services tiers, sur le VPS cible et sur appareils physiques restent ouverts. Aucun serveur distant modifié, déploiement, paiement réel ou notification à un client. Les captures et les mesures utilisent exclusivement des données synthétiques.

## Console et périmètre

Ouvrir /loyalty-admin ou /en/loyalty-admin depuis Paramètres après connexion avec un compte doté du rôle de plateforme admin. Le rôle admin d’une équipe de commerce ne donne pas accès à cette API. Une session ordinaire ne reçoit aucune donnée de la console. Les deux pages statiques ne contiennent que l’interface.

| Vue | Actions opérationnelles |
|---|---|
| Entreprises | Comptes clients par pages de 25, nombre de cartes émises, suspension et réactivation du club, attribution d’un forfait manuel avec essai éventuel |
| Établissements | Volumes du journal et modification du nom |
| Utilisateurs | Comptes, rôles et fermeture des sessions actives |
| Cartes | Date, solde de points, révocation irréversible avec confirmation |
| Abonnements | État, échéance d’essai, référence Stripe et total brut des factures test payées dédupliquées par identifiant de facture et regroupées par devise |
| Incidents | Ouverture et résolution manuelles |
| Journal | Historique des actions avec auteur, organisation, date et détails |
| Intégrations | Présence des paramètres, tentatives, erreurs et relance des tâches épuisées |
| Forfaits | Création et modification des prix mensuels et annuels en unités mineures, devise sur trois lettres, durée d’essai et cinq quotas |
| Modèles | Aperçu et contrôle de la visibilité dans le catalogue. Les créations déjà enregistrées restent utilisables |
| Paramètres | Exiger un forfait et suspendre la distribution des campagnes |

Les statistiques distinguent les cartes émises et celles encore actives. Les montants Stripe sont des écritures de test. Ils ne représentent ni des recettes commerciales ni un résultat net après remboursements. Aucune source bancaire réelle n’a été raccordée. Une suspension porte sur le club. Elle ne résilie ni un contrat Stripe ni le compte de commerce historique. La console ne permet pas d’usurper une session, de promouvoir un administrateur ni de réinitialiser un mot de passe. Elle ne remplace pas un outil complet de gestion des identités. Le masquage d’un modèle agit sur le catalogue et ne constitue pas une licence d’accès aux formes.

### Contrôles commerciaux

La migration 007_operations ajoute des tables, fonctions, index et déclencheurs. Les créations sont contrôlées dans la transaction PostgreSQL, avec verrou sur le contrat. Les clients sont les cartes d’adhésion actives liées à Pass, et non une mesure de personnes physiques uniques. Les cartes comprennent aussi les cartes historiques non révoquées. Les autres compteurs sont les établissements, les adhésions d’employés et les campagnes depuis le début du mois UTC. Un dépassement annule les écritures associées. Une valeur zéro interdit les nouvelles ressources correspondantes.

Sans contrat, les comptes historiques restent autorisés tant que l’option d’obligation est désactivée. Attribuer les contrats avant de l’activer. Le mode manuel propose un essai ou un accès actif sans facturation. Un contrat inactif ou expiré bloque les nouvelles ressources. L’historique reste conservé et les opérations sur cartes existantes restent possibles, sauf suspension du club. Modifier un forfait change les plafonds des contrats rattachés. Les prix modifiés concernent les futurs passages en caisse. Les contrats Stripe existants ne sont pas réécrits.

## Performances réellement mesurées

PostgreSQL 14.25 natif sur Linux, socket Unix privé sans écoute TCP, shared_buffers de 96 Mio et pool Node de six connexions. Machine partagée de 8 processeurs logiques et environ 7,4 Gio de mémoire. Base initiale de 1 000 entreprises, 100 000 cartes avec Pass et 1 000 000 d’écritures. Distribution uniforme de 100 membres par entreprise. Échauffement de 500 requêtes puis trois séries de 10 000 requêtes sans temps de réflexion. Les percentiles incluent l’attente du pool.

| Clients logiques | Connexions max. | Durée | p50 | p95 | p99 | Requêtes/s | Erreurs | CPU Node | Pic RSS Node cumulé |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 6 | 1,409 s | 13,32 ms | 16,23 ms | 17,32 ms | 7 097 | 0 % | 1 082 ms | 78,4 Mio |
| 250 | 6 | 1,306 s | 31,17 ms | 36,26 ms | 46,49 ms | 7 657 | 0 % | 899 ms | 80,3 Mio |
| 500 | 6 | 1,259 s | 61,60 ms | 69,41 ms | 72,26 ms | 7 945 | 0 % | 732 ms | 91,8 Mio |

Le script scripts/load-v4.mjs mesure 70 % de lectures de carte avec contrôle d’organisation, 20 % de consultations des huit dernières écritures sur 30 jours et 10 % de crédits atomiques simplifiés avec journal Entry. La consommation Node est celle du générateur de charge, le pic RSS est cumulatif. Le CPU et la RAM du serveur PostgreSQL n’ont pas été isolés. Le plan EXPLAIN ANALYZE de l’activité a utilisé Card_owner_issued_idx et Entry_card_created_idx, un tri top-N et environ 2,03 ms pour l’exemple instrumenté. Les index ajoutés couvrent aussi les recherches par libellé, les accès d’équipe, le journal par type, les échéances et la file. La pagination centrale utilise LIMIT/OFFSET. Les pages profondes et les agrégats globaux demandent une nouvelle mesure avec des comptes très asymétriques.

Ces essais courts mesurent le chemin Node–SQL local. Ils ne valident pas 500 sessions HTTP, la capacité du VPS, l’envoi Wallet, les gros imports, le trafic de pointe prolongé ni le coût de l’authentification. Le pool est saturé avant 500 clients logiques. La hausse des temps d’attente est visible. Prévoir une charge de plusieurs heures avec le vrai proxy et un trafic réaliste avant de dimensionner.

### Concurrence et récupération

- scripts/benchmark-v4.sh a créé une base neuve, exécuté les migrations, chargé les données, produit une archive personnalisée et restauré dans une autre base. Après échauffement et charge, les deux bases ont donné 1 000 comptes, 100 000 adhésions, 1 003 050 écritures et un solde cumulé de 1 003 050. Même somme de contrôle SQL sur les identifiants et motifs. Base de 184 Mio, archive d’environ 9,4 Mio.
- scripts/verify-pg-v4.sh a rejoué ops/backup.sh et ops/restore.sh avec vérification SHA-256. Les mêmes volumes ont été retrouvés dans une nouvelle base. Sur huit connexions possibles, 32 tentatives de création pour une place restante et 32 validations d’un seul avantage ont donné une réussite dans chaque série. Le cluster a été arrêté.
- Il s’agit d’une vérification logique sur données synthétiques. Les rôles, clés, fichiers de configuration, archives externes et objectifs de délai de rétablissement ne sont pas couverts par cette archive.

## Exploitation sur VPS Hostinger, sans déploiement

Les fichiers de ops/ sont des exemples à adapter. Le routage et les droits doivent être vérifiés sur une machine de préproduction. Les scripts de charge ciblent uniquement le cluster jetable local .local/v4. Ne jamais les raccorder au VPS commercial.

1. Créer un compte système offclassic sans privilèges, des répertoires de versions dans /srv/offclassic/releases et un lien current. Prévoir un compte de migration PostgreSQL distinct, un compte applicatif limité et un compte de sauvegarde en lecture. Filtrer le réseau, interdire l’accès public à 3000 et 5432, restreindre SSH et n’exposer que le domaine prévu. Appliquer les principes de ops/postgresql.conf sur une instance maintenue et dédiée. Restreindre pg_hba.conf, utiliser SCRAM et une connexion vérifiée si la base est distante.
2. Préparer Node 24, npm, PostgreSQL avec ses outils clients, Nginx, OpenSSL, zip et curl. Construire une version immuable avec npm ci, npx prisma validate, npm run lint, npx tsc --noEmit, npm run build et les tests. Garder jiti pour scripts/wallet-worker.mjs. Vérifier le budget mémoire avant de lancer plusieurs builds. Préparer .local privé et .next/cache accessibles au processus.
3. Configurer les fichiers /etc/offclassic/web.env et wallet.env en partant de ops/environment.example. Les conserver hors Git avec des droits minimaux. Fournir DATABASE_URL, STUDIO_ORIGIN HTTPS sans barre finale et DB_POOL_MAX. Compter le pool de chaque processus, y compris le worker. STUDIO_LOCAL et STUDIO_TEST doivent être absents. Les profils de monitor.env et backup.env utilisent PGSERVICE, PGSERVICEFILE et PGPASSFILE avec les droits adaptés. BACKUP_PATH doit viser un emplacement privé comme /var/backups/offclassic. La page publique ne reçoit jamais les clés.
4. Avant migration, sauvegarder et restaurer en préproduction. Vérifier l’historique avec npx prisma migrate status, notamment si les scripts initiaux ont été appliqués manuellement. Exécuter npx prisma migrate deploy uniquement sur la cible approuvée. Les déclencheurs, contraintes et fonctions SQL doivent être préservés lors de toute évolution. Prévoir le temps de création des index. Ne pas utiliser db push pour reconstruire cette base.
5. Adapter ops/nginx.conf au domaine et à la chaîne TLS, puis vérifier avec nginx -t. Le proxy remplace les en-têtes de provenance. Activer TRUST_LOCAL_PROXY uniquement lorsque Next est inaccessible directement. Conserver des journaux sans corps, jetons ni arguments de requête. Voir [module proxy Nginx](https://nginx.org/en/docs/http/ngx_http_proxy_module.html).
6. Contrôler les unités systemd fournies, chemins de Node et droits Unix compris. Démarrer offclassic-web puis offclassic-wallet. Vérifier /api/health localement. Activer les minuteries offclassic-backup et offclassic-monitor. Le contrôle local vérifie la base, le processus Wallet et les tâches bloquées. Les erreurs sont journalisées dans journald. Relier les échecs des unités et les événements JSON à une alerte externe avec astreinte. Ajouter une sonde extérieure indépendante. Aucun canal d’alerte n’a été contacté.
7. La minuterie de sauvegarde vise 02 h 30 UTC. Chiffrer et transférer les archives hors machine selon une politique de rétention approuvée. Tester régulièrement la restauration vers un service distinct nommé restore_… avec le même fichier archive et son fichier .sha256. L’outil crée une base neuve et n’efface aucune base existante. Vérifier les rôles et permissions puis les comptes, soldes, registres, contraintes et tâches avant toute bascule. Garder les workers désactivés sur la copie. Voir [pg_dump](https://www.postgresql.org/docs/16/app-pgdump.html) et [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html).
8. Pour une mise à jour, préparer une nouvelle version à côté de la précédente, exécuter les contrôles et sauvegarder. Suspendre le worker le temps de la bascule, changer le lien current, redémarrer, contrôler la santé, l’inscription et le solde puis reprendre la file. En cas de régression, revenir au lien précédent si le schéma reste compatible. Sinon arrêter les écritures et restaurer dans une base distincte. Réconcilier les événements postérieurs à l’archive et obtenir une décision de bascule avant tout remplacement.

## Intégrations à activer en préproduction

### Wallet et file durable

Le serveur conserve les cibles Apple enregistrées et les objets Google demandés. Les déclencheurs ajoutent un travail par carte et fournisseur quand changent les points, les tampons, un avantage, le nom du commerce, le programme ou l’état de suspension. Les variations rapprochées se regroupent. Le worker lit le dernier solde, réserve une tâche avec un bail de trois minutes et utilise SKIP LOCKED. Une mise à jour survenue pendant le traitement conserve sa propre génération. L’appel fournisseur se fait hors transaction de caisse. Le cycle examine aussi les expirations des avantages chaque minute.

En cas d’erreur, le délai initial est de 30 secondes et double jusqu’à un plafond de 3 600 secondes. À huit tentatives la tâche reste visible dans Intégrations pour relance. Le délai maximal de réservation permet une reprise après interruption. La livraison est susceptible d’être répétée. Le tableau de diagnostic indique la présence des paramètres, sans conclure à la validité du certificat ou à une livraison. Les cartes Apple existantes sont reprises depuis PassDevice. Les objets Google antérieurs sans inscription dans WalletTarget nécessitent une nouvelle demande d’ajout. Le lien Google ne prouve pas l’installation. Le prototype V1 src/server/wallet.ts n’est pas utilisé pour l’émission. Le traitement opérationnel est dans src/server/passes.ts, src/server/jobs.ts et scripts/wallet-worker.mjs.

**Apple.** Utiliser un compte Team autorisé, créer le Pass Type ID, générer la demande de certificat et obtenir le certificat de signature ainsi que la chaîne intermédiaire WWDR correspondante. Installer hors du dépôt le certificat PEM, la clé privée PEM et l’intermédiaire. Définir APPLE_PASS_ID, APPLE_TEAM_ID, APPLE_CERT, APPLE_KEY, APPLE_WWDR, APPLE_KEY_PASSWORD si nécessaire et APPLE_PASS_SECRET stable, aléatoire et d’au moins 32 octets. Utiliser des chemins absolus. Prévoir le renouvellement et l’alerte d’expiration. Le numéro de série reprend l’UUID de carte. Le test CMS local ne valide pas la confiance Apple. Tester sur appareil l’ajout, les enregistrements, l’actualisation, le retrait et la révocation via /api/studio/wallet. Contrôler l’accès HTTPS entrant et la connexion HTTP/2 sortante à APNs. Voir [création d’un pass](https://developer.apple.com/documentation/walletpasses/building-a-pass) et [service de mise à jour Apple](https://developer.apple.com/documentation/WalletPasses/adding-a-web-service-to-update-passes).

**Google.** Ouvrir un compte émetteur, activer Google Wallet API et autoriser le compte de service sur l’émetteur. Renseigner GOOGLE_ISSUER_ID, GOOGLE_SERVICE_EMAIL et GOOGLE_KEY_FILE, chemin privé vers la clé RSA PEM. Vérifier STUDIO_ORIGIN en HTTPS et l’accessibilité des ressources. Le serveur signe l’assertion OAuth et le lien d’ajout, crée ou met à jour l’objet et peut le rendre inactif. Tester en mode démonstration puis faire approuver les classes et vérifier sur appareil les objets déjà émis. Les changements de marque au niveau de la classe existante et l’affichage de plusieurs avantages nécessitent encore une recette. Voir [ajout sur le Web](https://developers.google.com/wallet/retail/loyalty-cards/web) et [mise à jour de l’objet Google](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject/patch).

### Stripe

Employer uniquement des identifiants de test. Dans la console de test Stripe, activer le portail et configurer la destination HTTPS /api/billing. Fournir STRIPE_SECRET_KEY de test, STRIPE_TEST_WEBHOOK et STUDIO_ORIGIN au serveur Web. Configurer un forfait dans Administration puis le sélectionner dans Abonnements. Les montants en unités mineures, la devise, l’intervalle et l’essai sont transmis au serveur Checkout. Vérifier la devise et les minimums admis dans le compte Stripe avant activation. STRIPE_TEST_MONTHLY, STRIPE_TEST_ANNUAL et STRIPE_TRIAL_DAYS restent des paramètres historiques de secours sans catalogue. Utiliser les forfaits V4 pour rattacher correctement les quotas.

Activer checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.finalized, invoice.paid et invoice.payment_failed. La signature couvre le corps brut. Les événements réels sont refusés. Les événements sont dédoublonnés par identifiant, horodatés et rapprochés avec la souscription dans la même transaction. Les états en retard ne doivent pas réactiver un contrat annulé. Vérifier les renouvellements avec horloge de test, l’expiration d’essai, la mise à jour des moyens de paiement, les doubles ouvertures de Checkout avec clés différentes et les changements de formule depuis le portail. Ne pas activer des modifications de prix dans le portail sans rapprochement des métadonnées. Aucun Checkout hébergé ni portail fournisseur n’a été exécuté ici. Voir [webhooks Stripe](https://docs.stripe.com/webhooks) et [événements d’abonnement](https://docs.stripe.com/billing/subscriptions/webhooks).

## Recette et sécurité

| Vérification | Résultat observé |
|---|---|
| npm audit | 0 vulnérabilité connue signalée pour l’application. Les outils de mesure dans .local sont distincts |
| ESLint, tsc --noEmit, Prisma validate, git diff --check | Réussis |
| npm run build et npm test | 85 pages statiques générées et 74 tests historiques réussis |
| npm run test:api et npm run test:db | Les deux scénarios intégrés passent |
| node scripts/club.test.mjs | 4 scénarios réussis dont doubles validations, rôles, crédit, parrainage, consentement, restauration de version et webhook de test |
| node scripts/pass.test.mjs | 2 scénarios réussis pour les modèles et la signature CMS éphémère |
| node scripts/operations.test.mjs | 2 scénarios réussis pour quotas, annulation en transaction, file, renouvellement, échec, résiliation, sessions, images, origine et limitation |
| node scripts/commerce.mjs | Création de compte, devis, logo, historique, carte, QR, points et déconnexion sur serveur local réussis |
| node scripts/visual.mjs | 74 parcours historiques × 5 largeurs, 370 contrôles de débordement sans dépassement |
| node scripts/loyalty.mjs | 13 sections × 9 largeurs, 117 contrôles réussis. Édition, annulation, restauration, PNG, erreurs, formulaires et clavier |
| node scripts/club-browser.mjs | 11 vues centrales × 9 largeurs, 99 contrôles réussis. Carte client vérifiée aux neuf largeurs, plus deux profils tactiles Chromium en portrait et paysage |

Les neuf largeurs sont 320, 360, 390, 430, 768, 1024, 1280, 1440 et 1920 px. Les cinq historiques sont 320, 390, 768, 1024 et 1440 px. Les contrôles de largeur du document ne détectent pas toutes les coupures internes. Chrome/Chromium était disponible. Firefox, WebKit et les appareils physiques ne l’étaient pas.

La recette a créé des comptes fictifs, attribué un essai administrateur de sept jours, sélectionné le forfait dans l’interface, personnalisé et enregistré la carte, configuré le lieu et publié le programme. Le navigateur a produit le PDF et testé l’inscription tactile. Une interruption simulée de la requête de consentement a affiché le message d’indisponibilité. Le commerçant a crédité un point et validé l’avantage. La consultation client et les statistiques ont été contrôlées avant la visite de la console. Le scénario utilise les vrais gestionnaires avec appels interceptés, sessions de test et PGlite. Le test commerce emploie le serveur Next local. Une impression papier, une souscription Stripe hébergée et un scan par caméra physique restent à essayer.

Tests de refus pour accès interentreprises, non-administrateur, origine étrangère, session expirée, répétition d’opération, crédits invalides et limites de ressources. Les entrées de dessin refusent les URL et les faux PNG. Les requêtes utilisent des paramètres liés, les vues SQL sont choisies dans une liste fermée et les valeurs textuelles sont rendues par React. Les cibles externes d’émission sont définies par le serveur. Ces contrôles défensifs ne constituent pas un audit indépendant d’injection, XSS, SSRF ou d’autorisation. La limitation applicative est en mémoire par processus. La preuve de consentement et les destinataires des offres ont été testés sans envoi réel. Les comptes administratifs nécessitent une protection supplémentaire, notamment MFA ou contrôle d’accès en amont. Les clés, données de session et sauvegardes ne doivent jamais apparaître dans les captures ou journaux.

### Lighthouse

Lighthouse 13.9.0, un passage par profil sur /loyalty-studio anonyme, build de production sur boucle locale. Les scores sont limités à cette page et à ces conditions.

| Profil | Performance | Accessibilité automatisée | Bonnes pratiques | LCP | CLS | Blocage total |
|---|---:|---:|---:|---:|---:|---:|
| Mobile | 97 | 100 | 100 | 0,9 s | 0 | 200 ms |
| Ordinateur | 100 | 100 | 100 | 0,3 s | 0 | 0 ms |

Le script scripts/lighthouse-v4.sh attend Lighthouse installé séparément dans .local/v4/measurement. Il démarre un serveur temporaire sur 127.0.0.1. Ces mesures ne représentent ni le studio Fabric en édition ni une connexion mobile réelle. Elles ne certifient pas la conformité d’accessibilité.

## Revue graphique et captures

Les trente cartes ont été examinées dans la collection. Les modèles restent des calques éditables. Le contrôle de schéma a couvert les deux langues et la page blanche. Les motifs groupés se dissocient dans l’éditeur. La revue visuelle ne remplace pas un contrôle colorimétrique de chaque export ni un essai manuel de chaque poignée de sélection.

| Modèle | Observation ou intervention |
|---|---|
| Heritage | Titre suisse sur fond sombre et diagonales à conserver |
| Maison | Séparation du titre et du grain par filet vertical |
| Atelier | Titre fin sur ovales, à contrôler avec des noms longs |
| Social | Titre réduit et déplacé pour dégager la rosace |
| District | Bandes coupées volontairement en bord perdu, titre dégagé |
| Privilege | Cadre fin et losange, composition centrée |
| Onde | Boucles latérales indépendantes du titre |
| Escale | Encadrement concentrique à contrôler en très petit format |
| Pulse | Alternance des hauteurs des barres, titre à gauche |
| Marché | Frises haute et basse, titre central lisible |
| Coupe | Motif vertical et titre en deux zones |
| Sillage | Titre réduit et décalé sous l’éventail, catégorie coiffure corrigée |
| Grain | Réduction du titre au bord gauche, catégorie café corrigée |
| Midi | Demi-disque et horizon, lettres inversées |
| Iris | Pétales et titre espacés, catégorie beauté corrigée |
| Bloc | Damier et cartouche central, catégorie mode corrigée |
| Rivage | Titre remonté et vagues abaissées, catégorie hôtel corrigée |
| Tempo | Frise oblique remplacée par un rythme vertical traversé d’une ligne, catégorie sport corrigée |
| Panier | Entrelacs à droite, catégorie commerce corrigée |
| Écrin | Losanges et lettres espacées, catégorie VIP corrigée |
| Lame | Obliques latérales et titre à droite |
| Mèche | Tracé en éventail léger, catégorie coiffure corrigée |
| Filtre | Forme d’entonnoir et goutte, catégorie café corrigée |
| Table | Assiette recadrée à gauche, filet séparateur |
| Rosée | Motif décroissant, catégorie beauté corrigée |
| Fibre | Titre en deux lignes et trame, catégorie mode corrigée |
| Suite | Arche ouverte, catégorie hôtel corrigée |
| Circuit | Piste oblique avec bandeau central, catégorie sport corrigée |
| Comptoir | Motif de barres décoratif, catégorie commerce corrigée |
| Nacre | Médaillon circulaire, catégorie VIP corrigée |

Les aperçus séparent la carte Web libre et les champs de présentation des deux Wallets. Aucun QR de démonstration n’est utilisable comme une carte réelle.

- [Administration ordinateur](loyalty-captures/v4-admin-0-1440.png) et [mobile](loyalty-captures/v4-admin-0-390.png)
- [Forfaits](loyalty-captures/v4-admin-8-1440.png), [file et diagnostics](loyalty-captures/v4-admin-7-390.png) et [journal](loyalty-captures/v4-admin-6-1440.png)
- [Collection](loyalty-captures/1440-2.png), [éditeur](loyalty-captures/390-1.png) et [aperçus](loyalty-captures/1440-4.png)
- [Publication](loyalty-captures/v4-publish.png) et [affiche PDF locale de test](loyalty-captures/v4-poster.pdf)
- [Profil iPhone 13](loyalty-captures/v4-iPhone13.png) et [profil Pixel 7](loyalty-captures/v4-Pixel7.png)

## Checklist avant commercialisation

- [x] Tests locaux, migration additive sur base jetable, charge SQL et restauration de données synthétiques.
- [x] Console, contrôles de capacité et reprise après erreur de livraison simulée.
- [ ] Valider la configuration Nginx et systemd sur le VPS de préproduction. Le contrôle systemd est resté limité par le bac à sable. Aucun service n’a été installé.
- [ ] Centraliser les alertes, tester l’indisponibilité depuis une autre machine, le renouvellement TLS, les sauvegardes chiffrées hors site et le retour arrière.
- [ ] Tester le trafic HTTP prolongé, les campagnes volumineuses, les pics d’inscription, les pannes du worker et les délais réels de chaque fournisseur.
- [ ] Valider cartes et révocations sur iOS et Android, les interfaces sur Safari et Firefox, la récupération d’accès sur un autre appareil et la lecture au clavier avec technologie d’assistance.
- [ ] Approuver tarifs, conditions d’essai, règles de suspension et plafonds. Réconcilier le portail, les factures, les changements de formule et les reprises de Checkout dans Stripe test.
- [ ] Vérifier les habilitations par établissement, les accès aux données personnelles, la conservation des journaux, les consentements, les mentions et les procédures de suppression. Les rôles d’équipe restent valables à l’échelle de l’entreprise.
- [ ] Réaliser une revue de sécurité indépendante et la validation commerciale du propriétaire avant toute ouverture.
