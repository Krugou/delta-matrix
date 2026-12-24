# Agent instructions

Delta Matrix is a small visual memory game: Vite, TypeScript, plain HTML/CSS, no framework.

## Always

- **Push all completed changes directly to the `main` branch.** Do not leave finished work on other branches or uncommitted.
- **Make sure changes build cleanly before pushing:** run `npm test` and `npm run build`; both must pass.
- **Every push to `main` deploys automatically to GitHub Pages** through `.github/workflows/deploy.yml`. After pushing, check that the run succeeded (`gh run watch`) and that the live site works. If it fails, fix it straight away.

## Code map

- `src/game.ts`: pure rules (levels, patterns, mutations, scoring). No DOM. Covered by `tests/`.
- `src/main.ts`: round sequence, input, rendering.
- `src/i18n.ts`: English and Finnish text. Every visible or spoken string goes here in **both** languages.
- `src/storage.ts`: validated `localStorage` data. Keep old saves loading.
- `src/audio.ts`: Web Audio chimes.

## Conventions

- Keep asset paths relative (`base: './'`) so the site works on any Pages path.
- The page must fit the viewport without scrolling, from 320 px phones to desktop, portrait and landscape.
- Keep it playable by touch, mouse and keyboard.
