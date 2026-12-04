// Screenshots of the design comps with headless Chrome over the DevTools protocol (Node 22+, no dependencies).
// Usage: node design/shoot.mjs [comp ...]   → design/shots/<comp>-<width>-<theme>.png (full page)
//        plus <comp>-1440-<theme>-fold.png (first 1440×900 viewport).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, 'shots');
const COMPS = process.argv.slice(2).length ? process.argv.slice(2) : ['home', 'asset-jitosol', 'asset-usdt', 'badges'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(OUT, { recursive: true });
const profile = '/tmp/parity-design-chrome';
rmSync(profile, { recursive: true, force: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9347', '--hide-scrollbars', '--force-color-profile=srgb', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) {
	await sleep(200);
	const list = await fetch('http://127.0.0.1:9347/json/list').then((r) => r.json()).catch(() => []);
	target = list.find((t) => t.type === 'page');
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
const logs = [];
ws.onmessage = (e) => {
	const msg = JSON.parse(e.data);
	if (msg.id && waiting.has(msg.id)) (waiting.get(msg.id)(msg), waiting.delete(msg.id));
	if (msg.method === 'Runtime.exceptionThrown') logs.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
	if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') logs.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
};
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
await cdp('Page.enable');
await cdp('Runtime.enable');

async function shoot(comp, width, theme) {
	const mobile = width < 700;
	const metrics = (height) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
	await metrics(mobile ? 844 : 900);
	const url = pathToFileURL(resolve(HERE, 'comps', comp + '.html')).href + (theme === 'dark' ? '?dark' : '');
	await cdp('Page.navigate', { url });
	await sleep(1400);
	const save = async (file) => {
		const { result } = await cdp('Page.captureScreenshot', { format: 'png' });
		writeFileSync(resolve(OUT, file), Buffer.from(result.data, 'base64'));
	};
	if (!mobile) await save(`${comp}-${width}-${theme}-fold.png`);
	const h = await js('Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)');
	await metrics(Math.min(h, 12000));
	await sleep(500);
	await save(`${comp}-${width}-${theme}.png`);
	const overflow = await js('document.documentElement.scrollWidth > innerWidth ? document.documentElement.scrollWidth : 0');
	if (overflow) logs.push(`${comp} ${width} ${theme}: horizontal overflow to ${overflow}px`);
}

for (const comp of COMPS) for (const width of [1440, 390]) for (const theme of ['light', 'dark']) await shoot(comp, width, theme);
if (logs.length) console.log(logs.join('\n'));
console.log('done:', COMPS.join(', '));
ws.close();
chrome.kill();
