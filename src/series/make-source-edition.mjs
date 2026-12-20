// Generates the SOURCE EDITION: the calculator and mathematics only, with no accounts, paywall, licence checks,
// database, server functions or Gumroad code. Usage: node scripts/make-source-edition.mjs [output-dir]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(process.argv[2] ?? '../nova-infinity-x-calculator-source');
if (existsSync(out)) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const read = path => readFileSync(path, 'utf8');
const write = (path, text) => { mkdirSync(join(out, path, '..'), { recursive: true }); writeFileSync(join(out, path), text); };
function mustContain(text, anchor, where) { if (!text.includes(anchor)) throw new Error(`Expected text not found in ${where}: ${anchor.slice(0, 70)}`); }

// 1. Copy the calculator source, leaving out everything to do with accounts and payment.
const EXCLUDED = ['src/auth', 'src/protected', 'src/config'];
cpSync('src', join(out, 'src'), { recursive: true, filter: path => { const p = path.replace(/\\/g, '/'); return !EXCLUDED.some(x => p === x || p.startsWith(`${x}/`)); } });
cpSync('public', join(out, 'public'), { recursive: true });
for (const file of ['index.html', 'LICENSE.txt', 'eslint.config.js', 'postcss.config.js', 'tailwind.config.js', 'tsconfig.app.json']) cpSync(file, join(out, file));

// 2. The app without the account layer: the same workspaces, rendered directly.
let app = read('src/protected/ProtectedApp.tsx');
for (const anchor of ["import { AccountMenu } from '@/auth/AccountMenu';\n", "import type { ProtectedProps } from './types';\n", '    <AccountMenu user={user} account={account} onSignOut={onSignOut} />\n',
  'export function ProtectedApp({ user, account, onSignOut }: ProtectedProps) {']) mustContain(app, anchor, 'ProtectedApp.tsx');
app = app.replace("import { AccountMenu } from '@/auth/AccountMenu';\n", '').replace("import type { ProtectedProps } from './types';\n", '')
  .replace('    <AccountMenu user={user} account={account} onSignOut={onSignOut} />\n', '')
  .replace('export function ProtectedApp({ user, account, onSignOut }: ProtectedProps) {', 'function App() {');
app = app.slice(app.indexOf('import { useState }')); // drop the explanatory comment that mentions the paid bundle
app = app.replace(/\/\*\*[\s\S]*?\*\/\n/, '');
write('src/App.tsx', `${app.trimEnd()}\nexport default App;\n`);

// 3. Entry, type declarations, service worker, configs.
let main = read('src/main.tsx'); mustContain(main, "import App from './App.tsx';", 'main.tsx'); write('src/main.tsx', main);
write('src/vite-env.d.ts', '/// <reference types="vite/client" />\n');
let sw = read('public/sw.js');
const swBlock = "  // Account, plan and function responses are private and must never be cached or replayed offline.\n  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) return;\n";
mustContain(sw, swBlock, 'sw.js'); write('public/sw.js', sw.replace(swBlock, ''));
write('vite.config.ts', `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  optimizeDeps: { exclude: ['lucide-react'] },
});
`);
write('tsconfig.json', '{\n  "files": [],\n  "references": [\n    { "path": "./tsconfig.app.json" },\n    { "path": "./tsconfig.node.json" }\n  ]\n}\n');
const tsNode = read('tsconfig.node.json'); mustContain(tsNode, '"include": ["vite.config.ts", "vite.protected.config.ts"]', 'tsconfig.node.json');
write('tsconfig.node.json', tsNode.replace('"include": ["vite.config.ts", "vite.protected.config.ts"]', '"include": ["vite.config.ts"]'));
write('.gitignore', 'logs\n*.log\nnode_modules\ndist\ndist-ssr\n*.local\n.vscode/*\n!.vscode/extensions.json\n.idea\n.DS_Store\n.env\n');

