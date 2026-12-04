import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// Fixed port, open to the local network
	server: { port: 5640, strictPort: true, host: true },
	preview: { port: 5640, strictPort: true, host: true },
	plugins: [
		tailwindcss(),
		sveltekit({
			// Runes everywhere except in libraries
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter({ runtime: 'nodejs22.x' })
		}),
		// UI text: messages/{en,es}.json -> src/lib/paraglide. Saved choice (cookie), then the browser language, then English.
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			strategy: ['cookie', 'preferredLanguage', 'baseLocale']
		})
	]
});
