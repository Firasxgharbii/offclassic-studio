# OffClassic Studio

Site public B2B canadien. Next.js App Router, TypeScript, React et Tailwind CSS. Utiliser Node 24 et npm ci sur une nouvelle installation.

- npm run dev lance le serveur local.
- npm run lint vérifie le code.
- npm run build génère les pages.
- npm test contrôle les fichiers du dernier build. Relancer le build après chaque modification.
- npm run start:local sert le build sur localhost avec PGlite. Utiliser http://localhost:3000 pour respecter le contrôle d’origine.

Le catalogue et les coordonnées sont dans src/catalog.ts. Les routes françaises sont à la racine et les routes anglaises sous /en. Le panier utilise sessionStorage. La soumission enregistrée passe par /api/studio. Le lien mailto reste disponible sans enregistrement ni pièce jointe.

## Exploitation locale

Sans DATABASE_URL, le mode STUDIO_LOCAL=1 ouvre .local/studio et applique les migrations 001 et 002 au premier démarrage concerné. Utiliser un seul processus et sauvegarder cette base serveur arrêté avant mise à niveau. Une DATABASE_URL définie est prioritaire. PostgreSQL externe exige des migrations séparées. Aucune connexion externe n’est nécessaire pour les tests.

Créer deux comptes distincts pour essayer le parcours client et administrateur. Pour promouvoir un compte local, arrêter le serveur puis utiliser `node scripts/promote.mjs UUID` avec l’identifiant du profil prévu pour l’administration. Redémarrer et consulter Produits pour les tarifs indicatifs en cents CAD. Laisser le champ vide pour conserver le prix sur demande. Les offres fermes du parcours local sont saisies séparément dans Soumissions. Actualiser le compte client pour voir une nouvelle offre. Les demandes invitées sont traitées manuellement.

Les scripts npm run test:db et npm run test:api testent PGlite en mémoire. npm run test:commerce utilise le build, Chrome et un serveur de test éphémère sur 127.0.0.1:35492. Aucun encaissement ni courriel automatique. Voir NIGHT_REPORT.md pour les limites.

Le visuel original public/form.webp est généré par node scripts/sculpture.mjs avec sharp fourni par Next. L’ancien code non versionné est conservé localement dans .original, exclu de Git.

Avant diffusion, vérifier les coordonnées, tester la navigation au clavier, les largeurs 375, 768 et 1440 px et l’ouverture du courriel dans les deux langues. Voir ROADMAP.md pour la suite.

## Typographie
Les polices latines sont servies par next/font/local depuis les paquets Fontsource. Les licences SIL OFL 1.1 et les mentions des auteurs sont dans public/licenses. Instrument Serif compose les titres droits et italiques, Bodoni Moda la devise et la mention Studio, Manrope le texte et Geist Mono les repères. Les tracés de la signature sont dans src/components/Signature.tsx.

Après le build, npm run test:visual ouvre Chrome local avec Playwright, charge le HTML et les ressources du build sans serveur, contrôle le débordement horizontal et enregistre les captures dans .next/visual. Chrome doit être installé.
