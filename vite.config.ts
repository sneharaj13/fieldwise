/// <reference types="vitest/config" />
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Which data the app is built with. Point these at your own folders to use
// your own data, e.g.  DATA_DIR=../my-data npm run build
const dataDir = path.resolve(process.env.DATA_DIR ?? 'data/sample')
const boundariesDir = path.resolve(process.env.BOUNDARIES_DIR ?? 'data/boundaries')

// https://vite.dev/config/
// viteSingleFile inlines all JS, CSS, fonts and data into build/index.html,
// so the page works when opened by double-click, with no server or network.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  resolve: {
    alias: {
      '@data': dataDir,
      '@boundaries': boundariesDir,
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: ['.', dataDir, boundariesDir] },
  },
  preview: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'build',
    emptyOutDir: true,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
