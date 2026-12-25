<script lang="ts">
	import ServicePreviewCard from './ServicePreviewCard.svelte';

	let { service = $bindable(), editMode, categoriiExistente = [], onClose, onSave, onFotoSelectata, onFotoGalerieSelectata, stergedinArray, adaugaInArray, handleArrayKeydown, inputIncludes = $bindable(), inputPositions = $bindable(), incarcareGalerie }: {
		service: any;
		editMode: boolean;
		categoriiExistente: string[];
		onClose: () => void;
		onSave: (e: SubmitEvent) => void;
		onFotoSelectata: (e: Event) => void;
		onFotoGalerieSelectata: (e: Event) => void;
		stergedinArray: (camp: 'gallery' | 'includes' | 'positions', idx: number) => void;
		adaugaInArray: (camp: 'includes' | 'positions', valoare: string) => void;
		handleArrayKeydown: (e: KeyboardEvent, camp: 'includes' | 'positions', valoare: string) => void;
		inputIncludes: string;
		inputPositions: string;
		incarcareGalerie: boolean;
	} = $props();

	// Obiect reactiv pentru previzualizare — aceleasi fallback-uri ca pe site
	// (tabere-website/website/script.js -> createServiceCard)
	const livePreviewService = $derived({
		title: service.title || 'Titlu Serviciu',
		category: service.category || 'Serviciu Tactic',
		description: service.description || service.short_desc || service.full_desc || '',
		full_desc: service.full_desc || '',
		price: service.price || 0,
		price_label: service.price_label || '',
		image_url: service.image_url || '',
		gallery: service.gallery || [],
		includes: service.includes || []
	});

	// Mesajul WhatsApp final, exact cum il primeste vizitatorul pe site
	const mesajWhatsAppFinal = $derived(
		(service.whatsapp_message?.trim()
			? service.whatsapp_message.trim()
			: 'Bună ziua! Sunt interesat de {serviciu}, am văzut pe taberehtcmx.ro. Îmi puteți da mai multe detalii?'
		).split('{serviciu}').join(service.title || 'Titlu Serviciu')
	);

	// Comutator mobil intre formular si previzualizare
	let tabMobil = $state<'form' | 'preview'>('form');
</script>

