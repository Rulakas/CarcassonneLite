<div align="center">
  <img src="assets/logo.svg" width="240" alt="Carcassonne Lite">
  <h1>Carcassonne Lite</h1>
  <p>A lightweight, unofficial, open-source browser implementation of Carcassonne.</p>
  <p><a href="https://rulakas.github.io/CarcassonneLite/"><strong>Play online</strong></a> · <a href="https://github.com/Rulakas/CarcassonneLite/releases/latest"><strong>Download</strong></a> · <a href="README.md">中文</a></p>
</div>

<!-- Gameplay screenshot: reserved -->

## Features

- 2–5 players, local, AI, P2P multiplayer or mixed games.
- Base game, River I, interactive tutorials and local saves.
- Chinese and English UI; native HTML, CSS and JavaScript.
- Offline play, no install, no game backend.

## Quick start

Open the [online game](https://rulakas.github.io/CarcassonneLite/) or download the named offline ZIP from [Releases](https://github.com/Rulakas/CarcassonneLite/releases/latest), extract everything and open `index.html`. Local play does not need internet. Multiplayer requires a reachable peer and suitable browser security context. Create a room and share its invitation privately.

## Develop and deploy

Node.js 22 is recommended for automated tests and static builds. No runtime npm dependencies are required.

```sh
npm ci
npm test
npm run build
```

The build writes `dist/`. Fork the repository, enable Actions, set Pages source to GitHub Actions and run Release and Pages from the default branch. Version tags create an offline ZIP, SHA-256 checksum and generated release notes.

Translations: edit `assets/i18n.csv`, run `npm run i18n` and test. See [translation guide](docs/I18N.md). Technical documentation is primarily Chinese.

## Licenses

Code: [MIT](LICENSE), Rulakas. Tile and meeple artwork: [CC BY-SA 4.0](assets/LICENSE.md), Mliu92 and Rulakas. Third-party notices: [vendor](js/vendor/THIRD-PARTY.txt). Unofficial project; no affiliation with the original publisher.

Contributions and feedback are welcome. Do not post invitation secrets, credentials or private saves.
