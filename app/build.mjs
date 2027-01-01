// Puts the game into www/ for the app: the files of ../kingdom-of-love-3d with three.js and the fonts beside them, so that it needs no connection.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), game = join(here, '../kingdom-of-love-3d'), www = join(here, 'www'), modules = join(here, 'node_modules');
rmSync(www, { recursive: true, force: true });
// Only browsers need these: the pictures for iPhones that open the page from the home screen, the service worker, the manifest, the page that Apple returns to and the rules. The checks are for whoever works on it.
const NOT = ['icons/start', 'sw.js', 'manifest.webmanifest', 'apple.html', 'RULES.md', 'sim', 'tests', 'film', 'node_modules', 'package.json', 'package-lock.json', 'eslint.config.js', '.gitignore', '.DS_Store'];
cpSync(game, www, { recursive: true, filter: from => !NOT.some(n => from.endsWith('/' + n)) });

let page = readFileSync(join(game, 'index.html'), 'utf8');
/** Every change has to find its place, or the page has changed and this script has to follow. */
const change = (what, to) => { const next = page.replace(what, to); if (next === page) throw new Error(`Not found in index.html: ${what}`); page = next; };

// three.js, with the add-ons the game asks for and what those ask for
const VERSION = JSON.parse(readFileSync(join(modules, 'three/package.json'), 'utf8')).version;
if (!page.includes(`three@${VERSION}/`)) throw new Error(`The page wants another three.js than ${VERSION}`);
const copy = file => { const to = join(www, 'three', file); mkdirSync(dirname(to), { recursive: true }); cpSync(join(modules, 'three', file), to); };
for (const file of ['build/three.module.js', 'build/three.core.js', 'LICENSE']) copy(file);
const seen = new Set();
function addon(file) {
  if (seen.has(file)) return;
  seen.add(file); copy(file);
  for (const [, near] of readFileSync(join(modules, 'three', file), 'utf8').matchAll(/from\s*['"](\.[^'"]+)['"]/g)) addon(join(dirname(file), near));
}
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(join(dir, e.name)) : join(dir, e.name)));
for (const file of files(join(game, 'js'))) for (const [, name] of readFileSync(file, 'utf8').matchAll(/from\s*['"]three\/addons\/([^'"]+)['"]/g)) addon(join('examples/jsm', name));
change(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, './three/');

// the fonts
mkdirSync(join(www, 'fonts'), { recursive: true });
let faces = '';
for (const [font, weights] of [['andika', [400, 700]], ['sansita-swashed', [600, 800]]]) {
  const from = join(modules, '@fontsource', font);
  cpSync(join(from, 'LICENSE'), join(www, 'fonts', `${font}-LICENSE`));
  for (const weight of weights) faces += readFileSync(join(from, `${weight}.css`), 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, name) => { cpSync(join(from, 'files', name), join(www, 'fonts', name)); return `url(${name})`; });
}
writeFileSync(join(www, 'fonts/fonts.css'), faces);
change(/<link rel="stylesheet" crossorigin href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts/fonts.css">');
change(/<link rel="preconnect"[^>]*>\n/g, '');
change(/<!-- iPhones and iPads show a picture[^\n]*\n(<link rel="apple-touch-startup-image"[^\n]*\n)+/, '');
change(/<link rel="manifest"[^>]*>\n/, '');

// The files of an app fit together, so nothing is asked for twice and no service worker keeps them.
cpSync(join(here, 'native.js'), join(www, 'native.js'));
change(/<script type="module">[\s\S]*?<\/script>/, `<script type="module">
import { restore, keepCopies } from './native.js';
await restore().catch(e => console.warn(e));
await import('./js/main.js');
keepCopies();
</script>`);
// Xcode does not read package.json: the same version goes into its project, 1.2.3 as build 10203.
const { version } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8')), [major, minor, patch] = version.split('.').map(Number), project = join(here, 'ios/App/App.xcodeproj/project.pbxproj');
if (existsSync(project)) writeFileSync(project, readFileSync(project, 'utf8').replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`).replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${major * 10000 + minor * 100 + patch};`));

const left = page.replace(/<!--[\s\S]*?-->/g, '').match(/https?:\/\/[^\s"']+/g);
if (left) throw new Error(`The page still needs a connection: ${left}`);
writeFileSync(join(www, 'index.html'), page);
console.log(`www: ${seen.size} add-ons of three.js ${VERSION}, ${faces.split('@font-face').length - 1} font faces`);
