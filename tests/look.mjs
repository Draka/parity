// Screenshots of a page in light and dark, to tests/screenshots/. Needs the dev server on 5640.
// Usage: node tests/look.mjs <path> <name> [width=1440] [locale=en]   (FOLD=1 for the first viewport only, SKIPDARK=1)
import { openChrome } from './cdp.mjs';

const [path = '/', name = 'page', width = '1440', locale = 'en'] = process.argv.slice(2);
const page = await openChrome({ width: Number(width), locale });
await page.go(path);
console.log(`settled after ${await page.settle()} s`);
const full = !process.env.FOLD;
for (const theme of process.env.SKIPDARK ? ['light'] : ['light', 'dark']) {
	await page.js(`document.documentElement.classList.toggle('dark', ${theme === 'dark'})`);
	await page.shot(`${name}-${width}-${theme}.png`, full);
}
page.close();
