// Light or dark theme: the `dark` class on <html> (set by app.html before the first paint) and the choice in localStorage
export const theme = $state({ dark: false });

export function readTheme() {
	theme.dark = document.documentElement.classList.contains('dark');
}

export function toggleTheme() {
	theme.dark = !theme.dark;
	document.documentElement.classList.toggle('dark', theme.dark);
	try {
		localStorage.setItem('parity-theme', theme.dark ? 'dark' : 'light');
	} catch {
		/* private mode */
	}
}
