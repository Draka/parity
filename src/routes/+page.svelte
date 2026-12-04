<script>
	import { m } from '#lib/paraglide/messages.js';
</script>

<!-- Bare debug page: the product UI comes with the design phase. -->
<main>
	<h1>{m.debug_title()}</h1>
	<p>{m.debug_lede()}</p>
	<ul>
		<li><a href="/api/assets">/api/assets</a></li>
		<li><a href="/api/events">/api/events</a></li>
		<li><a href="/feed.json">/feed.json</a></li>
		<li><a href="/feed.xml">/feed.xml</a></li>
	</ul>
</main>
