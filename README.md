# BAKA – Draft (étape 8 : responsive, classement, 5 langues, base réorganisée)

## Lancer en local
VS Code → extension **Live Server** → clic droit sur `docs/index.html` → *Open with Live Server*.
(Les modules ES ne marchent pas en `file://`.)

## Configurer Firebase (gratuit, plan Spark, sans carte bancaire)
1. https://console.firebase.google.com → **Ajouter un projet** (désactive Google Analytics).
2. **Build → Authentication → Commencer** → onglet *Sign-in method* : active **Anonyme** et **Google** (choisis ton e-mail d'assistance).
3. Authentication → **Settings → Authorized domains** : ajoute `127.0.0.1` et `TONPSEUDO.github.io`. (`localhost` est déjà présent.)
4. **Build → Realtime Database → Créer** : choisis la région Europe, mode **verrouillé**. Onglet **Règles** : colle le contenu de `firebase/database.rules.json` puis **Publier**.
5. **Paramètres du projet (roue dentée) → Vos applications → </> Web** : enregistre l'app, copie l'objet `firebaseConfig` dans `docs/js/config/firebase-config.js`. Vérifie que `databaseURL` est présent (sinon copie l'URL affichée en haut de Realtime Database).

## Déployer sur GitHub Pages
Repo GitHub → pousse le dossier → **Settings → Pages → Branch: main, dossier /docs**.

## Structure de la base Realtime Database
```
users/{uid}                     profil : name, createdAt, stats{games,wins,totalPower,bestTeam,lastGame}
lobby/{code}                    annuaire des rooms (true) : sert uniquement à lister sans télécharger les rooms entières
rooms/{code}/
   settings                     name, universe, cards, budget, maxPlayers, spectators, isPublic, passHash, timer{on,sec},
                                status (waiting|playing), host, hideSpecChat, emptySince
   players/{uid}                name, role (player|spectator), joinedAt, online (présence), bot/level pour le bot
   chat/{id}                    messages {uid,name,role,text,at} et événements {type:'sys',key,params,at} (traduits à l'affichage)
   game | deck | reveal         partie en cours (état, cartes tirées, instant de départ de la révélation)
```
Chaque information n'existe qu'à un seul endroit : la présence est dans le joueur, le chat et la partie sont dans la room
(ils disparaissent avec elle), les paramètres ne sont pas recopiés dans l'annuaire.

**Migration depuis une ancienne version :** dans la console Firebase (Realtime Database → Données), supprimez les nœuds
`roomList`, `presence`, `chat` et `rooms` (anciennes rooms de test). Gardez `users`. Puis republiez `firebase/database.rules.json`.

## Langues
Français, English, Deutsch, Italiano, Español (`docs/js/i18n/*.js`). Choix mémorisé dans le navigateur, détecté au premier lancement.
Ajouter une langue : créer `xx.js` avec les mêmes clés que `fr.js`, l'importer dans `i18n/index.js` (dictionnaire + liste LANGS).
Les événements du chat sont stockés comme clés : chaque joueur les lit dans sa langue.

## Style, mode sombre et composants Sakuga
L'interface s'inspire de https://sakuga-vfx.vercel.app/gallery/ en gardant ses effets de ressort et d'impact pour les interactions et le jeu, avec une palette lavande/rose, une typographie nette, des surfaces légères et des contours fins. L'accueil met en avant la création et la découverte de rooms ; les mises en page s'adaptent aux écrans mobiles.
Palette et mesures : `docs/css/tokens.css` (variables `--sk-*` compatibles avec Sakuga) ; `docs/css/polish.css` harmonise les composants dans les vues du site. Le bloc `html[data-theme="dark"]` définit le mode sombre,
choisi avec l'interrupteur de l'en-tête, mémorisé, et par défaut celui du système.

**Composants Sakuga (les 11).** Bouton, toggle, slider, checkbox, radio, champ, onglets, évaluation, progression, toast et bulle d'aide sont utilisés partout :
boutons de toute l'interface, interrupteurs et curseurs des paramètres, mise (curseur), onglets de l'accueil et des résultats, barre de progression de la révélation,
note de fin de partie, notifications, aides « ? ». Les fichiers ne sont pas dans le dépôt : téléchargez-les tels quels avec

    node tools/get-sakuga.mjs

(ils arrivent dans `docs/vendor/`, ne les modifiez pas). Ils sont chargés par des balises `<script>` classiques (`docs/js/ui/sakuga.js`), sauf `toggle.js` (≈ 500 Ko) qui arrive en arrière-plan.
Un composant absent est remplacé par une version simple qui garde la même API : le site fonctionne, sans les effets. Les effets s'éteignent avec `prefers-reduced-motion`
(sous Windows : Paramètres > Accessibilité > Effets visuels > Effets d'animation).

## Personnages
`tools/power/<univers>.json` : puissance /10 000 par personnage (9 univers : One Piece, Naruto, Dragon Ball, Bleach, Jujutsu Kaisen, Hunter x Hunter,
Demon Slayer, My Hero Academia, Attack on Titan). `node tools/build-characters.mjs` fusionne avec AniList ; l'appariement est tolérant
(ordre des mots libre, alias AniList, clé d'un seul mot si elle ne désigne qu'un personnage). Il liste les clés sans correspondance et `missing-power.json`.

**Boucle pour ajouter des personnages :** lancez `node tools/build-characters.mjs`, ouvrez `tools/missing-power.json` (les personnages populaires sans puissance, avec leur nom exact AniList),
ajoutez-les dans `tools/power/<univers>.json` (clé = ce nom, valeur = puissance /10 000), puis relancez. Le seuil de popularité est `minFavourites` dans `tools/universes.json`.
