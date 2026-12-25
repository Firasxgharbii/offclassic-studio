# Google Wallet · Fidélité

Ouvrir un compte émetteur, activer Google Wallet API et autoriser le compte de service sur l’émetteur. Renseigner GOOGLE_ISSUER_ID, GOOGLE_SERVICE_EMAIL et GOOGLE_KEY_FILE, chemin privé vers la clé RSA PEM. Vérifier STUDIO_ORIGIN en HTTPS et l’accessibilité des ressources. Le serveur signe l’assertion OAuth et le lien d’ajout, crée ou met à jour l’objet et peut le rendre inactif. Tester en mode démonstration puis faire approuver les classes et vérifier sur appareil les objets déjà émis. Les changements de marque au niveau de la classe existante et l’affichage de plusieurs avantages nécessitent encore une recette. Voir [ajout sur le Web](https://developers.google.com/wallet/retail/loyalty-cards/web) et [mise à jour de l’objet Google](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject/patch).

1. Suivre [l’ouverture du compte émetteur](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/issuer-onboarding). Relever le numéro émetteur dans Google Pay & Wallet Console. Ne pas utiliser le numéro de projet Cloud.
2. Suivre [l’autorisation REST](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/auth/rest). Ajouter le client_email du compte de service aux utilisateurs de l’émetteur avec le rôle développeur. Autoriser les comptes testeurs.
3. Copier client_email dans GOOGLE_SERVICE_EMAIL. Extraire localement private_key du JSON en conservant les vrais sauts de ligne. GOOGLE_KEY_FILE désigne ce fichier PEM RSA non chiffré en mode 0600. Garder le JSON hors dépôt. Fournir ces variables avec GOOGLE_ISSUER_ID et STUDIO_ORIGIN aux deux services. Autoriser les sorties HTTPS vers OAuth et Wallet.

## Contrôle hors ligne

Depuis la version construite, sous le compte de service avec son environnement chargé, lancer la commande suivante. Avec Node 24, on peut aussi ajouter `--env-file=/etc/offclassic/web.env` avant le chemin du script si le fichier est lisible par ce compte et au format dotenv. Ne jamais rendre un fichier privé public pour ce test.

```sh
node scripts/diagnose.mjs google
```

Le code 1 signale un contrôle en échec, 2 une erreur d’usage. Le code 0 confirme seulement les vérifications locales. Le champ `providerVerified` reste faux. Corriger chaque échec puis redémarrer les services concernés après autorisation.

## Recette sur environnement autorisé

1. Sur Android connecté comme testeur, soumettre le POST /api/studio/wallet/google/{publicId} depuis la carte membre. Vérifier la redirection vers Google puis confirmer l’ajout et comparer classe, objet et solde. Ne pas conserver l’URL signée dans les journaux.
2. Créditer, consommer une récompense, attendre le worker et contrôler l’objet déjà ajouté. Révoquer et contrôler son état inactif. Vérifier les droits sur l’émetteur en cas de refus, la clé et l’heure système en cas de rejet OAuth.
3. Demander l’accès à la publication après validation. Lors d’une rotation, valider la nouvelle clé sur les deux services avant retrait de l’ancienne.
