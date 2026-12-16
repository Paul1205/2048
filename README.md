# 2048

The 2048 sliding-tile puzzle, built with [Angular](https://angular.dev) 22 (standalone components, signals, zoneless change detection).

Slide the tiles with the arrow keys, WASD, or by swiping. Equal tiles merge; reach 2048 to win, then keep going if you like. Your game in progress and your best score are saved in the browser, so a reload or a closed tab picks up where you left off.

## Requirements

Node.js `^22.22.3`, `^24.15.0` or `>=26`, and npm.

## Commands

```bash
npm install
```

```bash
npm start
```

Starts a dev server at http://localhost:4200/.

```bash
npm test -- --watch=false
```

Runs the unit tests with Vitest.

```bash
npm run build
```

Writes a production build to `dist/game-2048/browser/`. It is a static site: serve that folder from any web server.

## Deployment

Every push to `main` runs `.github/workflows/deploy-pages.yml`, which tests, builds and publishes the game to GitHub Pages at https://paul1205.github.io/2048/. It can also be run by hand from the Actions tab.

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.

## Layout

| Path | Contents |
| --- | --- |
| `src/app/game/board.ts` | Pure game rules: sliding, merging, spawning, win and game-over checks |
| `src/app/game/game-store.ts` | Game state as Angular signals: grid, score, best score, status |
| `src/app/app.ts`, `app.html`, `app.css` | The board UI, keyboard and swipe input |
