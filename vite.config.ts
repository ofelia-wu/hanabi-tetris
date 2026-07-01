import { defineConfig } from 'vite'

// Base path matches this game's published sub-path on GitHub Pages:
// https://<github-user>.github.io/<repo>/hanabi-tetris/
export default defineConfig({
  base: process.env.GITHUB_PAGES_BASE ?? '/',
})
