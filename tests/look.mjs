// Screenshots of a page in light and dark, to tests/screenshots/. Needs the dev server on 5640.
// Waits for hydration and for every chart container to hold its SVG, not a fixed delay.
// Usage: node tests/look.mjs <path> <name> [width=1440] [locale=en]   (FOLD=1 for the first viewport only, SKIPDARK=1)
import { openChrome } from './cdp.mjs';

const [path = '/', name = 'page', width = '1440', locale = 'en'] = process.argv.slice(2);
const page = await openChrome({ width: Number(width), locale });
await page.go(path);
console.log(`settled after ${await page.settle()} s`);
const full = !process.env.FOLD;
for (const theme of /** @type {const} */ (process.env.SKIPDARK ? ['light'] : ['light', 'dark'])) {
	// Theme through the saved choice and a reload, so the Svelte theme state (icons, embed previews) agrees with the class
	await page.theme(theme);
	await page.settle();
	await page.shot(`${name}-${width}-${theme}.png`, full);
}
page.close();
