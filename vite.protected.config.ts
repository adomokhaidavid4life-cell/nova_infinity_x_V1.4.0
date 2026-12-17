import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Builds the paid application (all workspaces and the mathematics) as ONE self-contained ES module.
// It is written to .protected-build/ (not to dist/), then embedded in the `app-bundle` Netlify Function.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: '.protected-build',
    emptyOutDir: true,
    copyPublicDir: false,
    sourcemap: false,
    lib: {
      entry: fileURLToPath(new URL('./src/protected/entry.tsx', import.meta.url)),
      formats: ['es'],
      fileName: () => 'workspaces.js',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
