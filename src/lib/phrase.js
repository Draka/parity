import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';

/** Plural by the _one / _other keys. @param {string} base @param {number} n @param {Record<string, any>} [params] */
export function pl(base, n, params = {}) {
	const cat = new Intl.PluralRules(getLocale()).select(n) === 'one' ? 'one' : 'other';
	// @ts-ignore keys are checked by tests/i18n.test.js
	return m[`${base}_${cat}`]({ n, ...params });
}
