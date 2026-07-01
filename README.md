# 花火テトリス | Hanabi Tetris

A standard Tetris implementation styled after a Japanese hanabi (fireworks)
festival: a deep night-sky board, festival-colored tetrominoes, and a
firework burst animation whenever lines are cleared.

## Development

```bash
npm install
npm run dev
```

Opens a local dev server (Vite). Controls:

- `←` / `→` — move left / right (hold to repeat)
- `↓` — soft drop (hold to repeat)
- `↑` — rotate
- `Space` — hard drop
- `P` — pause / resume

## Build

```bash
npm run build
```

Produces a static site in `dist/`, which can be served by any static file
host — no backend is required.

## Deploying to GitHub Pages

This project is published automatically by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) whenever a
change is pushed to the `main` branch. The build sets Vite's base path to
`/<repo>/` so assets resolve correctly under the project's Pages sub-path.

Before the first deployment, enable Pages for the repository:

1. Go to the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.

Once enabled, pushing to `main` builds the game and publishes it at:

```
https://<github-user>.github.io/<repo>/
```

The workflow run's `deploy` job reports the exact URL in its environment
output (visible on the workflow run page) once deployment finishes.
