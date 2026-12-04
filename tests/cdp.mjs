// Headless Chrome through the DevTools protocol (Node has WebSocket built in), for looking at the real pages.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BASE = 'http://localhost:5640';
export const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** @param {{ width?: number, locale?: string }} [o] */
export async function openChrome({ width = 1440, locale = 'en' } = {}) {
	const profile = "/tmp/parity-chrome-profile";
	mkdirSync(`${HERE}/screenshots`, { recursive: true });
	rmSync(profile, { recursive: true, force: true });
	const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9345', '--hide-scrollbars', '--force-color-profile=srgb', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
	let target;
	for (let i = 0; i < 50 && !target; i++) {
		await sleep(200);
		const list = await fetch('http://127.0.0.1:9345/json/list').then((r) => r.json()).catch(() => []);
		target = list.find((/** @type {any} */ t) => t.type === 'page');
	}
	const ws = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((r) => (ws.onopen = r));
	let id = 0;
	const waiting = new Map();
	ws.onmessage = (/** @type {MessageEvent} */ e) => {
		const msg = JSON.parse(e.data);
		if (msg.id && waiting.has(msg.id)) (waiting.get(msg.id)(msg), waiting.delete(msg.id));
	};
	/** @param {string} method @param {object} [params] @returns {Promise<any>} */
	const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
	/** @param {string} expr */
	const js = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
	await cdp('Page.enable');
	const mobile = width < 700;
	await cdp('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 844 : 900, deviceScaleFactor: mobile ? 2 : 1, mobile });
	await cdp('Network.setCookie', { name: 'PARAGLIDE_LOCALE', value: locale, url: BASE });
	return {
		cdp, js,
		/** @param {string} path */
		go: (path) => cdp('Page.navigate', { url: BASE + path }),
		/** waits until nothing is loading (up to ms) */
		/** waits until the page is hydrated, nothing is loading, and every chart container holds its SVG (up to ms) */
		settle: async (ms = 150_000) => {
			const start = Date.now();
			const ready = `document.readyState === 'complete' && document.documentElement.dataset.hydrated === '1' && !document.querySelector('[aria-busy="true"]') && [...document.querySelectorAll('.ruler, .gc')].every((c) => c.querySelector('svg'))`;
			await sleep(300);
			while (Date.now() - start < ms && !(await js(ready))) await sleep(250);
			// fonts and images
			await js(`document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))))`);
			await sleep(400);
			return Math.round((Date.now() - start) / 1000);
		},
		/** the saved theme and the OS preference, then a reload, so the page's own theme state agrees (not only the class) @param {'light' | 'dark'} theme */
		theme: async (theme) => {
			await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
			await js(`localStorage.setItem('parity-theme', '${theme}')`);
			await cdp('Page.reload', { ignoreCache: false });
		},
		/** @param {string} file @param {boolean} [full] the whole page, with the inner scrollers opened up */
		shot: async (file, full = false) => {
			if (full) {
				await js(`(() => { const s = document.createElement('style'); s.id = 'look-full'; s.textContent = '.h-dvh{height:auto!important}'; document.head.append(s); })()`);
				await sleep(300);
				const h = await js(`Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)`);
				await cdp('Emulation.setDeviceMetricsOverride', { width, height: Math.min(h, 16000), deviceScaleFactor: mobile ? 2 : 1, mobile });
				await sleep(300);
			}
			const { result } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
			mkdirSync(dirname(`${HERE}/screenshots/${file}`), { recursive: true });
			writeFileSync(`${HERE}/screenshots/${file}`, Buffer.from(result.data, 'base64'));
			if (full) {
				await js(`document.getElementById('look-full')?.remove()`);
				await cdp('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 844 : 900, deviceScaleFactor: mobile ? 2 : 1, mobile });
			}
		},
		close: () => (ws.close(), chrome.kill())
	};
}
