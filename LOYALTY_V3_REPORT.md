# OffClassic Loyalty Studio V3

## État de livraison

Le parcours local fonctionne avec la base en mémoire. L’ouverture publique à des clients réels reste conditionnelle aux vérifications ci-dessous. Aucun déploiement, paiement, envoi marketing, appel d’émission auprès des fournisseurs ou changement sur une base externe.

## Parcours à reproduire

1. Ouvrir /account ou /en/account. Créer un compte avec le nom de l’entreprise, puis ouvrir /loyalty-studio ou /en/loyalty-studio. Le compte constitue l’organisation.
2. Choisir un des trente modèles ou la page blanche, importer le logo dans Design Studio et enregistrer sur le compte. Chaque composition contient des objets éditables. Les formats d’import et les limites de la V2 restent applicables.
3. Dans Programmes, renseigner le lieu, le type, le seuil, le statut VIP, la durée des avantages et leurs libellés. Publier utilise la dernière révision enregistrée. Le type de solde reste fixe pour éviter de réinterpréter un historique. Une nouvelle publication remplace le visuel et les conditions pour la suite. Une organisation dispose d’un programme actif.
4. Imprimer l’affiche ou l’enregistrer en PDF par le navigateur. Le QR encode le lien public dans la langue et sur le domaine courants. Une adresse localhost ne fonctionne pas sur le téléphone d’un autre appareil.
5. Le client ouvre le lien, choisit un pseudonyme et peut fournir le mois et le jour de naissance. Le consentement aux offres est distinct et révocable. Un témoin HttpOnly conserve l’accès pendant 180 jours. Le serveur conserve son empreinte. Le QR de caisse contient uniquement un identifiant de carte. Un second appareil ou la perte du témoin nécessite actuellement une nouvelle inscription. Aucune récupération d’identité ni preuve d’unicité de personne.
6. En caisse, lire le QR par caméra compatible, lecteur USB ou saisie, vérifier la carte, sélectionner le lieu et confirmer. Le registre applique la transaction au compte sélectionné. Révoquer depuis la rubrique Fidélité du compte propriétaire. Les anciennes cartes restent dans le parcours historique. Les cartes inscrites par le lien public utilisent exclusivement le moteur V3 pour les mouvements.
7. Dans Paramètres, le propriétaire crée un code d’invitation à usage unique valable 48 heures. Le transmettre confidentiellement au titulaire d’un autre compte, qui l’accepte depuis ses paramètres. Le propriétaire retire l’accès. Le caissier gère les mouvements, le gestionnaire peut aussi enregistrer les designs, l’administrateur d’entreprise peut en plus publier, gérer les lieux et lancer des offres. Les affectations portent sur tous les établissements de l’entreprise.

## Règles, confidentialité et contrôle

Les points et tampons sont saisis en unités. Le crédit est calculé en cents entiers arrondis vers le bas sur un achat saisi en cents. Il s’agit d’un solde interne sans versement monétaire. Le seuil récurrent et le statut VIP sont calculés sur les gains cumulés. La dépense de crédit ne réduit pas ce cumul. Les avantages expirent après le nombre de jours configuré et sont utilisables une fois. Les tampons restent cumulatifs. Le premier gain d’un filleul accorde la récompense au parrain. Le bonus anniversaire est accordé à l’ouverture le jour concerné en UTC, une fois par année. La date est déclarative.

Le journal conserve l’auteur, le lieu, la carte, le type et les détails de l’opération. Le serveur contrôle le rôle, le propriétaire et le lieu. Le verrou de ligne, les identifiants uniques et la mise à jour conditionnelle protègent le registre. Le délai de cinq secondes entre crédits réduit les répétitions accidentelles. Une nouvelle requête après ce délai avec une nouvelle clé peut créer un deuxième crédit. Vérifier le journal après une perte réseau. Les plafonds techniques sont de 10 000 unités de crédit et 50 avantages par transaction.

Les campagnes distribuent des coupons sur les cartes consentantes, pour tous les adhérents, les VIP, les anniversaires du jour ou les inactifs depuis trente jours. Aucun SMS ou courriel. Le retrait du consentement bloque les campagnes suivantes. Les avantages déjà distribués restent acquis. Les journaux disponibles dans l’interface sont bornés. Une revue des finalités, de la rétention, de l’accès aux données et des communications commerciales reste nécessaire. Aucune certification juridique.

Le rôle central existant admin dispose dans Paramètres d’une liste limitée à 200 comptes clients, avec suspension ou réactivation du club et journalisation. Cette suspension ne désactive pas le compte commercial historique. L’administration détaillée des utilisateurs, incidents, abonnements, modèles et fonctionnalités globales reste à construire.

## Configuration externe restante

Ne fournir les secrets qu’au processus serveur, hors dépôt. Configurer STUDIO_ORIGIN avec l’origine HTTPS exacte sans barre finale. Appliquer après revue les migrations additives 005_club et 006_wallet sur une copie de PostgreSQL ayant reçu 001 à 004. Les tables de test sont initialisées automatiquement par PGlite. Les clés étrangères et les contraintes SQL doivent être conservées lors de futures migrations Prisma.

### Apple Wallet

