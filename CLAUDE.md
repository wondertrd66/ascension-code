# L'Ascension — appli code de la route

Application web installable (PWA) pour un adolescent de 15 ans multi-DYS et TDA, sur iPhone. Usage familial uniquement.

## Technique
- HTML, CSS et JavaScript sans framework ni étape de compilation : les fichiers du dépôt sont servis tels quels par GitHub Pages (branche `main`, racine).
- `sw.js` : cache hors connexion. Incrémenter `CACHE_VERSION` à chaque mise en ligne.
- Données (progression, espace parent, notifications) : Supabase, projet `ascension-code` (région Paris). Ne jamais mettre de clé secrète (service role) dans le dépôt : il est public.

## Règles de contenu impératives
- Aucune référence au père ; pas de situations mettant en scène des parents.
- Pas de référence à la moto.
- Le pseudo et l'avatar sont choisis par l'utilisateur : ne jamais afficher son vrai prénom.
- Ton ado et pro, jamais gamin. Jamais de « faux » : « Pas tout à fait ». Pas de rouge pour les erreurs.
- Questions d'entraînement originales : ne jamais copier la banque officielle.
- Personnages : Rivet, Pivot, Nova, Doc (originaux). Aucun personnage ou marque protégé.

## Accessibilité (DYS / TDA)
- Police Lexend, texte 20 px minimum, interligne 1,5, aligné à gauche, pas d'italique.
- Tout texte peut être lu à voix haute (synthèse vocale fr-FR, voix « Daniel » par défaut, vitesse réglable).
- Rien à écrire pour répondre : réponses à toucher. Boutons de 56 px minimum.
- Une idée par écran, sessions de 5 minutes, chrono désactivé par défaut.
- Chiffres toujours accompagnés d'une représentation visuelle.

## Méthode d'apprentissage
Toute fonctionnalité pédagogique applique `docs/methode-apprentissage.md` (récupération active, répétition espacée, entrelacement, double codage, exemples guidés, maîtrise avant d'avancer).

## Documents de conception
Dans le Projet claude.ai « Application mobile Code de la route pour les DYS & TDAH » : profil, contenu pédagogique, design.
