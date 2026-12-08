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

## Style et effets (inspirés de Sakuga VFX)
Le site reprend le langage visuel de https://sakuga-vfx.vercel.app/gallery/ : deux tons plats + un trait d'encre, ombres décalées pleines, police italique grasse
(Nunito), accent rose, ressort avec dépassement sur les boutons et cartes, onomatopées (ドン) qui atterrissent trop grosses puis rétrécissent.
Palette et mesures : `docs/css/tokens.css` (variables `--sk-*` identiques à celles du site Sakuga ; les surcharger re-thématise tout).
Feuilles : `tokens.css`, `base.css`, `components.css`, `layout.css`, `game.css`.

**Vrais effets canvas (facultatif).** Le site fonctionne sans, avec des effets CSS. Pour avoir ceux de Sakuga (étoile d'impact, éclats, lettrage) :
1. Téléchargez https://sakuga-vfx.vercel.app/button/button.js tel quel et enregistrez-le dans `docs/vendor/button.js` (ne le modifiez pas).
2. Dans `docs/js/config/constants.js`, mettez `SAKUGA_FX = true`.
Le fichier est chargé par une balise `<script>` classique ; chaque carte révélée et la victoire déclenchent alors l'impact.
