# Apple Wallet · PassKit

Utiliser un compte Team autorisé, créer le Pass Type ID, générer la demande de certificat et obtenir le certificat de signature ainsi que la chaîne intermédiaire WWDR correspondante. Installer hors du dépôt le certificat PEM, la clé privée PEM et l’intermédiaire. Définir APPLE_PASS_ID, APPLE_TEAM_ID, APPLE_CERT, APPLE_KEY, APPLE_WWDR, APPLE_KEY_PASSWORD si nécessaire et APPLE_PASS_SECRET stable, aléatoire et d’au moins 32 octets. Utiliser des chemins absolus. Prévoir le renouvellement et l’alerte d’expiration. Le numéro de série reprend l’UUID de carte. Le test CMS local ne valide pas la confiance Apple. Tester sur appareil l’ajout, les enregistrements, l’actualisation, le retrait et la révocation via /api/studio/wallet. Contrôler l’accès HTTPS entrant et la connexion HTTP/2 sortante à APNs. Voir [création d’un pass](https://developer.apple.com/documentation/walletpasses/building-a-pass) et [service de mise à jour Apple](https://developer.apple.com/documentation/WalletPasses/adding-a-web-service-to-update-passes).

1. Dans [Certificates, Identifiers & Profiles](https://developer.apple.com/help/account/capabilities/create-wallet-identifiers-and-certificates/), enregistrer un identifiant pass.* et commander le certificat associé à la demande de signature. Garder la clé ayant servi à cette demande. Relever le Team ID du compte.
2. Pour un fichier DER, convertir avec `openssl x509 -inform DER -in pass.cer -out pass.pem`. Faire de même pour le WWDR émetteur. APPLE_CERT vise pass.pem, APPLE_WWDR l’intermédiaire et APPLE_KEY la clé privée correspondante en mode 0600. Conserver le secret HMAC dans un coffre et sa sauvegarde chiffrée. Le remplacer invalide les jetons existants.
3. Fournir la même configuration au Web et au worker avec STUDIO_ORIGIN en HTTPS sans barre finale. Préserver Authorization et les méthodes HTTP sous /api/studio/wallet/v1/.

## Contrôle hors ligne

Depuis la version construite, sous le compte de service avec son environnement chargé, lancer la commande suivante. Avec Node 24, on peut aussi ajouter `--env-file=/etc/offclassic/web.env` avant le chemin du script si le fichier est lisible par ce compte et au format dotenv. Ne jamais rendre un fichier privé public pour ce test.

```sh
node scripts/diagnose.mjs apple
```

Le code 1 signale un contrôle en échec, 2 une erreur d’usage. Le code 0 confirme seulement les vérifications locales. Le champ `providerVerified` reste faux. Corriger chaque échec puis redémarrer les services concernés après autorisation.

## Recette sur environnement autorisé

1. Exécuter `node scripts/pass.test.mjs`, puis le diagnostic sous les deux identités. Vérifier la date, le sujet et la chaîne si un contrôle échoue.
2. Sur iPhone, ouvrir une carte inscrite et utiliser le bouton Apple. Contrôler le POST /api/studio/wallet/apple/{publicId}, le fichier .pkpass et l’ajout effectif. Contrôler l’inscription de l’appareil sous v1/devices, sans journaliser les jetons.
3. Créditer puis dépenser un avantage. Vérifier le traitement WalletJob, la récupération sous v1/passes et les valeurs à l’écran. Tester retrait et révocation séparément. Bloquer la mise en service si les tâches s’accumulent ou si le pass ne change pas.
