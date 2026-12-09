import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));

await build({
  configFile: false,
  publicDir: resolve(rootDir, 'public'),
  build: {
    outDir: resolve(rootDir, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      input: {
        popup: resolve(rootDir, 'popup.html'),
        background: resolve(rootDir, 'src/background/index.ts')
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  }
});

const classicEntries = [
  { name: 'contentMain', fileName: 'content-main.js', entry: 'src/content/main.ts' },
  { name: 'contentIsolated', fileName: 'content-isolated.js', entry: 'src/content/isolated.ts' },
  { name: 'noiseProcessor', fileName: 'noise-processor.js', entry: 'src/audio/noise-processor.ts' }
];

for (const item of classicEntries) {
  await build({
    configFile: false,
    publicDir: false,
    build: {
      outDir: resolve(rootDir, 'dist'),
      emptyOutDir: false,
      sourcemap: false,
      target: 'es2022',
      lib: {
        entry: resolve(rootDir, item.entry),
        name: item.name,
        formats: ['iife'],
        fileName: () => item.fileName
      }
    }
  });
}
