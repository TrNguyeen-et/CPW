import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { build as esbuild } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(__dirname, 'extension'),
  base: './',
  plugins: [
    react(),
    {
      name: 'bundle-extension-assets',
      async closeBundle() {
        const outDir = resolve(__dirname, 'dist-extension');
        mkdirSync(outDir, { recursive: true });
        copyFileSync(
          resolve(__dirname, 'extension/manifest.json'),
          resolve(outDir, 'manifest.json')
        );
        await esbuild({
          entryPoints: [resolve(__dirname, 'extension/contentScript.ts')],
          bundle: true,
          format: 'iife',
          target: ['chrome110'],
          outfile: resolve(outDir, 'contentScript.js'),
        });
      },
    },
  ],
  build: {
    outDir: resolve(__dirname, 'dist-extension'),
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, 'extension/popup.html'),
    },
  },
});
