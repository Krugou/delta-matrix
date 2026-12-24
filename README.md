# Delta Matrix

A minimalist visual memory game in English and Finnish.

- **Classic:** a pattern flashes, then hides. Rebuild it.
- **Delta:** the pattern flashes again with 1–3 tiles added or removed. Mark only what changed.

Two perfect rounds in a row move you up a level, two failed rounds move you down. Grids grow from 3×3 to 7×7.
Three misses end a round. Perfect rounds build a streak multiplier of up to ×5.

## Development

Requires Node 24 or newer.

```sh
npm install
npm run dev
npm test
npm run build
```

Pushing to `main` deploys to GitHub Pages.
