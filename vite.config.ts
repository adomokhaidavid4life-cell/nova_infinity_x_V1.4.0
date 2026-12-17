import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * The public site may contain ONLY these source files. Everything else (the workspaces and all the mathematics)
 * lives in the protected bundle that the server sends to paying accounts. If a refactor ever pulls protected code
 * into the public bundle, the build fails instead of quietly shipping it to everyone.
 */
const PUBLIC_SOURCES = [
  /\/src\/main\.tsx$/, /\/src\/App\.tsx$/, /\/src\/index\.css/,
  /\/src\/auth\//, /\/src\/config\//, /\/src\/pwa\//,
  /\/src\/protected\/(ProtectedHost|types)\.tsx?$/,
];

function guardPublicBundle(): Plugin {
  return {
    name: 'guard-public-bundle',
    apply: 'build',
    generateBundle(_options, bundle) {
      const leaked = new Set<string>();
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue;
        for (const id of Object.keys(output.modules)) {
          const path = id.replace(/\\/g, '/').split('?')[0];
          const at = path.indexOf('/src/');
          if (at === -1 || path.includes('/node_modules/')) continue;
          if (!PUBLIC_SOURCES.some(pattern => pattern.test(path))) leaked.add(path.slice(at + 1));
        }
      }
      if (leaked.size) this.error(`Protected source files ended up in the PUBLIC bundle:\n  ${[...leaked].join('\n  ')}`);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), guardPublicBundle()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
