# Brew or False (breworfalse.com) : fiche de passation

État au 22 décembre 2026. Version 3.16.5, `main` `7964e78`, tests GitHub verts. Contenu (200 questions), syntaxe et pages SEO vérifiés ce jour.

## Par où commencer

`README.md`, `ACTION_PLAN.md`, `EDITORIAL_RULES.md`, `SEO.md`, et les README des deux Workers.

## Lancer

```bash
python3 -m http.server 8080
```

Puis http://localhost:8080. Aucun build.

## Tester

```bash
npm run content:check && npm run syntax:check && npm run seo:check   # sans installation
npm install && npm test && npm run format:check
```

## Mettre en ligne

Fusion dans `main` : GitHub Pages publie. Les deux Workers Cloudflare (`leaderboard-worker/`, `redeem-worker/`) se déploient à part avec `wrangler`.

## Ce qui reste

- Classement en pause : `submitScores: false` dans `config.js`. La clé du Worker dans le dépôt est en version `1.7-combo4`. Déployer le Worker avec cette clé, vérifier un score accepté et un refusé, puis remettre `true`.
- Essais sur de vrais téléphones (mise à jour, installation, petits écrans).
- Les travaux de paiement ont été reportés (`ACTION_PLAN.md`).

## Ce qui tourne sans IA

Le jeu (statique), la génération des pages (`npm run generate:seo`), les vérifications de contenu, les Workers, la publication.

## Pièges

- `ACTION_PLAN.md` et le README du classement parlent encore de la version 1.6 : le code fait foi.
- Après une question modifiée, garder `content.json`, `contentVersion` dans `config.js` et la clé du Worker alignés.

## Travailler avec un agent moins fort (local ou Codex)

- Partir de `main` à jour (`git pull`). La propriétaire et d'autres sessions modifient aussi le dépôt.
- Une seule petite tâche à la fois, sur une branche à part, avec une pull request. La propriétaire fusionne.
- Lancer les vérifications avant et après. Si un test casse, annuler le changement plutôt que modifier le test.
- Demander avant tout ce qui dépense, met en ligne, envoie un message ou touche aux données des joueurs.
- Jamais de clé, de mot de passe ou de donnée personnelle dans Git.
