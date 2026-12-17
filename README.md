# 2048

The 2048 sliding-tile puzzle, built with [Angular](https://angular.dev) 22 (standalone components, signals, zoneless change detection).

Slide the tiles with the arrow keys, WASD, or by swiping. Equal tiles merge; reach 2048 to win, then keep going if you like.

- **Undo:** take back your last move with the Undo button, Ctrl/Cmd+Z, or U (one move only).
- **Saved progress:** your game in progress and your best score are kept in the browser, so a reload or a closed tab picks up where you left off.
- **Installable and offline:** the game is a progressive web app. Install it from the browser ("Install app" / "Add to Home Screen") and it runs without a connection. When a new version is published, a banner offers to reload into it.
- **Dark mode:** follows your system setting.
- **Accessible:** the board is a screen-reader grid, moves and merges are announced, and colours meet WCAG AA contrast.

## Touchline 08 (football)

The repository also hosts **Touchline 08**, an original eleven-a-side football game in a single self-contained page: `public/touchline/index.html`. It is copied into the build as-is and served at `/touchline/` (https://paul1205.github.io/2048/touchline/ once deployed). The 2048 service worker leaves that path alone.

- Eight fictional clubs with their own kits and ratings; three difficulty levels; 2, 4 or 6 minute halves.
- Passing, through balls, lobs and crosses, charged shots, headers, standing and slide tackles, goalkeeper saves, parries and dives.
- Throw-ins, corners, goal kicks, free kicks and penalties (a slide tackle that hits the player before the ball is a foul). No offside, cards or extra time.
- Keyboard (arrows/WASD, Shift sprint, J pass, K shoot, L through ball, I lob, Q switch), gamepad, or on-screen touch controls.
- Broadcast-style side-on camera, radar, scoreboard, synthesized crowd and whistle sounds, and full-time stats.

Open the file directly in a browser to play it without building anything.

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
| `src/app/app.ts`, `app.html`, `app.css` | The board UI, keyboard and swipe input, screen-reader announcements |
| `src/styles.css` | Page colours for the light and dark themes |
| `ngsw-config.json`, `public/manifest.webmanifest`, `public/icons/` | Offline caching (Angular service worker) and app install settings |