// 4. package.json without the server dependency or server scripts.
const pkg = JSON.parse(read('package.json'));
mustContain(JSON.stringify(pkg.dependencies), '@neondatabase/serverless', 'package.json');
delete pkg.dependencies['@neondatabase/serverless'];
pkg.scripts = { dev: 'vite', build: 'vite build', lint: 'eslint .', preview: 'vite preview', test: 'vitest run', typecheck: 'tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.node.json' };
write('package.json', `${JSON.stringify(pkg, null, 2)}\n`);

// 5. README for buyers, reusing the engine documentation from the main README.
const readme = read('README.md');
const HOSTED_ONLY_LINES = /^(\s+(auth|protected)\/|netlify\/functions\/|scripts\/)/; // folders that do not exist in the source edition
const section = heading => {
  const start = readme.indexOf(`## ${heading}`); if (start < 0) throw new Error(`README section missing: ${heading}`);
  const next = readme.indexOf('\n## ', start + 4);
  return readme.slice(start, next < 0 ? undefined : next).trimEnd().split('\n').filter(line => !HOSTED_ONLY_LINES.test(line)).join('\n');
};
write('README.md', `# Nova Infinity X: Source Code Edition

The scientific and advanced mathematics workspace, as source code. React 18, TypeScript, Vite, Tailwind. Everything runs in the browser; there is no server, no accounts and no payment code in this edition. It makes no network requests apart from two web fonts from Google Fonts (see \`index.html\`).

You get the eight workspaces and every engine behind them, with their automated tests. How you host it, brand it and charge for it is up to you, within the terms in \`LICENSE.txt\`.

${section('Workspaces')}

## Getting started

\`\`\`bash
npm install
npm run dev        # development server
npm test           # unit tests (Vitest)
npm run typecheck  # TypeScript
npm run lint       # ESLint
npm run build      # production build in dist/
\`\`\`

Requires Node.js 20.19+ or 22.12+.

${section('What the new engines do, briefly')}

${section('Quality')}

${section('Known limits')}

${section('Structure')}

## Deploying

\`npm run build\` writes a static site to \`dist/\`. Upload it to any static host (Vercel, Cloudflare Pages, GitHub Pages, S3, your own server, and so on). Nothing needs a backend.

The app is a Progressive Web App. A service worker (\`public/sw.js\`) is registered in production builds only; it caches the app shell and same-origin files for offline use. If you add a backend or private pages of your own, review its caching rules first. To remove offline support, delete the \`registerServiceWorker()\` call in \`src/main.tsx\`.

If you serve the site with a Content-Security-Policy, allow \`fonts.googleapis.com\` (styles) and \`fonts.gstatic.com\` (fonts), or self-host the fonts.

## License

See \`LICENSE.txt\`. This is a proprietary license: you may use and modify the code in your own projects, but you may not resell or redistribute the source code.
`);

// 6. Self-check: nothing about accounts, payment or servers may remain.
const FORBIDDEN = /gumroad|neondatabase|netlify|entitlement|paywall|licen[cs]e key|password|NETLIFY_|LICENCE_/i;
const files = [];
(function walk(dir) { for (const name of readdirSync(dir)) { const path = join(dir, name); statSync(path).isDirectory() ? walk(path) : files.push(path); } })(out);
const hits = files.filter(f => /\.(ts|tsx|js|mjs|json|md|html|css|toml|svg|webmanifest)$/.test(f) && !f.endsWith('LICENSE.txt') && FORBIDDEN.test(readFileSync(f, 'utf8')));
const stray = ['netlify', 'database', 'scripts', 'src/auth', 'src/protected', 'src/config', 'netlify.toml', '.env.example', 'DEPLOYMENT.md', 'STATUS.md'].filter(p => existsSync(join(out, p)));
if (hits.length || stray.length) { console.error('SOURCE EDITION CONTAINS ACCOUNT/SERVER CODE:', { hits, stray }); process.exit(1); }
console.log(`source edition written to ${out} (${files.length} files); no account, payment or server code found`);
