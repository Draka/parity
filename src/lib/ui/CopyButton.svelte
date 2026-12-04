<script>
	import { Check, Copy } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages.js';

	/** @type {{ text: string, label?: string }} */
	let { text, label } = $props();
	let done = $state(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			done = true;
			setTimeout(() => (done = false), 1600);
		} catch {
			/* clipboard blocked: the text stays selectable in the box next to the button */
		}
	}
</script>

<button type="button" class="btn btn-quiet btn-sm" onclick={copy} aria-live="polite">
	{#if done}<Check size={15} />{m.copied()}{:else}<Copy size={15} />{label ?? m.copy()}{/if}
</button>
