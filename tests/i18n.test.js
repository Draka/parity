// UI text: Spanish has every English key, parameters match, every count string has its plural forms, and the code uses no key that is missing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (/** @type {string} */ l) => JSON.parse(fs.readFileSync(path.join(ROOT, `messages/${l}.json`), 'utf8'));
const en = load('en');
const es = load('es');
const keys = (/** @type {Record<string, string>} */ o) => Object.keys(o).filter((k) => k !== '$schema');
const params = (/** @type {string} */ s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]))].sort();

/** @param {string} dir @returns {string[]} */
function sources(dir) {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
		const p = path.join(dir, d.name);
		if (d.isDirectory()) return ['paraglide', 'peg', 'server'].includes(d.name) ? [] : sources(p);
		return /\.(svelte|js)$/.test(d.name) ? [p] : [];
	});
}

test('Spanish has exactly the English keys, with the same parameters and no empty text', () => {
	assert.deepEqual(keys(es).sort(), keys(en).sort());
	for (const k of keys(en)) {
		assert.ok(es[k].trim(), `${k} is empty in es`);
		assert.deepEqual(params(es[k]), params(en[k]), `${k}: parameters differ`);
	}
});

test('every _one string has its _other, and every count string used through pl() has both', () => {
	for (const k of keys(en)) {
		if (k.endsWith('_one')) assert.ok(en[k.replace(/_one$/, '_other')], `${k} has no _other`);
		if (k.endsWith('_other')) assert.ok(en[k.replace(/_other$/, '_one')], `${k} has no _one`);
	}
	const code = sources(path.join(ROOT, 'src')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
	const used = [...code.matchAll(/\bpl\('([a-z_0-9]+)'/g)].map((x) => x[1]);
	assert.ok(used.length > 10);
	for (const base of new Set(used)) for (const form of ['one', 'other']) for (const l of [en, es]) assert.ok(l[`${base}_${form}`], `${base}_${form} missing`);
});

test('the code uses no message key that does not exist', () => {
	const code = sources(path.join(ROOT, 'src')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
	const used = new Set([...code.matchAll(/(?<![\w.])m\.([a-z_0-9]+)\(/g)].map((x) => x[1]));
	for (const u of used) assert.ok(en[u] !== undefined, `m.${u}() has no message`);
});
