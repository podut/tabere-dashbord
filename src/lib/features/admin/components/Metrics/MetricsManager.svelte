<script lang="ts">
	import { onMount } from 'svelte';
	import { supabase } from '$lib/supabase';

	let loading = $state(true);
	let error = $state('');
	let data = $state<any>(null);

	onMount(async () => {
		try {
			const { data: sessionData } = await supabase.auth.getSession();
			const token = sessionData.session?.access_token;
			if (!token) throw new Error('Sesiune expirata. Reautentifica-te.');
			const res = await fetch('/api/admin/metrics', {
				headers: { Authorization: `Bearer ${token}` }
			});
			const json = await res.json().catch(() => null);
			if (!res.ok) throw new Error(json?.error ?? `Eroare ${res.status}`);
			data = json;
		} catch (err: any) {
			error = err?.message ?? 'Nu am putut incarca metricile.';
		} finally {
			loading = false;
		}
	});

	const internalCards = $derived(
		data
			? [
					{ label: 'Articole publicate', value: data.internal.articole_publicate },
					{ label: 'Articole programate', value: data.internal.articole_programate },
					{ label: 'Servicii active', value: `${data.internal.servicii_active} / ${data.internal.servicii_total}` },
					{ label: 'Inscrieri total', value: data.internal.inscrieri_total },
					{ label: 'Inscrieri noi', value: data.internal.inscrieri_noi },
					{ label: 'Inscrieri confirmate', value: data.internal.inscrieri_confirmate },
					{ label: 'Evenimente active', value: data.internal.evenimente_active }
				]
			: []
	);
</script>

<div class="metrics">
	<h2>Metrici website</h2>
	<p class="sub">Trafic GA4 + Search Console prin MCP-ul existent, plus numaratori interne din baza de date. Cererile de servicii merg direct pe WhatsApp, fara popup si fara creare de evenimente.</p>

	{#if loading}
		<p>Se incarca metricile...</p>
	{:else if error}
		<div class="card error-card">
			<strong>Metricile nu s-au putut incarca.</strong>
			<p>{error}</p>
		</div>
	{:else if data}
		<section>
			<h3>Intern (baza de date)</h3>
			<div class="grid">
				{#each internalCards as c}
					<div class="card"><span class="value">{c.value}</span><span class="label">{c.label}</span></div>
				{/each}
			</div>
		</section>

		<section>
			<h3>Cereri WhatsApp (28 zile)</h3>
			{#if data.ga4.whatsapp_clicks_28_days.connected}
				<p>Total clicuri WhatsApp: <strong>{data.ga4.whatsapp_clicks_28_days.data.total}</strong></p>
				{#if data.ga4.whatsapp_clicks_28_days.data.per_service.length}
					<table>
						<thead><tr><th>Serviciu</th><th>Clicuri</th></tr></thead>
						<tbody>
							{#each data.ga4.whatsapp_clicks_28_days.data.per_service as r}
								<tr><td>{r.service}</td><td>{r.clicks}</td></tr>
							{/each}
						</tbody>
					</table>
				{/if}
				{#if data.ga4.whatsapp_clicks_28_days.data.note}
					<p class="note">{data.ga4.whatsapp_clicks_28_days.data.note}</p>
				{/if}
			{:else}
				<p class="note">GA4 neconectat: {data.ga4.whatsapp_clicks_28_days.error}</p>
			{/if}
		</section>

		<section>
			<h3>Top pagini GA4 (28 zile)</h3>
			{#if data.ga4.last_28_days.connected}
				<table>
					<thead><tr><th>Pagina</th><th>Afișări</th><th>Utilizatori</th><th>Sesiuni</th></tr></thead>
					<tbody>
						{#each data.ga4.last_28_days.data.pages as p}
							<tr><td>{p.page_path}</td><td>{p.views}</td><td>{p.active_users}</td><td>{p.sessions}</td></tr>
						{/each}
					</tbody>
				</table>
				<p class="note">Ultimele 7 zile, afișări top pagini: {data.ga4.last_7_days.connected ? data.ga4.last_7_days.data.total_views_top_pages : 'neconectat'}</p>
			{:else}
				<p class="note">GA4 neconectat: {data.ga4.last_28_days.error}</p>
			{/if}
		</section>

		<section>
			<h3>Surse trafic si dispozitive (28 zile)</h3>
			{#if data.ga4.sources_28_days.connected}
				<table>
					<thead><tr><th>Sursa / mediu</th><th>Sesiuni</th><th>Utilizatori</th></tr></thead>
					<tbody>
						{#each data.ga4.sources_28_days.data.rows as r}
							<tr><td>{r.value}</td><td>{r.sessions}</td><td>{r.activeUsers}</td></tr>
						{/each}
					</tbody>
				</table>
			{/if}
			{#if data.ga4.devices_28_days.connected}
				<table>
					<thead><tr><th>Dispozitiv</th><th>Sesiuni</th><th>Utilizatori</th></tr></thead>
					<tbody>
						{#each data.ga4.devices_28_days.data.rows as r}
							<tr><td>{r.value}</td><td>{r.sessions}</td><td>{r.activeUsers}</td></tr>
						{/each}
					</tbody>
					</table>
			{/if}
		</section>

		<section>
			<h3>Search Console: top interogari (28 zile)</h3>
			{#if data.gsc.queries_28_days.connected}
				<table>
					<thead><tr><th>Interogare</th><th>Clicuri</th><th>Afișări</th><th>CTR %</th><th>Poziție</th></tr></thead>
					<tbody>
						{#each data.gsc.queries_28_days.data.rows as r}
							<tr><td>{r.query}</td><td>{r.clicks}</td><td>{r.impressions}</td><td>{r.ctr_percent}</td><td>{r.avg_position}</td></tr>
						{/each}
					</tbody>
				</table>
			{:else}
				<p class="note">Search Console neconectat: {data.gsc.queries_28_days.error}</p>
			{/if}
		</section>

		<p class="note">Generat la {new Date(data.generated_at).toLocaleString('ro-RO')}. Daca GA4/GSC apar neconectate, verifica in MCP credențialele Google (Vault gsc_oauth_token_json sau env GSC_OAUTH_TOKEN_JSON) si accesul contului la proprietatea GA4 556785812 si la Search Console taberehtcmx.ro.</p>
	{/if}
</div>

<style>
	.metrics { padding: 1rem; display: flex; flex-direction: column; gap: 1.5rem; }
	.sub, .note { opacity: 0.8; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 0.75rem; }
	.card { border: 1px solid rgba(197, 160, 48, 0.35); border-radius: 8px; padding: 1rem; display: flex; flex-direction: column; gap: 0.25rem; }
	.value { font-size: 1.6rem; font-weight: 700; color: #c5a030; }
	.label { opacity: 0.85; }
	table { width: 100%; border-collapse: collapse; }
	th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid rgba(255,255,255,0.12); }
	.error-card { border-color: rgba(224, 49, 49, 0.6); }
</style>
