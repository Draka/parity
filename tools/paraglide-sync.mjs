// Compiles the UI messages for `npm run check` without disturbing a running dev server: compiles into a temporary directory with
// the same options as the Vite plugin, then writes into src/lib/paraglide only the files whose content changed (and removes files
// that no longer exist). Compiling straight into the plugin's directory rewrote every file, with the CLI's default strategy, and the
// dev server answered 500 until restarted.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { compile } from '@inlang/paraglide-js';

const OUT = path.resolve('src/lib/paraglide');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paraglide-'));
// Keep these options identical to paraglideVitePlugin in vite.config.js
await compile({ project: './project.inlang', outdir: tmp, strategy: ['cookie', 'preferredLanguage', 'baseLocale'] });

/** @param {string} dir @returns {string[]} */
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)).map((f) => path.join(d.name, f)) : [d.name]));
const fresh = new Set(walk(tmp));
let changed = 0;
for (const f of fresh) {
	const src = fs.readFileSync(path.join(tmp, f));
	const dst = path.join(OUT, f);
	if (fs.existsSync(dst) && fs.readFileSync(dst).equals(src)) continue;
	fs.mkdirSync(path.dirname(dst), { recursive: true });
	fs.writeFileSync(dst, src);
	changed++;
}
if (fs.existsSync(OUT)) for (const f of walk(OUT)) if (!fresh.has(f)) (fs.rmSync(path.join(OUT, f)), changed++);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`paraglide: ${changed} file(s) updated`);
