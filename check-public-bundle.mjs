// Second line of defence after the Vite guard: proves by content that the public files carry no protected code.
// Markers are long strings from the workspace registry; they must be present in the protected bundle (so the
// check cannot pass by accident) and absent from every file under dist/.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const registry = readFileSync('src/workspaces/registry.ts', 'utf8');
const markers = [...new Set([...registry.matchAll(/'([^'\n]{40,})'/g)].map(match => match[1]))];
if (markers.length < 8) throw new Error(`Expected at least 8 markers from the registry, found ${markers.length}.`);

const protectedBundle = readFileSync('.protected-build/workspaces.js', 'utf8');
const missing = markers.filter(marker => !protectedBundle.includes(marker));
if (missing.length) throw new Error(`Markers not found in the protected bundle (cannot trust this check): ${missing[0]}`);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path); else yield path;
  }
}
const leaks = [];
for (const file of walk('dist')) {
  if (!/\.(js|mjs|css|html|json|webmanifest|svg|map)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  for (const marker of markers) if (text.includes(marker)) leaks.push(`${file}: "${marker.slice(0, 50)}..."`);
  if (/Workspace\.tsx|\/features\/|\/math\//.test(text) && file.endsWith('.map')) leaks.push(`${file}: source map names protected files`);
}
if (leaks.length) { console.error('PROTECTED CODE FOUND IN THE PUBLIC SITE:\n' + leaks.join('\n')); process.exit(1); }
console.log(`public bundle check passed: ${markers.length} markers present in the protected bundle, none in dist/`);