Enregistrer le Pass Type ID, créer une demande de certificat puis récupérer le certificat de signature et l’intermédiaire WWDR approprié. Configurer APPLE_PASS_ID, APPLE_TEAM_ID, APPLE_CERT, APPLE_WWDR, APPLE_KEY (chemins PEM absolus), APPLE_KEY_PASSWORD si nécessaire et APPLE_PASS_SECRET (secret aléatoire stable de 32 octets ou plus). Le serveur nécessite OpenSSL, zip et un répertoire .local privé inscriptible. Le code de src/server/passes.ts construit le manifeste, la signature détachée et le paquet. Le numéro de série est l’UUID de carte. La route /api/studio/wallet reçoit les enregistrements, retraits et demandes de mise à jour. Le service renvoie actuellement toutes les cartes enregistrées par appareil à chaque demande de changements. Tester la chaîne Apple, les appareils et APNs avant activation. Voir [construction du paquet](https://developer.apple.com/documentation/walletpasses/building-a-pass) et [service de mise à jour](https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes).

### Google Wallet

Activer l’API, obtenir un compte émetteur, autoriser le compte de service, fournir GOOGLE_ISSUER_ID, GOOGLE_SERVICE_EMAIL et GOOGLE_KEY_FILE (chemin PEM privé RSA). Les classes sont propres à l’organisation et les objets à la carte. Tester en mode démonstration puis faire approuver les classes, l’identité et les ressources hébergées avant publication. Le serveur échange une assertion OAuth signée, crée ou actualise l’objet et signe le lien d’ajout. Voir [ajout web](https://developers.google.com/wallet/retail/loyalty-cards/web) et [mise à jour de l’objet](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject/patch).

Les deux boutons restent masqués sans configuration. Les visuels libres de l’éditeur ne sont pas reproduits à l’identique dans les gabarits natifs. Les opérateurs doivent encore raccorder syncPass à une file durable après validation des opérations et des révocations, avec reprise sur erreur, nettoyage des jetons invalides et surveillance. Aucune propagation automatique garantie. La révocation locale bloque immédiatement la consultation et les opérations. La fonction de synchronisation sait produire le statut révoqué Apple et inactif Google.

### Stripe test

Configurer uniquement STRIPE_SECRET_KEY de test, STRIPE_TEST_MONTHLY et STRIPE_TEST_ANNUAL avec les identifiants de prix approuvés, STRIPE_TRIAL_DAYS et STRIPE_TEST_WEBHOOK. Activer le portail de test. Enregistrer /api/billing pour checkout.session.completed, customer.subscription.created, updated et deleted, invoice.finalized, invoice.paid et invoice.payment_failed. Le gestionnaire vérifie la signature du corps brut, refuse le mode réel et déduplique les événements. Il conserve les références et états utiles au rapprochement. Aucun tarif codé. Restent le rapprochement ordonné des événements, la gestion des droits et quotas par forfait, les renouvellements et relances opérationnels, la protection contre plusieurs souscriptions parallèles et les essais de bout en bout dans Stripe. Voir [événements d’abonnement](https://docs.stripe.com/billing/subscriptions/webhooks).

## Résultats mesurés

- npm audit a rapporté zéro vulnérabilité connue après retrait du générateur PassKit qui introduisait deux alertes élevées. Aucun recours à --force.
- npm run lint, npx tsc --noEmit, npx prisma validate, npm run build et git diff --check réussis. Le build a généré 83 pages statiques.
- npm test a validé 74 parcours historiques. npm run test:api et npm run test:db ont chacun validé leur scénario intégré.
- node scripts/club.test.mjs a validé quatre scénarios couvrant tampons, points, crédit, seuils, anniversaire, parrainage, consentement, restauration de révision, droits, révocation et événements Stripe signés localement. Deux appels concurrents ont obtenu une réussite et un conflit sur le crédit puis sur l’utilisation d’une récompense. PGlite sérialise les transactions. Refaire les essais avec plusieurs connexions PostgreSQL.
- node scripts/pass.test.mjs a validé les trente modèles et la page blanche dans chaque langue puis la signature CMS avec une clé et des certificats éphémères de test. La chaîne de confiance Apple n’a pas été testée.
- node scripts/loyalty.mjs a parcouru les treize sections dans Chrome aux largeurs 320, 360, 390, 430, 768, 1024, 1280, 1440 et 1920 px, soit 117 vérifications de largeur du document. Le script utilise une API interceptée. Il teste aussi l’éditeur, la sauvegarde et la restauration locales, le téléchargement, les dialogues, le clavier et le refus d’un débit.
- node scripts/club-browser.mjs utilise les gestionnaires API réels avec une session et une base isolées. Enregistrement du design, publication, QR, inscription tactile et lecture du solde dans Chrome aux neuf largeurs. Les captures QA utilisent uniquement des données de test.
- Firefox et WebKit indisponibles. Les appareils physiques, le réseau réel, le stockage des témoins hors interception, la reprise complète après perte de base et la charge multi-entreprises ne sont pas validés. Prévoir limitation distribuée, protections antifraude, secours de connexion et sauvegarde restaurée avant ouverture commerciale.

## Captures locales

[Publication](loyalty-captures/v3-publish.png) · [Carte client](loyalty-captures/v3-member.png) · [Modèles](loyalty-captures/1440-2.png) · [Éditeur mobile](loyalty-captures/390-1.png)
