<script>
	import { Moon, Sun, Info } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, setLocale } from '#lib/paraglide/runtime.js';
	import { readTheme, theme, toggleTheme } from '#lib/theme.svelte.js';
	import Logo from './Logo.svelte';

	/** @type {{ sample?: boolean }} */
	let { sample = false } = $props();
	const current = getLocale();
	const path = $derived(page.url.pathname);
	const nav = $derived([
		{ href: '/', label: m.nav_assets(), on: path === '/' || path.startsWith('/asset') },
		{ href: '/events', label: m.nav_events(), on: path.startsWith('/events') },
		{ href: '/embed', label: m.nav_embed(), on: path.startsWith('/embed') },
		{ href: '/method', label: m.nav_method(), on: path.startsWith('/method') }
	]);
	onMount(readTheme);
</script>

<header class="topbar">
	<div class="wrap">
		<a class="brand" href="/"><Logo />{m.app_name()}</a>
		<nav class="nav" aria-label={m.nav_label()}>
			{#each nav as n (n.href)}<a href={n.href} aria-current={n.on ? 'page' : undefined}>{n.label}</a>{/each}
		</nav>
		<div class="tools">
			{#if sample}<span class="sample" title={m.sample_title()}><Info size={13} />{m.sample_chip()}</span>{/if}
			<div class="seg" role="group" aria-label={m.language()}>
				{#each locales as l (l)}<button type="button" aria-pressed={l === current} onclick={() => setLocale(l)}>{l.toUpperCase()}</button>{/each}
			</div>
			<button class="iconbtn" type="button" onclick={toggleTheme} aria-label={theme.dark ? m.theme_to_light() : m.theme_to_dark()}>
				{#if theme.dark}<Sun size={18} />{:else}<Moon size={18} />{/if}
			</button>
		</div>
	</div>
</header>