<div class="modal-overlay">
	<div class="login-card modal-serviciu">
		<div class="modal-serviciu-header">
			<div class="modal-title-group">
				<h2>{editMode ? 'Editează' : 'Adaugă'} Serviciu</h2>
				<span class="live-indicator-badge">
					<span class="live-pulse"></span> Preview Website în Timp Real
				</span>
			</div>

			<div class="mobile-tabs-switch">
				<button
					type="button"
					class="m-tab-btn"
					class:active={tabMobil === 'form'}
					onclick={() => (tabMobil = 'form')}
				>
					📝 Formular
				</button>
				<button
					type="button"
					class="m-tab-btn"
					class:active={tabMobil === 'preview'}
					onclick={() => (tabMobil = 'preview')}
				>
					👁️ Preview Site
				</button>
			</div>
		</div>

		<div class="modal-split-layout">
		<div class="form-column" class:mobile-hidden={tabMobil === 'preview'}>
		<form onsubmit={onSave}>

			<!-- Secțiunea 1: Informații de bază -->
			<div class="sectiune-form">
				<div class="sectiune-titlu">Informații de bază</div>
				<div class="form-row-2col">
					<div class="camp" style="flex:2">
						<label>Titlu *</label>
						<input bind:value={service.title} required placeholder="ex: Închiriere Echipament Complet" />
					</div>
					<div class="camp" style="flex:1">
						<label>Etichetă (tag)</label>
						<input bind:value={service.tag} placeholder="ex: Popular, Nou" />
					</div>
				</div>
				<div class="form-row-3col">
					<div class="camp">
						<label>Categorie</label>
						<input
							list="categorii-servicii-list"
							bind:value={service.category}
							placeholder="ex: General, Inchiriere, Service..."
							autocomplete="off"
						/>
						<datalist id="categorii-servicii-list">
							{#each categoriiExistente as cat}
								<option value={cat} />
							{/each}
						</datalist>
					</div>
					<div class="camp">
						<label>Ordine afișare</label>
						<input type="number" bind:value={service.order} min="0" />
					</div>
					<div class="camp camp-toggle">
						<label>Activ</label>
						<label class="toggle">
							<input type="checkbox" bind:checked={service.active} />
							<span class="slider"></span>
						</label>
					</div>
				</div>
			</div>

			<!-- Secțiunea 2: Preț & Disponibilitate -->
			<div class="sectiune-form">
				<div class="sectiune-titlu">Preț & Disponibilitate</div>
				<div class="form-row-3col">
					<div class="camp">
						<label>Preț (RON) *</label>
						<input type="number" bind:value={service.price} min="0" step="0.01" required />
					</div>
					<div class="camp">
						<label>Label preț</label>
						<input bind:value={service.price_label} placeholder="ex: 120 RON / sesiune" />
					</div>
					<div class="camp">
						<label>Durată</label>
						<input bind:value={service.duration} placeholder="ex: 4-6 ore" />
					</div>
				</div>
				<div class="form-row-2col">
					<div class="camp">
						<label>Vârstă țintă</label>
						<input bind:value={service.age_target} placeholder="ex: 14+ ani" />
					</div>
					<div class="camp">
						<label>Capacitate</label>
						<input bind:value={service.capacity} placeholder="ex: 10-30 persoane" />
					</div>
				</div>
			</div>

			<!-- Secțiunea 3: Descrieri -->
			<div class="sectiune-form">
				<div class="sectiune-titlu">Descrieri</div>
				<div class="camp">
					<label>Descriere scurtă <span class="hint">(afișată pe card)</span></label>
					<textarea bind:value={service.short_desc} rows="2" placeholder="1-2 rânduri, vizibile pe cardul serviciului"></textarea>
				</div>
				<div class="camp">
					<label>Descriere</label>
					<textarea bind:value={service.description} rows="3" placeholder="Descriere generală a serviciului"></textarea>
				</div>
				<div class="camp">
					<label>Descriere completă <span class="hint">(pagina de detalii)</span></label>
					<textarea bind:value={service.full_desc} rows="4" placeholder="Text detaliat afișat pe pagina serviciului"></textarea>
				</div>
			</div>

			<!-- Secțiunea 4: Media -->
			<div class="sectiune-form">
				<div class="sectiune-titlu">Media</div>
				<div class="camp">
					<label>Imagine principală</label>
					<label class="upload-zone">
						<input type="file" accept="image/*" onchange={onFotoSelectata} style="display:none" />
						{#if service.image_url}
							<img src={service.image_url} alt="preview" class="img-preview-full" />
							<span class="upload-overlay">Schimbă imaginea</span>
						{:else}
							<div class="upload-placeholder">
								<span class="upload-icon">📷</span>
								<span>Apasă pentru a încărca imaginea principală</span>
								<small>16:9 recomandat</small>
							</div>
						{/if}
					</label>
				</div>
				<div class="camp">
					<label>Galerie imagini
						{#if incarcareGalerie}<span class="hint"> — se încarcă...</span>{/if}
					</label>
					<label class="upload-zone upload-zone-sm">
						<input type="file" accept="image/*" multiple onchange={onFotoGalerieSelectata} style="display:none" />
						<span class="upload-icon">🖼️</span>
						<span>Adaugă imagini în galerie (multiple)</span>
					</label>
					<div class="chips">
						{#each service.gallery as url, i}
							<span class="chip chip-img">
								<img src={url} alt="" />
								<button type="button" onclick={() => stergedinArray('gallery', i)}>×</button>
							</span>
						{/each}
					</div>
				</div>
			</div>

			<!-- Secțiunea 5: Ce include & Poziții -->
			<div class="sectiune-form">
				<div class="sectiune-titlu">Ce include & Poziții</div>
				<div class="form-row-2col">
					<div class="camp">
						<label>Ce include</label>
						<div class="array-input">
							<input
								bind:value={inputIncludes}
								placeholder="ex: Mască protecție, apasă Enter"
								onkeydown={(e) => handleArrayKeydown(e, 'includes', inputIncludes)}
							/>
							<button type="button" class="btn-adauga" onclick={() => adaugaInArray('includes', inputIncludes)}>+</button>
						</div>
						<div class="chips">
							{#each service.includes as item, i}
								<span class="chip">
									{item}
									<button type="button" onclick={() => stergedinArray('includes', i)}>×</button>
								</span>
							{/each}
						</div>
					</div>
					<div class="camp">
						<label>Poziții disponibile</label>
						<div class="array-input">
							<input
								bind:value={inputPositions}
								placeholder="ex: Sniper, apasă Enter"
								onkeydown={(e) => handleArrayKeydown(e, 'positions', inputPositions)}
							/>
							<button type="button" class="btn-adauga" onclick={() => adaugaInArray('positions', inputPositions)}>+</button>
						</div>
						<div class="chips">
							{#each service.positions as pos, i}
								<span class="chip">
									{pos}
									<button type="button" onclick={() => stergedinArray('positions', i)}>×</button>
								</span>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<!-- Secțiunea 6: Mesaj WhatsApp -->
			<div class="sectiune-form">
				<div class="sectiune-titlu">Mesaj WhatsApp</div>
				<div class="camp">
					<label>Mesajul trimis de butonul „Scrie pe WhatsApp” <span class="hint">(gol = mesajul implicit)</span></label>
					<textarea bind:value={service.whatsapp_message} rows="3" maxlength="1000" placeholder="Bună ziua! Sunt interesat de {'{serviciu}'}, am văzut pe taberehtcmx.ro. Îmi puteți da mai multe detalii?"></textarea>
					<span class="hint">Scrie {'{serviciu}'} unde vrei să apară automat numele serviciului. Se salvează per serviciu, la creare și la editare.</span>
				</div>
				<div class="wa-preview">
					<span class="wa-preview-titlu">Așa ajunge mesajul pe WhatsApp:</span>
					<p>{mesajWhatsAppFinal}</p>
				</div>
			</div>

			<div style="display:flex; gap:1.2rem; margin-top:2.4rem;">
				<button type="button" class="buton-iesire" style="flex:1" onclick={onClose}>Anulează</button>
				<button type="submit" class="buton-primar" style="flex:2">Salvează Serviciu</button>
			</div>
		</form>
		</div>

		<!-- COLOANA DREAPTA: PREVIEW WEBSITE -->
		<div class="preview-column" class:mobile-hidden={tabMobil === 'form'}>
			<div class="preview-sticky-box">
				<div class="preview-box-header">
					<div class="preview-box-title">
						<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
						<span>Cum va arăta pe site (secțiunea Servicii):</span>
					</div>
					<span class="preview-chip">Live</span>
				</div>

				<div class="preview-card-viewport">
					<ServicePreviewCard service={livePreviewService} />
				</div>

				{#if service.positions && service.positions.length > 0}
					<div class="positions-preview-box">
						<div class="pos-title">🪖 Poziții / Roluri ({service.positions.length}):</div>
						<div class="pos-pills-list">
							{#each service.positions as pos}
								<span class="pos-pill">{pos}</span>
							{/each}
						</div>
					</div>
				{/if}

				{#if !service.active}
					<div class="preview-warn-note">
						⚠️ Serviciul este <strong>inactiv</strong> — nu va apărea deloc pe site
						(site-ul cere <code>active=eq.true</code>).
					</div>
				{/if}

				<div class="preview-hint-note">
					💡 Orice modificare din formular se vede instant în card. Pozele din galerie sunt
					clicabile, exact ca pe site.
				</div>
			</div>
		</div>
		</div>
	</div>
</div>

<style>
	.modal-serviciu { max-width: 118rem !important; max-height: 90vh; overflow-y: auto; }

	/* HEADER + SPLIT (acelasi pattern ca EventModal) */
	.modal-serviciu-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1.6rem;
		flex-wrap: wrap;
		margin-bottom: 2.4rem;
	}
	.modal-serviciu-header h2 { margin: 0; }
	.modal-title-group { display: flex; align-items: center; gap: 1.2rem; flex-wrap: wrap; }

	.live-indicator-badge {
		display: inline-flex; align-items: center; gap: 0.6rem;
		background: rgba(81, 207, 102, 0.12); border: 1px solid rgba(81, 207, 102, 0.35);
		color: #51cf66; font-size: 1.15rem; font-weight: 700;
		padding: 0.3rem 0.9rem; border-radius: 20px;
	}
	.live-pulse {
		width: 7px; height: 7px; background: #51cf66; border-radius: 50%;
		box-shadow: 0 0 8px #51cf66; animation: pulseLive 1.5s infinite;
	}
	@keyframes pulseLive {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.4; transform: scale(1.3); }
	}

	.mobile-tabs-switch { display: none; gap: 0.4rem; background: rgba(0,0,0,0.4); padding: 0.4rem; border-radius: 10px; }
	.m-tab-btn {
		padding: 0.7rem 1.2rem; border: none; background: transparent; color: var(--text-grey);
		font-size: 1.25rem; font-weight: 700; border-radius: 8px; cursor: pointer; white-space: nowrap;
	}
	.m-tab-btn.active { background: var(--bg-card); color: var(--primary); }

	.modal-split-layout {
		display: grid;
		/* minmax(0, ...) ca previzualizarea sa nu dilate coloana pe ecrane mici */
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
		gap: 2.4rem;
		align-items: start;
	}
	.form-column, .preview-column { min-width: 0; }

	.preview-sticky-box {
		position: sticky; top: 0;
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid var(--border);
		border-radius: 16px; padding: 1.6rem;
		display: flex; flex-direction: column; gap: 1.6rem;
	}

	.preview-box-header {
		display: flex; justify-content: space-between; align-items: center;
		gap: 0.8rem; flex-wrap: wrap;
		border-bottom: 1px solid var(--border); padding-bottom: 1.2rem;
	}
	.preview-box-title {
		display: flex; align-items: center; gap: 0.8rem;
		font-size: 1.3rem; font-weight: 800; color: var(--primary-light);
	}
	.preview-chip {
		background: rgba(197, 160, 48, 0.15); border: 1px solid var(--primary);
		color: var(--primary); font-size: 1.1rem; font-weight: 800;
		padding: 0.2rem 0.8rem; border-radius: 6px;
	}

	.preview-card-viewport { max-height: 62vh; overflow-y: auto; overflow-x: hidden; }

	.positions-preview-box { border-top: 1px solid var(--border); padding-top: 1.2rem; }
	.pos-title { font-size: 1.2rem; font-weight: 700; color: var(--primary-light); margin-bottom: 0.8rem; }
	.pos-pills-list { display: flex; flex-wrap: wrap; gap: 0.6rem; }
	.pos-pill {
		background: var(--bg-card); border: 1px solid var(--border);
		border-radius: 20px; padding: 0.3rem 1rem; font-size: 1.2rem; font-weight: 600;
	}

	.preview-warn-note {
		background: rgba(224, 49, 49, 0.12); border: 1px solid rgba(224, 49, 49, 0.4);
		border-radius: 10px; padding: 1rem 1.2rem; font-size: 1.2rem; color: #ff8787; line-height: 1.5;
	}
	.preview-hint-note { font-size: 1.2rem; color: var(--text-grey); line-height: 1.5; font-style: italic; }
	.wa-preview { margin-top: 1.2rem; background: rgba(37, 211, 102, 0.08); border: 1px solid rgba(37, 211, 102, 0.35); border-radius: 12px; padding: 1.2rem 1.4rem; }
	.wa-preview-titlu { font-size: 1.15rem; font-weight: 700; color: #25d366; text-transform: uppercase; letter-spacing: 0.5px; }
	.wa-preview p { margin: 0.6rem 0 0; font-size: 1.35rem; line-height: 1.55; color: var(--text-light, #f0ede6); white-space: pre-wrap; word-break: break-word; }
	.sectiune-form { border: 1px solid var(--border); border-radius: 12px; padding: 2rem; margin-bottom: 2.4rem; background: var(--bg-dark); }
	.sectiune-titlu { font-size: 1.2rem; font-weight: 800; color: var(--primary); margin-bottom: 1.6rem; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; }
	.form-row-3col { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1.6rem; }
	.form-row-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 1.6rem; }
	.hint { font-size: 1.15rem; color: var(--text-grey); font-weight: 400; font-style: italic; }
	.camp-toggle { display: flex; flex-direction: column; gap: 0.8rem; align-items: flex-start; }
	.toggle { position: relative; display: inline-block; width: 5.2rem; height: 2.8rem; }
	.toggle input { opacity: 0; width: 0; height: 0; }
	.slider { position: absolute; inset: 0; background: var(--border-strong); border-radius: 3rem; cursor: pointer; transition: 0.3s; }
	.slider::before { content: ''; position: absolute; height: 2rem; width: 2rem; left: 4px; bottom: 4px; background: white; border-radius: 50%; transition: 0.3s; box-shadow: 0 2px 4px rgba(0,0,0,0.3); }
	input:checked + .slider { background: var(--primary); }
	input:checked + .slider::before { transform: translateX(2.4rem); }
	.array-input { display: flex; gap: 0.8rem; }
	.array-input input { flex: 1; }
	.btn-adauga { padding: 0 1.8rem; background: var(--primary); color: var(--bg-dark); border: none; border-radius: 10px; font-size: 2.2rem; cursor: pointer; line-height: 1; font-weight: 800; }
	.chips { display: flex; flex-wrap: wrap; gap: 0.8rem; margin-top: 1rem; }
	.chip { display: inline-flex; align-items: center; gap: 0.6rem; padding: 0.5rem 1.2rem; background: var(--bg-card); border-radius: 8px; font-size: 1.3rem; border: 1px solid var(--border); font-weight: 600; }
	.chip button { background: none; border: none; cursor: pointer; font-size: 1.8rem; color: var(--text-grey); padding: 0; line-height: 1; display: flex; align-items: center; }
	.chip button:hover { color: var(--danger); }
	.chip-img { padding: 0.4rem; }
	.chip-img img { height: 3.2rem; width: 4.8rem; object-fit: cover; border-radius: 4px; border: 1px solid var(--border); }
	.upload-zone { display: block; position: relative; border: 2px dashed var(--border-strong); border-radius: 14px; cursor: pointer; overflow: hidden; transition: all 0.2s; background: var(--bg-card); }
	.upload-zone:hover { border-color: var(--primary); background: var(--primary-tint); }
	.upload-placeholder { display: flex; flex-direction: column; align-items: center; gap: 1rem; padding: 3.2rem; color: var(--text-grey); font-size: 1.45rem; text-align: center; }
	.upload-placeholder small { font-size: 1.2rem; opacity: 0.7; }
	.upload-icon { font-size: 3.2rem; }
	.upload-zone-sm .upload-placeholder, .upload-zone-sm { padding: 1.6rem; }
	.upload-zone-sm { display: flex; align-items: center; gap: 1.2rem; font-size: 1.35rem; color: var(--text-grey); font-weight: 600; }
	.img-preview-full { display: block; width: 100%; max-height: 22rem; object-fit: cover; }
	.upload-overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.6); color: white; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700; opacity: 0; transition: opacity 0.2s; backdrop-filter: blur(4px); }
	.upload-zone:hover .upload-overlay { opacity: 1; }

	@media (max-width: 900px) {
		.modal-split-layout { grid-template-columns: minmax(0, 1fr); }
		.mobile-tabs-switch { display: flex; }
		.mobile-hidden { display: none !important; }
		.preview-sticky-box { position: static; }
		.preview-card-viewport { max-height: none; }
	}

	@media (max-width: 600px) {
		.form-row-3col, .form-row-2col { grid-template-columns: 1fr; }
		.modal-serviciu-header { gap: 1.2rem; }
	}
</style>
