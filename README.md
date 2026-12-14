# OffClassic Studio

Site public B2B canadien. Next.js App Router, TypeScript, React et Tailwind CSS. Utiliser Node 24 et npm ci sur une nouvelle installation.

- npm run dev lance le serveur local.
- npm run lint vérifie le code.
- npm run build génère les pages.
- npm test contrôle les fichiers du dernier build. Relancer le build après chaque modification.
- npm start sert la version de production localement.

Le catalogue et les coordonnées sont dans src/catalog.ts. Les routes françaises sont à la racine et les routes anglaises sous /en. Le composant Quote prépare un lien mailto dans le navigateur. Aucun envoi serveur, stockage ou suivi. Le paramètre item contient le département et la position du produit. Stabiliser ces identifiants avant intégration commerciale.

Le visuel original public/form.webp est généré par node scripts/sculpture.mjs avec sharp fourni par Next. L’ancien code non versionné est conservé localement dans .original, exclu de Git.

Avant diffusion, vérifier les coordonnées, tester la navigation au clavier, les largeurs 375, 768 et 1440 px et l’ouverture du courriel dans les deux langues. Voir ROADMAP.md pour la suite.

## Typographie
Les polices latines sont servies par next/font/local depuis les paquets Fontsource. Les licences SIL OFL 1.1 et les mentions des auteurs sont dans public/licenses. Instrument Serif compose les titres droits et italiques, Bodoni Moda la devise et la mention Studio, Manrope le texte et Geist Mono les repères. Les tracés de la signature sont dans src/components/Signature.tsx.

Après le build, npm run test:visual ouvre Chrome local avec Playwright, charge le HTML et les ressources du build sans serveur, contrôle le débordement horizontal et enregistre les captures dans .next/visual. Chrome doit être installé.
