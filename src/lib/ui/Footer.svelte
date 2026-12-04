<script>
	import { m } from '#lib/paraglide/messages.js';
	/** @type {{ sample?: boolean }} */
	let { sample = false } = $props();
</script>

<footer class="foot">
	<div class="wrap">
		<span>{m.footer_data_a()} <b>CoinGecko</b> {m.footer_data_b()} <b>Solana RPC</b>{m.footer_data_c()}</span>
		<span>{m.footer_disclaimer()}{#if sample}{' '}{m.footer_sample()}{/if}</span>
	</div>
</footer>
