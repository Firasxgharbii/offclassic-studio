# Stripe · Environnement de test uniquement

Employer uniquement des identifiants de test. Dans la console de test Stripe, activer le portail et configurer la destination HTTPS /api/billing. Fournir STRIPE_SECRET_KEY de test, STRIPE_TEST_WEBHOOK et STUDIO_ORIGIN au serveur Web. Configurer un forfait dans Administration puis le sélectionner dans Abonnements. Les montants en unités mineures, la devise, l’intervalle et l’essai sont transmis au serveur Checkout. Vérifier la devise et les minimums admis dans le compte Stripe avant activation. STRIPE_TEST_MONTHLY, STRIPE_TEST_ANNUAL et STRIPE_TRIAL_DAYS restent des paramètres historiques de secours sans catalogue. Utiliser les forfaits V4 pour rattacher correctement les quotas.

Dans le même environnement de test, utiliser une clé serveur sk_test_ et le secret whsec_ propre à la destination. Un secret de relais CLI ne convient pas à une destination Dashboard. Préserver les octets du POST et Stripe-Signature au proxy. Ne jamais fournir ces valeurs au navigateur ou au worker Wallet.

Activer checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.finalized, invoice.paid et invoice.payment_failed. La signature couvre le corps brut. Les événements réels sont refusés. Les événements sont dédoublonnés par identifiant, horodatés et rapprochés avec la souscription dans la même transaction. Les états en retard ne doivent pas réactiver un contrat annulé. Vérifier les renouvellements avec horloge de test, l’expiration d’essai, la mise à jour des moyens de paiement, les doubles ouvertures de Checkout avec clés différentes et les changements de formule depuis le portail. Ne pas activer des modifications de prix dans le portail sans rapprochement des métadonnées. Aucun Checkout hébergé ni portail fournisseur n’a été exécuté ici. Voir [webhooks Stripe](https://docs.stripe.com/webhooks) et [événements d’abonnement](https://docs.stripe.com/billing/subscriptions/webhooks).

## Contrôle hors ligne

Depuis la version construite, sous le compte de service avec son environnement chargé, lancer la commande suivante. Avec Node 24, on peut aussi ajouter `--env-file=/etc/offclassic/web.env` avant le chemin du script si le fichier est lisible par ce compte et au format dotenv. Ne jamais rendre un fichier privé public pour ce test.

```sh
node scripts/diagnose.mjs stripe
```

Le code 1 signale un contrôle en échec, 2 une erreur d’usage. Le code 0 confirme seulement les vérifications locales. Le champ `providerVerified` reste faux. Corriger chaque échec puis redémarrer les services concernés après autorisation.

## Recette sur environnement autorisé

1. Exécuter `node scripts/club.test.mjs` puis `node scripts/operations.test.mjs`. Conserver le mode test. Vérifier l’URL de retour et le montant sur la page hébergée avec une organisation fictive.
2. Après autorisation de recette fournisseur, effectuer un cycle avec moyens de test uniquement. Comparer identifiants de souscription, statut, facture, devise et plafonds avec la console. Une redirection réussie seule ne prouve aucun règlement.
3. Renvoyer le même événement depuis le tableau de bord test. Vérifier une seule écriture, puis simuler impayé et annulation et vérifier les accès. En cas de rejet, contrôler l’heure, le secret de destination et la transmission du corps brut. Toute divergence bloque la sortie.
