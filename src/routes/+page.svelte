<script lang="ts">
	import { onMount } from 'svelte';
	import { supabase } from '$lib/supabase';
	import { adminState } from '$lib/admin/admin.svelte';
	import ToastHost from '$lib/components/ToastHost.svelte';
	import ConfirmHost from '$lib/components/ConfirmHost.svelte';
	import '../lib/styles/admin.css';
	import '../lib/styles/mobile-fold.css';

	// Components (nemodificate)
	import LoginScreen from '$lib/features/admin/components/Auth/LoginScreen.svelte';
	import StatsGrid from '$lib/features/admin/components/Dashboard/StatsGrid.svelte';
	import EventsManager from '$lib/features/admin/components/Events/EventsManager.svelte';
	import ShopManager from '$lib/features/admin/components/Shop/ShopManager.svelte';
	import OrdersManager from '$lib/features/admin/components/Orders/OrdersManager.svelte';
	import EquipmentManager from '$lib/features/admin/components/Equipment/EquipmentManager.svelte';
	import UsersManager from '$lib/features/admin/components/Users/UsersManager.svelte';
	import SiteContentManager from '$lib/features/admin/components/SiteContent/SiteContentManager.svelte';
	import BackupManager from '$lib/features/admin/components/Backup/BackupManager.svelte';
	import TeamManager from '$lib/features/admin/components/Team/TeamManager.svelte';
	import NotificationsPanel from '$lib/features/admin/components/NotificationsPanel.svelte';
	import ServicesManager from '$lib/features/admin/components/ServicesManager.svelte';
	import GalleryManager from '$lib/features/admin/components/GalleryManager.svelte';
	import BlogManager from '$lib/features/admin/components/Blog/BlogManager.svelte';
	import EmailManager from '$lib/features/admin/components/Email/EmailManager.svelte';
	import MetricsManager from '$lib/features/admin/components/Metrics/MetricsManager.svelte';

	type NavItem = {
		id: string;
		label: string;
		shortLabel?: string;
		keywords: string;
	};

	type NavGroup = {
		key: string;
		label: string;
		items: NavItem[];
	};

	const NAV_GROUPS: NavGroup[] = [
		{
			key: 'operational',
			label: 'Operațional',
			items: [
				{ id: 'evenimente', label: 'Evenimente', keywords: 'evenimente tabere rezervari cereri participanti' },
				{ id: 'metrici', label: 'Metrici Website', shortLabel: 'Metrici', keywords: 'metrici trafic ga4 analytics search console whatsapp vizitatori' },
				{ id: 'comenzi', label: 'Comenzi', keywords: 'comenzi shop vanzari clienti status' },
				{ id: 'utilizatori', label: 'Utilizatori', keywords: 'utilizatori conturi profile membri' }
			]
		},
		{
			key: 'catalog',
			label: 'Catalog & Site',
			items: [
				{ id: 'servicii', label: 'Servicii', keywords: 'servicii parteneri preturi pachete' },
				{ id: 'echipament', label: 'Echipament', keywords: 'echipament replici arme protectie' },
				{ id: 'produse', label: 'Produse', keywords: 'produse magazin shop stoc' },
				{ id: 'galerie', label: 'Galerie', keywords: 'galerie poze imagini media' },
				{ id: 'blog', label: 'Blog & Articole', shortLabel: 'Blog', keywords: 'blog articole seo postari' },
				{ id: 'site', label: 'Aplicație mobilă', shortLabel: 'App Mobilă', keywords: 'aplicatie mobila site continut onboarding' }
			]
		},
		{
			key: 'comunicare',
			label: 'Comunicare',
			items: [
				{ id: 'email', label: 'Email & Newsletter', shortLabel: 'Email', keywords: 'email newsletter abonati campanii' },
				{ id: 'notificari', label: 'Notificări', keywords: 'notificari push alerte anunturi' }
			]
		},
		{
			key: 'sistem',
			label: 'Sistem',
			items: [
				{ id: 'backup', label: 'Backup', keywords: 'backup export baza date siguranta' },
				{ id: 'echipa', label: 'Echipă & acces', shortLabel: 'Echipă', keywords: 'echipa permisiuni moderatori admin roluri' }
			]
		}
	];

	let email = $state('');
	let password = $state('');
	let eroareLogin = $state('');
	let mobileMenuOpen = $state(false);

	// Stare UI shell (Tactical Rail + dropdownuri detalii + Quick Jump)
	let railPinned = $state(false);
	let railHovered = $state(false);
	let statsOpen = $state(false);
	let userMenuOpen = $state(false);
	let sectionDetailsOpen = $state(false);
	let cmdOpen = $state(false);
	let cmdQuery = $state('');
	let cmdIndex = $state(0);
	let cmdInputEl = $state<HTMLInputElement | null>(null);

	let openGroups = $state<Record<string, boolean>>({
		operational: true,
		catalog: true,
		comunicare: false,
		sistem: false
	});

	let railExpanded = $derived(railPinned || railHovered);

	let visibleGroups = $derived(
		NAV_GROUPS.map((g) => ({
			...g,
			items: g.items.filter((item) => adminState.canSee(item.id))
		})).filter((g) => g.items.length > 0)
	);

	let allVisibleItems = $derived(
		visibleGroups.flatMap((g) => g.items.map((item) => ({ ...item, groupLabel: g.label })))
	);

	let activeMeta = $derived.by(() => {
		if (adminState.sectiuneActiva === 'dashboard') {
			return { group: 'Sistem', label: 'Statistici' };
		}
		for (const g of NAV_GROUPS) {
			const hit = g.items.find((i) => i.id === adminState.sectiuneActiva);
			if (hit) return { group: g.label, label: hit.label };
		}
		return { group: 'Panou', label: adminState.sectiuneActiva };
	});

	let totalAlerts = $derived(
		adminState.comenziNoi + adminState.evenimenteDeFinalizat + adminState.cereriNoi
	);

	let cmdResults = $derived.by(() => {
		const q = cmdQuery.trim().toLowerCase();
		if (!q) return allVisibleItems;
		return allVisibleItems.filter(
			(i) =>
				i.label.toLowerCase().includes(q) ||
				i.groupLabel.toLowerCase().includes(q) ||
				i.keywords.includes(q)
		);
	});

	type DetailMetric = { label: string; value: string | number; tone?: 'gold' | 'green' | 'blue' };

	let sectionDetails = $derived.by((): { count: number | null; metrics: DetailMetric[] } => {
		const s = adminState.sectiuneActiva;
		switch (s) {
			case 'evenimente': {
				const active = adminState.evenimente.filter((e) => e.status === 'active').length;
				return {
					count: adminState.evenimente.length,
					metrics: [
						{ label: 'Active', value: active, tone: 'green' },
						{ label: 'De finalizat', value: adminState.evenimenteDeFinalizat, tone: 'gold' },
						{ label: 'Cereri noi', value: adminState.cereriNoi, tone: 'gold' },
						{ label: 'Total rezervări', value: adminState.rezervari.length, tone: 'blue' }
					]
				};
			}
			case 'comenzi': {
				const confirmate = adminState.comenzi.filter((c) => c.status === 'confirmat').length;
				const finalizate = adminState.comenzi.filter((c) => c.status === 'finalizat').length;
				return {
					count: adminState.comenzi.length,
					metrics: [
						{ label: 'Noi', value: adminState.comenziNoi, tone: 'gold' },
						{ label: 'Confirmate', value: confirmate, tone: 'blue' },
						{ label: 'Finalizate', value: finalizate, tone: 'green' },
						{ label: 'Venituri', value: `${adminState.venituri.toLocaleString()} RON`, tone: 'gold' }
					]
				};
			}
			case 'utilizatori':
				return {
					count: adminState.utilTotal,
					metrics: [
						{ label: 'Conturi totale', value: adminState.utilTotal, tone: 'blue' },
						{ label: 'Rezervări', value: adminState.rezervari.length, tone: 'gold' }
					]
				};
			case 'servicii': {
				const active = adminState.servicii.filter((srv) => srv.active).length;
				return {
					count: adminState.servicii.length,
					metrics: [
						{ label: 'Active pe site', value: active, tone: 'green' },
						{ label: 'Total servicii', value: adminState.servicii.length, tone: 'gold' },
						{ label: 'Parteneri', value: adminState.parteneri.length, tone: 'blue' }
					]
				};
			}
			case 'echipament': {
				const parinti = adminState.echipament.filter((e) => !e.parent_id).length;
				const sub = adminState.echipament.length - parinti;
				return {
					count: adminState.echipament.length,
					metrics: [
						{ label: 'Categorii principale', value: parinti, tone: 'gold' },
						{ label: 'Articole / sub-iteme', value: sub, tone: 'blue' }
					]
				};
			}
			case 'produse': {
				const inStoc = adminState.produse.filter((p) => p.in_stock).length;
				return {
					count: adminState.produse.length,
					metrics: [
						{ label: 'Total produse', value: adminState.produse.length, tone: 'gold' },
						{ label: 'În stoc', value: inStoc, tone: 'green' },
						{ label: 'Indisponibile', value: adminState.produse.length - inStoc, tone: 'blue' }
					]
				};
			}
			case 'galerie':
				return {
					count: adminState.galerie.length,
					metrics: [{ label: 'Imagini în galerie', value: adminState.galerie.length, tone: 'gold' }]
				};
			case 'blog': {
				const pub = adminState.articole.filter((a) => a.is_published).length;
				return {
					count: adminState.articole.length,
					metrics: [
						{ label: 'Publicate', value: pub, tone: 'green' },
						{ label: 'Ciorne / ascunse', value: adminState.articole.length - pub, tone: 'gold' }
					]
				};
			}
			case 'notificari':
				return {
					count: adminState.notificari.length,
					metrics: [
						{ label: 'Total notificări', value: adminState.notificari.length, tone: 'blue' },
						{ label: 'Necitite', value: adminState.notifUnread, tone: 'gold' }
					]
				};
			case 'site':
				return {
					count: adminState.continutSite.length,
					metrics: [{ label: 'Secțiuni configurate', value: adminState.continutSite.length, tone: 'gold' }]
				};
			default:
				return {
					count: null,
					metrics: [
						{ label: 'Rol curent', value: adminState.isAdmin ? 'Administrator' : 'Moderator', tone: 'gold' },
						{ label: 'Acces', value: adminState.isAdmin ? 'Complet' : `${adminState.permissions.length} module`, tone: 'green' }
					]
				};
		}
	});

	function getItemBadge(id: string): { value: number; alert: boolean } | null {
		if (id === 'evenimente') {
			const urgent = adminState.cereriNoi + adminState.evenimenteDeFinalizat;
			if (urgent > 0) return { value: urgent, alert: true };
			if (adminState.evenimente.length > 0) return { value: adminState.evenimente.length, alert: false };
		}
		if (id === 'comenzi' && adminState.comenziNoi > 0) return { value: adminState.comenziNoi, alert: true };
		if (id === 'notificari' && adminState.notifUnread > 0) return { value: adminState.notifUnread, alert: true };
		if (id === 'servicii' && adminState.servicii.length > 0) return { value: adminState.servicii.length, alert: false };
		if (id === 'produse' && adminState.produse.length > 0) return { value: adminState.produse.length, alert: false };
		if (id === 'blog' && adminState.articole.length > 0) return { value: adminState.articole.length, alert: false };
		if (id === 'galerie' && adminState.galerie.length > 0) return { value: adminState.galerie.length, alert: false };
		if (id === 'echipament' && adminState.echipament.length > 0) return { value: adminState.echipament.length, alert: false };
		if (id === 'utilizatori' && adminState.utilTotal > 0) return { value: adminState.utilTotal, alert: false };
		return null;
	}

	function getGroupAlertCount(group: NavGroup): number {
		let sum = 0;
		for (const item of group.items) {
			const b = getItemBadge(item.id);
			if (b?.alert) sum += b.value;
		}
		return sum;
	}

	function toggleGroup(key: string) {
		openGroups = { ...openGroups, [key]: !openGroups[key] };
		localStorage.setItem('admin_rail_groups', JSON.stringify(openGroups));
	}

	function toggleRailPin() {
		railPinned = !railPinned;
		localStorage.setItem('admin_rail_pinned', railPinned ? '1' : '0');
	}

	function setSectiune(s: string) {
		adminState.sectiuneActiva = s;
		localStorage.setItem('admin_sectiune', s);
		statsOpen = false;
		userMenuOpen = false;
		sectionDetailsOpen = false;
		cmdOpen = false;
	}

	function openCommandPalette() {
		cmdQuery = '';
		cmdIndex = 0;
		statsOpen = false;
		userMenuOpen = false;
		sectionDetailsOpen = false;
		cmdOpen = true;
		setTimeout(() => cmdInputEl?.focus(), 20);
	}

	function handleGlobalKeydown(e: KeyboardEvent) {
		if (!adminState.authenticated) return;
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			if (cmdOpen) cmdOpen = false;
			else openCommandPalette();
			return;
		}
		if (e.key === 'Escape') {
			cmdOpen = false;
			statsOpen = false;
			userMenuOpen = false;
			sectionDetailsOpen = false;
			mobileMenuOpen = false;
		}
	}

	function handleCmdKeydown(e: KeyboardEvent) {
		if (!cmdResults.length) return;
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			cmdIndex = (cmdIndex + 1) % cmdResults.length;
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			cmdIndex = (cmdIndex - 1 + cmdResults.length) % cmdResults.length;
		} else if (e.key === 'Enter') {
			e.preventDefault();
			const target = cmdResults[cmdIndex] ?? cmdResults[0];
			if (target) setSectiune(target.id);
		}
	}

	function handleWindowClick(e: MouseEvent) {
		const target = e.target as HTMLElement | null;
		if (!target) return;
		if (statsOpen && !target.closest('.stats-dropdown-anchor') && !target.closest('.stats-dropdown-drawer')) {
			statsOpen = false;
		}
		if (userMenuOpen && !target.closest('.user-dropdown-anchor')) {
			userMenuOpen = false;
		}
		if (sectionDetailsOpen && !target.closest('.section-details-dropdown')) {
			sectionDetailsOpen = false;
		}
	}

	async function handleLogin(e: SubmitEvent) {
		e.preventDefault();
		eroareLogin = '';
		adminState.incarcare = true;
		try {
			const { data, error } = await supabase.auth.signInWithPassword({ email, password });
			if (error) {
				eroareLogin = error.message;
			} else if (data.user) {
				await adminState.verifyAdminAndLoad(data.user);
				if (adminState.accessDenied) {
					eroareLogin = 'Acest cont nu are drepturi de administrator.';
				}
			}
		} catch (err) {
			eroareLogin = 'Eroare la autentificare.';
		} finally {
			adminState.incarcare = false;
		}
	}

	async function handleLogout() {
		userMenuOpen = false;
		await supabase.auth.signOut();
	}

	// Un moderator nu vede dashboard-ul/sectiunile fara drept: il mutam pe prima permisa.
	$effect(() => {
		if (!adminState.authenticated) return;
		if (adminState.canSee(adminState.sectiuneActiva)) return;
		const first = ['evenimente', 'servicii', 'echipament', 'produse', 'comenzi', 'galerie', 'blog', 'notificari', 'site']
			.find((s) => adminState.canSee(s));
		if (first) adminState.sectiuneActiva = first;
	});

	// Deschide automat grupul care contine sectiunea activa
	$effect(() => {
		const current = adminState.sectiuneActiva;
		for (const g of NAV_GROUPS) {
			if (g.items.some((i) => i.id === current) && !openGroups[g.key]) {
				openGroups = { ...openGroups, [g.key]: true };
				break;
			}
		}
	});

	onMount(() => {
		const saved = localStorage.getItem('admin_sectiune');
		if (saved) adminState.sectiuneActiva = saved;

		if (localStorage.getItem('admin_rail_pinned') === '1') {
			railPinned = true;
		}
		try {
			const savedGroups = localStorage.getItem('admin_rail_groups');
			if (savedGroups) {
				openGroups = { ...openGroups, ...JSON.parse(savedGroups) };
			}
		} catch {
			// ignora JSON invalid din localStorage
		}

		adminState.init();
	});
</script>

<svelte:window onkeydown={handleGlobalKeydown} onclick={handleWindowClick} />

<svelte:head>
	<title>HTCMX Airsoft — Admin Panel</title>
</svelte:head>

{#snippet navSvg(id: string)}
	<svg
		class="nav-svg"
		width="18"
		height="18"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="square"
		stroke-linejoin="miter"
		aria-hidden="true"
	>
		{#if id === 'evenimente'}
			<rect x="3" y="4" width="18" height="17" />
			<line x1="16" y1="2" x2="16" y2="6" />
			<line x1="8" y1="2" x2="8" y2="6" />
			<line x1="3" y1="10" x2="21" y2="10" />
			<rect x="8" y="14" width="3" height="3" />
		{:else if id === 'comenzi'}
			<polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2" />
			<polyline points="3.3 7.2 12 12 20.7 7.2" />
			<line x1="12" y1="22" x2="12" y2="12" />
		{:else if id === 'utilizatori'}
			<rect x="4" y="14" width="10" height="7" />
			<rect x="6.5" y="4" width="5" height="6" />
			<polyline points="16 14 20 14 20 21" />
			<rect x="15" y="5" width="4" height="5" />
		{:else if id === 'servicii'}
			<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9-3-3 6.9-6.9a6 6 0 0 1 7.9-7.9z" />
		{:else if id === 'echipament'}
			<circle cx="12" cy="12" r="7" />
			<line x1="12" y1="2" x2="12" y2="6" />
			<line x1="12" y1="18" x2="12" y2="22" />
			<line x1="2" y1="12" x2="6" y2="12" />
			<line x1="18" y1="12" x2="22" y2="12" />
			<rect x="10.5" y="10.5" width="3" height="3" />
		{:else if id === 'produse'}
			<rect x="3" y="3" width="8" height="8" />
			<rect x="13" y="3" width="8" height="8" />
			<rect x="3" y="13" width="8" height="8" />
			<rect x="13" y="13" width="8" height="8" />
		{:else if id === 'galerie'}
			<rect x="3" y="4" width="18" height="16" />
			<rect x="7" y="8" width="2.5" height="2.5" />
			<polyline points="21 15 16 10 8 20" />
		{:else if id === 'blog'}
			<rect x="4" y="3" width="16" height="18" />
			<line x1="8" y1="8" x2="16" y2="8" />
			<line x1="8" y1="12" x2="16" y2="12" />
			<line x1="8" y1="16" x2="13" y2="16" />
		{:else if id === 'site'}
			<rect x="6" y="2" width="12" height="20" />
			<line x1="10" y1="18" x2="14" y2="18" />
			<line x1="6" y1="6" x2="18" y2="6" />
		{:else if id === 'email'}
			<rect x="3" y="5" width="18" height="14" />
			<polyline points="3 6 12 13 21 6" />
		{:else if id === 'notificari'}
			<path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16z" />
			<line x1="10" y1="21" x2="14" y2="21" />
		{:else if id === 'backup'}
			<rect x="4" y="3" width="16" height="6" />
			<rect x="4" y="9" width="16" height="6" />
			<rect x="4" y="15" width="16" height="6" />
			<line x1="8" y1="6" x2="9" y2="6" />
			<line x1="8" y1="12" x2="9" y2="12" />
			<line x1="8" y1="18" x2="9" y2="18" />
		{:else if id === 'echipa'}
			<polygon points="12 2 20 5 20 12 12 22 4 12 4 5 12 2" />
			<polyline points="9 12 11 14 15 9.5" />
		{:else if id === 'dashboard'}
			<rect x="3" y="13" width="5" height="8" />
			<rect x="10" y="8" width="5" height="13" />
			<rect x="17" y="3" width="4" height="18" />
		{:else}
			<rect x="4" y="4" width="16" height="16" />
		{/if}
	</svg>
{/snippet}

<div class="admin-wrapper">
	{#if !adminState.authenticated}
		<LoginScreen
			bind:authenticated={adminState.authenticated}
			{handleLogin}
			bind:email
			bind:password
			bind:eroareLogin
			bind:incarcare={adminState.incarcare}
		/>
	{:else}
		<header class="admin-header">
			<div class="header-continut">
				<div class="brand-side">
					<button
						type="button"
						class="rail-toggle-btn"
						class:active={railPinned}
						onclick={toggleRailPin}
						title={railPinned ? 'Restrânge meniul lateral' : 'Fixează meniul lateral deschis'}
						aria-label={railPinned ? 'Restrânge meniul lateral' : 'Fixează meniul lateral deschis'}
					>
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
							<rect x="3" y="4" width="18" height="16" />
							<line x1="9" y1="4" x2="9" y2="20" />
						</svg>
					</button>

					<span class="brand-mark" aria-hidden="true">HX</span>
					<span class="logo-text">HTCMX</span>
					<span class="live-dot" title="Conectat live"></span>
					<span class="header-divider" aria-hidden="true">/</span>
					<span class="header-section-name">{activeMeta.label}</span>
				</div>

				<div class="header-actions">
					<button
						type="button"
						class="hdr-btn hdr-search-btn"
						onclick={openCommandPalette}
						title="Salt rapid între secțiuni (Ctrl+K)"
					>
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
							<circle cx="11" cy="11" r="7" />
							<line x1="20" y1="20" x2="16.2" y2="16.2" />
						</svg>
						<span class="hdr-btn-label">Salt rapid</span>
						<kbd class="kbd-tag">Ctrl K</kbd>
					</button>

					{#if adminState.isAdmin}
						<div class="stats-dropdown-anchor">
							<button
								type="button"
								class="hdr-btn hdr-stats-btn"
								class:open={statsOpen}
								aria-expanded={statsOpen}
								onclick={() => { statsOpen = !statsOpen; userMenuOpen = false; }}
							>
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
									<rect x="3" y="13" width="5" height="8" />
									<rect x="10" y="8" width="5" height="13" />
									<rect x="17" y="4" width="4" height="17" />
								</svg>
								<span class="hdr-btn-label">Statistici</span>
								{#if totalAlerts > 0}
									<span class="hdr-alert-chip" title="Comenzi noi + cereri noi + de finalizat">{totalAlerts}</span>
								{/if}
								<svg class="chevron-svg" class:rotated={statsOpen} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true">
									<polyline points="6 9 12 15 18 9" />
								</svg>
							</button>
						</div>
					{/if}

					<div class="user-dropdown-anchor">
						<button
							type="button"
							class="hdr-btn hdr-user-btn"
							class:open={userMenuOpen}
							aria-expanded={userMenuOpen}
							onclick={() => { userMenuOpen = !userMenuOpen; statsOpen = false; }}
						>
							<span class="user-initial">{(adminState.user?.email?.[0] ?? 'A').toUpperCase()}</span>
							<span class="hdr-btn-label">{adminState.isAdmin ? 'ADMIN' : 'STAFF'}</span>
							<svg class="chevron-svg" class:rotated={userMenuOpen} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true">
								<polyline points="6 9 12 15 18 9" />
							</svg>
						</button>

						{#if userMenuOpen}
							<div class="user-dropdown-menu" role="menu">
								<div class="user-dropdown-head">
									<span class="user-dropdown-role">{adminState.isAdmin ? 'Administrator' : 'Moderator'}</span>
									<span class="user-dropdown-email">{adminState.user?.email}</span>
								</div>
								<button
									type="button"
									class="user-dropdown-item"
									onclick={() => { userMenuOpen = false; adminState.refreshAll(); }}
								>
									<span>Reîncarcă datele</span>
									<span class="item-hint">Sync</span>
								</button>
								<button
									type="button"
									class="user-dropdown-item danger"
									onclick={handleLogout}
								>
									<span>Ieșire din cont</span>
									<span class="item-hint">→</span>
								</button>
							</div>
						{/if}
					</div>
				</div>
			</div>

			{#if adminState.isAdmin && statsOpen}
				<div class="stats-dropdown-drawer">
					<div class="stats-dropdown-inner">
						<StatsGrid
							venituri={adminState.venituri}
							comenziNoi={adminState.comenziNoi}
							utilTotal={adminState.utilTotal}
							evenimenteDeFinalizat={adminState.evenimenteDeFinalizat}
						/>
						<div class="quick-summary-strip">
							<button type="button" class="summary-chip" onclick={() => setSectiune('evenimente')}>
								<span class="summary-chip-lbl">Cereri noi</span>
								<strong class:gold={adminState.cereriNoi > 0}>{adminState.cereriNoi}</strong>
							</button>
							<button type="button" class="summary-chip" onclick={() => setSectiune('servicii')}>
								<span class="summary-chip-lbl">Servicii</span>
								<strong>{adminState.servicii.length}</strong>
							</button>
							<button type="button" class="summary-chip" onclick={() => setSectiune('produse')}>
								<span class="summary-chip-lbl">Produse</span>
								<strong>{adminState.produse.length}</strong>
							</button>
							<button type="button" class="summary-chip" onclick={() => setSectiune('echipament')}>
								<span class="summary-chip-lbl">Echipament</span>
								<strong>{adminState.echipament.length}</strong>
							</button>
							<button type="button" class="summary-chip" onclick={() => setSectiune('blog')}>
								<span class="summary-chip-lbl">Articole</span>
								<strong>{adminState.articole.length}</strong>
							</button>
							<button type="button" class="summary-chip" onclick={() => setSectiune('galerie')}>
								<span class="summary-chip-lbl">Galerie</span>
								<strong>{adminState.galerie.length}</strong>
							</button>
						</div>
					</div>
				</div>
			{/if}
		</header>

		<div class="layout-continut">
			<div class="rail-slot" class:pinned={railPinned}>
				<aside
					class="sidebar tactical-rail"
					class:expanded={railExpanded}
					class:pinned={railPinned}
					onmouseenter={() => { railHovered = true; }}
					onmouseleave={() => { railHovered = false; }}
				>
					<nav class="rail-nav" aria-label="Navigare administrare">
						{#each visibleGroups as group, gi}
							{@const isGroupOpen = openGroups[group.key] ?? true}
							{@const groupAlerts = getGroupAlertCount(group)}
							<div class="rail-group" class:first={gi === 0}>
								{#if railExpanded}
									<button
										type="button"
										class="rail-group-header"
										aria-expanded={isGroupOpen}
										onclick={() => toggleGroup(group.key)}
									>
										<span class="rail-group-title">{group.label}</span>
										<span class="rail-group-meta">
											{#if !isGroupOpen && groupAlerts > 0}
												<span class="rail-mini-alert">{groupAlerts}</span>
											{/if}
											<svg class="chevron-svg" class:rotated={isGroupOpen} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true">
												<polyline points="6 9 12 15 18 9" />
											</svg>
										</span>
									</button>
								{:else if gi > 0}
									<div class="rail-divider" aria-hidden="true"></div>
								{/if}

								{#if isGroupOpen || !railExpanded}
									<div class="rail-group-items" class:compact-hidden={!isGroupOpen && !railExpanded}>
										{#each group.items as item}
											{@const badge = getItemBadge(item.id)}
											<button
												type="button"
												class="rail-item"
												class:activ={adminState.sectiuneActiva === item.id}
												onclick={() => setSectiune(item.id)}
												title={railExpanded ? undefined : item.label}
											>
												<span class="nav-icon">
													{@render navSvg(item.id)}
													{#if !railExpanded && badge?.alert}
														<span class="icon-alert-dot" aria-hidden="true"></span>
													{/if}
												</span>
												<span class="nav-label">{item.label}</span>
												{#if badge && railExpanded}
													<span class="nav-badge" class:alert={badge.alert}>{badge.value}</span>
												{/if}
											</button>
										{/each}
									</div>
								{/if}
							</div>
						{/each}
					</nav>

					<div class="rail-footer">
						<button
							type="button"
							class="rail-pin-btn"
							onclick={toggleRailPin}
							title={railPinned ? 'Auto-ascunde bara laterală' : 'Fixează bara laterală deschisă'}
						>
							<span class="nav-icon">
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true">
									{#if railPinned}
										<polyline points="15 18 9 12 15 6" />
									{:else}
										<polyline points="9 18 15 12 9 6" />
									{/if}
								</svg>
							</span>
							<span class="nav-label">{railPinned ? 'Restrânge' : 'Fixează meniul'}</span>
						</button>
					</div>
				</aside>
			</div>

			<main class="zona-lucru">
				<div class="context-bar">
					<div class="context-crumb">
						<span class="context-group">{activeMeta.group}</span>
						<span class="context-sep" aria-hidden="true">/</span>
						<span class="context-title">{activeMeta.label}</span>
						{#if sectionDetails.count !== null}
							<span class="context-count">{sectionDetails.count}</span>
						{/if}
					</div>

					<div class="context-tools">
						<button
							type="button"
							class="context-sync-btn"
							class:spinning={adminState.incarcare}
							onclick={() => adminState.refreshAll()}
							title="Reîncarcă datele"
							aria-label="Reîncarcă datele"
						>
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
								<polyline points="23 4 23 10 17 10" />
								<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
							</svg>
						</button>

						<details class="section-details-dropdown" bind:open={sectionDetailsOpen}>
							<summary class="details-summary-btn">
								<span>Detalii</span>
								<svg class="chevron-svg details-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true">
									<polyline points="6 9 12 15 18 9" />
								</svg>
							</summary>
							<div class="section-details-panel">
								<div class="section-details-grid">
									{#each sectionDetails.metrics as m}
										<div class="detail-metric" data-tone={m.tone ?? 'gold'}>
											<span class="detail-metric-label">{m.label}</span>
											<strong class="detail-metric-val">{m.value}</strong>
										</div>
									{/each}
								</div>
							</div>
						</details>
					</div>
				</div>

				{#key adminState.sectiuneActiva}
					<div class="view-stage">
						{#if adminState.sectiuneActiva === 'dashboard' && adminState.isAdmin}
							<div class="mobile-only-stats">
								<StatsGrid
									venituri={adminState.venituri}
									comenziNoi={adminState.comenziNoi}
									utilTotal={adminState.utilTotal}
									evenimenteDeFinalizat={adminState.evenimenteDeFinalizat}
								/>
							</div>
						{:else if adminState.sectiuneActiva === 'evenimente'}
							<EventsManager
								bind:evenimente={adminState.evenimente}
								bind:rezervari={adminState.rezervari}
								servicii={adminState.servicii}
								refreshEvents={() => adminState.refreshEvents()}
								refreshBookings={() => adminState.refreshBookings()}
							/>
						{:else if adminState.sectiuneActiva === 'metrici'}
			<MetricsManager />
		{:else if adminState.sectiuneActiva === 'echipament'}
							<EquipmentManager bind:echipament={adminState.echipament} refreshEquipment={() => adminState.refreshAll()} />
						{:else if adminState.sectiuneActiva === 'produse'}
							<ShopManager bind:produse={adminState.produse} refreshProducts={() => adminState.refreshAll()} />
						{:else if adminState.sectiuneActiva === 'comenzi'}
							<OrdersManager bind:comenzi={adminState.comenzi} refreshOrders={() => adminState.refreshAll()} />
						{:else if adminState.sectiuneActiva === 'utilizatori'}
							<UsersManager bind:utilTotal={adminState.utilTotal} />
						{:else if adminState.sectiuneActiva === 'servicii'}
							<ServicesManager bind:servicii={adminState.servicii} bind:parteneri={adminState.parteneri} refreshServices={() => adminState.refreshAll()} refreshPartners={() => adminState.refreshAll()} />
						{:else if adminState.sectiuneActiva === 'galerie'}
							<GalleryManager bind:galerie={adminState.galerie} refreshGallery={() => adminState.refreshAll()} />
						{:else if adminState.sectiuneActiva === 'blog'}
							<BlogManager bind:articole={adminState.articole} refreshPosts={() => adminState.refreshPosts()} />
						{:else if adminState.sectiuneActiva === 'email'}
							<EmailManager />
						{:else if adminState.sectiuneActiva === 'notificari'}
							<NotificationsPanel evenimente={adminState.evenimente} />
						{:else if adminState.sectiuneActiva === 'site'}
							<SiteContentManager bind:continutSite={adminState.continutSite} refreshSite={() => adminState.refreshAll()} />
						{:else if adminState.sectiuneActiva === 'backup' && adminState.isAdmin}
							<BackupManager />
						{:else if adminState.sectiuneActiva === 'echipa' && adminState.isAdmin}
							<TeamManager />
						{/if}
					</div>
				{/key}
			</main>
		</div>

		<!-- Command Palette (Ctrl+K) -->
		{#if cmdOpen}
			<div class="cmd-overlay" onclick={(e) => { if (e.target === e.currentTarget) cmdOpen = false; }} role="presentation">
				<div class="cmd-dialog" role="dialog" aria-modal="true" aria-label="Salt rapid" tabindex="-1">
					<div class="cmd-search-row">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">
							<circle cx="11" cy="11" r="7" />
							<line x1="20" y1="20" x2="16.2" y2="16.2" />
						</svg>
						<input
							bind:this={cmdInputEl}
							bind:value={cmdQuery}
							oninput={() => { cmdIndex = 0; }}
							onkeydown={handleCmdKeydown}
							type="text"
							placeholder="Mergi la secțiune (ex: servicii, comenzi, blog)..."
							autocomplete="off"
						/>
						<kbd class="kbd-tag">ESC</kbd>
					</div>
					<div class="cmd-list">
						{#each cmdResults as item, idx}
							{@const badge = getItemBadge(item.id)}
							<button
								type="button"
								class="cmd-item"
								class:selected={idx === cmdIndex}
								class:current={adminState.sectiuneActiva === item.id}
								onmouseenter={() => { cmdIndex = idx; }}
								onclick={() => setSectiune(item.id)}
							>
								<span class="cmd-item-left">
									{@render navSvg(item.id)}
									<span class="cmd-item-label">{item.label}</span>
									<span class="cmd-item-group">{item.groupLabel}</span>
								</span>
								{#if badge}
									<span class="nav-badge" class:alert={badge.alert}>{badge.value}</span>
								{/if}
							</button>
						{:else}
							<div class="cmd-empty">Nicio secțiune găsită pentru „{cmdQuery}”.</div>
						{/each}
					</div>
				</div>
			</div>
		{/if}

		<!-- Mobile Drawer Menu (grupuri dropdown patratice) -->
		{#if mobileMenuOpen}
			<div class="mobile-drawer-overlay" onclick={(e) => { if (e.target === e.currentTarget) mobileMenuOpen = false; }} role="presentation">
				<div class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Meniu administrare" tabindex="-1">
					<div class="drawer-header">
						<h2>Meniu HTCMX</h2>
						<button type="button" class="btn-icon" onclick={() => (mobileMenuOpen = false)} aria-label="Închide">×</button>
					</div>
					<nav class="drawer-nav">
						{#each visibleGroups as group}
							<details class="drawer-group" open={group.items.some((i) => i.id === adminState.sectiuneActiva) || group.key === 'operational'}>
								<summary>
									<span>{group.label}</span>
									<svg class="chevron-svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true">
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</summary>
								<div class="drawer-group-items">
									{#each group.items as item}
										{@const badge = getItemBadge(item.id)}
										<button
											type="button"
											class:activ={adminState.sectiuneActiva === item.id}
											onclick={() => { setSectiune(item.id); mobileMenuOpen = false; }}
										>
											<span class="drawer-btn-left">
												{@render navSvg(item.id)}
												<span>{item.label}</span>
											</span>
											{#if badge}
												<span class="nav-badge" class:alert={badge.alert}>{badge.value}</span>
											{/if}
										</button>
									{/each}
								</div>
							</details>
						{/each}
					</nav>
				</div>
			</div>
		{/if}

		<!-- Mobile Bottom Nav -->
		<nav class="mobile-nav" aria-label="Navigare rapidă mobil">
			{#if adminState.canSee('dashboard')}
				<button type="button" class:activ={adminState.sectiuneActiva === 'dashboard'} onclick={() => setSectiune('dashboard')}>
					{@render navSvg('dashboard')}<small>Stats</small>
				</button>
			{/if}
			{#if adminState.canSee('evenimente')}
				<button type="button" class:activ={adminState.sectiuneActiva === 'evenimente'} onclick={() => setSectiune('evenimente')}>
					{@render navSvg('evenimente')}<small>Evenim.</small>
				</button>
			{/if}
			{#if adminState.canSee('comenzi')}
				<button type="button" class:activ={adminState.sectiuneActiva === 'comenzi'} onclick={() => setSectiune('comenzi')}>
					{@render navSvg('comenzi')}<small>Comenzi</small>
				</button>
			{/if}
			<button type="button" onclick={() => (mobileMenuOpen = true)}>
				<svg class="nav-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true">
					<line x1="3" y1="6" x2="21" y2="6" />
					<line x1="3" y1="12" x2="21" y2="12" />
					<line x1="3" y1="18" x2="21" y2="18" />
				</svg>
				<small>Meniu</small>
			</button>
			<button type="button" onclick={handleLogout}>
				<svg class="nav-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true">
					<polyline points="15 3 21 3 21 21 15 21" />
					<polyline points="10 17 15 12 10 7" />
					<line x1="3" y1="12" x2="15" y2="12" />
				</svg>
				<small>Ieșire</small>
			</button>
		</nav>
	{/if}
</div>

<ToastHost />
<ConfirmHost />

<style>
	.admin-wrapper {
		min-height: 100vh;
		background: var(--bg-dark);
		display: flex;
		flex-direction: column;
	}

	/* ---- HEADER SLIM ---- */
	.rail-toggle-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 3.2rem;
		height: 3.2rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: rgba(0, 0, 0, 0.25);
		color: var(--text-grey);
		cursor: pointer;
		transition: border-color var(--t-fast) ease, color var(--t-fast) ease, background-color var(--t-fast) ease;
	}
	.rail-toggle-btn:hover,
	.rail-toggle-btn.active {
		border-color: var(--primary);
		color: var(--primary);
		background: var(--primary-tint);
	}

	.brand-mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.8rem;
		height: 2.8rem;
		background: var(--primary);
		color: var(--bg-dark);
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 1.4rem;
		letter-spacing: 0.5px;
		border-radius: var(--radius-xs);
		flex-shrink: 0;
	}

	.live-dot {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 1px;
		background: var(--success);
		animation: livePulse 2.4s infinite;
		flex-shrink: 0;
	}

	.header-divider {
		color: var(--border-strong);
		font-size: 1.5rem;
	}

	.header-section-name {
		font-family: var(--font-heading);
		font-size: 1.35rem;
		font-weight: 500;
		letter-spacing: 1px;
		text-transform: uppercase;
		color: var(--text-grey);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.header-actions {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		flex-shrink: 0;
	}

	.hdr-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.7rem;
		height: 3.4rem;
		padding: 0 1.1rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: rgba(0, 0, 0, 0.28);
		color: var(--text);
		font-family: var(--font-heading);
		font-size: 1.25rem;
		font-weight: 500;
		letter-spacing: 0.8px;
		text-transform: uppercase;
		cursor: pointer;
		transition: border-color var(--t-fast) ease, background-color var(--t-fast) ease, color var(--t-fast) ease;
	}
	.hdr-btn:hover,
	.hdr-btn.open {
		border-color: var(--primary);
		background: var(--primary-tint);
		color: var(--primary);
	}

	.kbd-tag {
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: 600;
		letter-spacing: 0.3px;
		color: var(--text-grey);
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid var(--border);
		border-radius: var(--radius-xs);
		padding: 0.15rem 0.5rem;
	}

	.hdr-alert-chip {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 1.9rem;
		height: 1.8rem;
		padding: 0 0.45rem;
		border-radius: var(--radius-xs);
		background: var(--primary);
		color: var(--bg-dark);
		font-family: var(--font-heading);
		font-size: 1.1rem;
		font-weight: 700;
	}

	.user-initial {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.1rem;
		height: 2.1rem;
		background: var(--primary-tint2);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-xs);
		color: var(--primary);
		font-family: var(--font-heading);
		font-size: 1.2rem;
		font-weight: 700;
	}

	.chevron-svg {
		transition: transform var(--t-base) var(--ease-tactical);
		flex-shrink: 0;
	}
	.chevron-svg.rotated {
		transform: rotate(180deg);
	}

	/* ---- USER DROPDOWN ---- */
	.user-dropdown-anchor {
		position: relative;
	}

	.user-dropdown-menu {
		position: absolute;
		top: calc(100% + 0.6rem);
		right: 0;
		width: 24rem;
		background: var(--bg-surface);
		border: 1px solid var(--border-strong);
		border-top: 2px solid var(--primary);
		border-radius: var(--radius-md);
		box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6);
		z-index: 250;
		overflow: hidden;
		animation: dropdownReveal var(--t-base) var(--ease-tactical);
	}

	.user-dropdown-head {
		padding: 1.2rem 1.4rem;
		border-bottom: 1px solid var(--border);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.user-dropdown-role {
		font-family: var(--font-heading);
		font-size: 1.15rem;
		letter-spacing: 1px;
		text-transform: uppercase;
		color: var(--primary);
	}
	.user-dropdown-email {
		font-size: 1.25rem;
		color: var(--text-grey);
		word-break: break-all;
	}

	.user-dropdown-item {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1.05rem 1.4rem;
		border: none;
		border-bottom: 1px solid rgba(197, 160, 48, 0.08);
		background: transparent;
		color: var(--text);
		font-family: var(--font-heading);
		font-size: 1.3rem;
		letter-spacing: 0.6px;
		text-transform: uppercase;
		cursor: pointer;
		transition: background-color var(--t-fast) ease, color var(--t-fast) ease;
	}
	.user-dropdown-item:last-child { border-bottom: none; }
	.user-dropdown-item:hover {
		background: var(--primary-tint);
		color: var(--primary);
	}
	.user-dropdown-item.danger { color: var(--danger); }
	.user-dropdown-item.danger:hover {
		background: var(--danger-tint);
		color: var(--danger);
	}
	.item-hint {
		font-size: 1.1rem;
		opacity: 0.65;
	}

	/* ---- STATS DROPDOWN DRAWER ---- */
	.stats-dropdown-drawer {
		border-top: 1px solid var(--border);
		background: rgba(10, 26, 10, 0.98);
		box-shadow: 0 18px 42px rgba(0, 0, 0, 0.6);
		animation: dropdownReveal var(--t-base) var(--ease-tactical);
	}
	.stats-dropdown-inner {
		max-width: 140rem;
		margin: 0 auto;
		padding: 1.4rem 2.4rem 1.8rem;
	}
	.stats-dropdown-inner :global(.performanta-sectiune) {
		margin-bottom: 1.2rem !important;
	}
	.stats-dropdown-inner :global(.stats-wrapper) {
		padding: 1.4rem !important;
		background: var(--bg-surface) !important;
	}

	.quick-summary-strip {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 0.8rem;
	}
	.summary-chip {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.85rem 1.2rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--bg-card);
		color: var(--text);
		cursor: pointer;
		transition: border-color var(--t-fast) ease, background-color var(--t-fast) ease, transform var(--t-fast) ease;
	}
	.summary-chip:hover {
		border-color: var(--primary);
		background: var(--primary-tint);
		transform: translateY(-1px);
	}
	.summary-chip-lbl {
		font-family: var(--font-heading);
		font-size: 1.15rem;
		letter-spacing: 0.7px;
		text-transform: uppercase;
		color: var(--text-grey);
	}
	.summary-chip strong {
		font-family: var(--font-heading);
		font-size: 1.55rem;
		color: var(--text);
	}
	.summary-chip strong.gold {
		color: var(--primary);
	}

	/* ---- LAYOUT + TACTICAL RAIL ---- */
	.layout-continut {
		display: flex;
		flex: 1;
		width: 100%;
		min-height: calc(100vh - var(--header-h));
	}

	.rail-slot {
		position: relative;
		width: var(--rail-collapsed);
		flex-shrink: 0;
		transition: width 220ms var(--ease-tactical);
		z-index: 90;
	}
	.rail-slot.pinned {
		width: var(--rail-expanded);
	}

	.tactical-rail {
		position: fixed;
		top: var(--header-h);
		left: 0;
		bottom: 0;
		width: var(--rail-collapsed);
		background: var(--bg-surface);
		border-right: 1px solid var(--border);
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 1rem 0.7rem;
		overflow-x: hidden;
		overflow-y: auto;
		transition: width 220ms var(--ease-tactical), box-shadow 220ms ease, border-color 220ms ease;
	}
	.tactical-rail.expanded {
		width: var(--rail-expanded);
		border-right-color: var(--border-strong);
		box-shadow: 12px 0 36px rgba(0, 0, 0, 0.55);
	}
	.tactical-rail.pinned {
		box-shadow: none;
	}

	.rail-nav {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.rail-group {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.rail-divider {
		height: 1px;
		background: var(--border);
		margin: 0.45rem 0.6rem;
	}

	.rail-group-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		padding: 0.55rem 0.85rem;
		border: none;
		border-radius: var(--radius-xs);
		background: transparent;
		color: var(--text-muted);
		font-family: var(--font-heading);
		font-size: 1.1rem;
		font-weight: 600;
		letter-spacing: 1.4px;
		text-transform: uppercase;
		cursor: pointer;
		white-space: nowrap;
		transition: color var(--t-fast) ease, background-color var(--t-fast) ease;
	}
	.rail-group-header:hover {
		color: var(--primary);
		background: rgba(197, 160, 48, 0.05);
	}
	.rail-group-meta {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}
	.rail-mini-alert {
		background: var(--primary);
		color: var(--bg-dark);
		font-size: 1rem;
		font-weight: 700;
		padding: 0.05rem 0.45rem;
		border-radius: var(--radius-xs);
	}

	.rail-group-items {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		animation: dropdownReveal var(--t-fast) var(--ease-tactical);
	}
	.rail-group-items.compact-hidden {
		display: none;
	}

	.rail-item,
	.rail-pin-btn {
		position: relative;
		display: flex;
		align-items: center;
		gap: 1.15rem;
		width: 100%;
		min-height: 3.8rem;
		padding: 0.75rem 1.4rem;
		border: 1px solid transparent;
		border-left: 3px solid transparent;
		border-radius: var(--radius-xs);
		background: transparent;
		color: var(--text-grey);
		font-family: var(--font-heading);
		font-size: 1.38rem;
		font-weight: 500;
		letter-spacing: 0.7px;
		text-transform: uppercase;
		text-align: left;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color var(--t-fast) ease, color var(--t-fast) ease, border-color var(--t-fast) ease;
	}
	.rail-item:hover,
	.rail-pin-btn:hover {
		background: var(--bg-hover);
		color: var(--text);
	}
	.rail-item.activ {
		background: var(--primary-tint2);
		color: var(--primary);
		border-color: rgba(197, 160, 48, 0.22);
		border-left-color: var(--primary);
		font-weight: 600;
	}

	.nav-icon {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		flex-shrink: 0;
	}

	.icon-alert-dot {
		position: absolute;
		top: -2px;
		right: -3px;
		width: 0.65rem;
		height: 0.65rem;
		background: var(--primary);
		border: 1px solid var(--bg-surface);
		border-radius: 1px;
	}

	.nav-label {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		opacity: 0;
		transform: translateX(-4px);
		transition: opacity var(--t-fast) ease, transform var(--t-fast) var(--ease-tactical);
	}
	.tactical-rail.expanded .nav-label {
		opacity: 1;
		transform: translateX(0);
	}

	.nav-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 2rem;
		height: 1.9rem;
		padding: 0 0.5rem;
		border-radius: var(--radius-xs);
		background: rgba(240, 237, 230, 0.08);
		border: 1px solid var(--border);
		color: var(--text-grey);
		font-family: var(--font-heading);
		font-size: 1.1rem;
		font-weight: 600;
	}
	.nav-badge.alert {
		background: var(--primary);
		border-color: var(--primary);
		color: var(--bg-dark);
		font-weight: 700;
	}

	.rail-footer {
		border-top: 1px solid var(--border);
		padding-top: 0.8rem;
		margin-top: 1rem;
	}
	.rail-pin-btn {
		font-size: 1.2rem;
		color: var(--text-muted);
	}

	/* ---- CONTEXT BAR + DROPDOWN DETALII ---- */
	.context-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1.2rem;
		padding-bottom: 1.2rem;
		margin-bottom: 1.8rem;
		border-bottom: 1px solid var(--border);
		flex-wrap: wrap;
	}

	.context-crumb {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		min-width: 0;
	}
	.context-group {
		font-family: var(--font-heading);
		font-size: 1.2rem;
		letter-spacing: 1.3px;
		text-transform: uppercase;
		color: var(--text-muted);
	}
	.context-sep {
		color: var(--border-strong);
		font-size: 1.3rem;
	}
	.context-title {
		font-family: var(--font-heading);
		font-size: 1.9rem;
		font-weight: 600;
		letter-spacing: 1.1px;
		text-transform: uppercase;
		color: var(--primary);
	}
	.context-count {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 2.2rem;
		height: 2rem;
		padding: 0 0.6rem;
		border-radius: var(--radius-xs);
		background: var(--primary-tint);
		border: 1px solid var(--border);
		color: var(--primary);
		font-family: var(--font-heading);
		font-size: 1.15rem;
		font-weight: 600;
	}

	.context-tools {
		display: flex;
		align-items: flex-start;
		gap: 0.8rem;
		position: relative;
	}

	.context-sync-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 3.2rem;
		height: 3.2rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--bg-surface);
		color: var(--text-grey);
		cursor: pointer;
		transition: border-color var(--t-fast) ease, color var(--t-fast) ease, background-color var(--t-fast) ease;
	}
	.context-sync-btn:hover {
		border-color: var(--primary);
		color: var(--primary);
		background: var(--primary-tint);
	}
	.context-sync-btn.spinning svg {
		animation: spinSync 0.85s linear infinite;
	}
	@keyframes spinSync {
		from { transform: rotate(0deg); }
		to { transform: rotate(360deg); }
	}

	.section-details-dropdown {
		position: relative;
		background: var(--bg-surface);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
	}
	.details-summary-btn {
		height: 3.2rem;
		padding: 0 1.1rem;
		font-family: var(--font-heading);
		font-size: 1.2rem;
		font-weight: 500;
		letter-spacing: 0.9px;
		text-transform: uppercase;
		color: var(--text-grey);
		transition: color var(--t-fast) ease, background-color var(--t-fast) ease;
	}
	.details-summary-btn:hover {
		color: var(--primary);
		background: var(--primary-tint);
	}
	.section-details-dropdown[open] .details-summary-btn {
		color: var(--primary);
		background: var(--primary-tint);
	}
	.section-details-dropdown[open] .details-chevron {
		transform: rotate(180deg);
	}
	.section-details-panel {
		position: absolute;
		top: calc(100% + 0.5rem);
		right: 0;
		min-width: 28rem;
		max-width: 90vw;
		padding: 1rem;
		background: var(--bg-surface);
		border: 1px solid var(--border-strong);
		border-top: 2px solid var(--primary);
		border-radius: var(--radius-md);
		box-shadow: 0 14px 36px rgba(0, 0, 0, 0.58);
		z-index: 80;
	}
	.section-details-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(11rem, 1fr));
		gap: 0.8rem;
	}
	.detail-metric {
		padding: 0.9rem 1.1rem;
		background: var(--bg-dark);
		border: 1px solid var(--border);
		border-left: 2px solid var(--primary);
		border-radius: var(--radius-xs);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.detail-metric[data-tone='green'] { border-left-color: var(--success); }
	.detail-metric[data-tone='blue']  { border-left-color: var(--accent-blue); }
	.detail-metric-label {
		font-family: var(--font-heading);
		font-size: 1.05rem;
		letter-spacing: 0.8px;
		text-transform: uppercase;
		color: var(--text-grey);
	}
	.detail-metric-val {
		font-family: var(--font-heading);
		font-size: 1.8rem;
		font-weight: 700;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}

	/* ---- VIEW TRANSITION ---- */
	.view-stage {
		animation: viewEnter 190ms var(--ease-tactical);
	}

	.mobile-only-stats {
		display: none;
	}

	/* ---- COMMAND PALETTE (Ctrl+K) ---- */
	.cmd-overlay {
		position: fixed;
		inset: 0;
		background: rgba(4, 12, 4, 0.78);
		backdrop-filter: blur(4px);
		z-index: 1500;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding: 12vh 1.6rem 2rem;
	}
	.cmd-dialog {
		width: 100%;
		max-width: 52rem;
		background: var(--bg-surface);
		border: 1px solid var(--border-strong);
		border-top: 3px solid var(--primary);
		border-radius: var(--radius-md);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
		overflow: hidden;
		animation: modalPop var(--t-base) var(--ease-tactical);
	}
	.cmd-search-row {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1.2rem 1.4rem;
		border-bottom: 1px solid var(--border);
		color: var(--primary);
	}
	.cmd-search-row input {
		flex: 1;
		background: transparent;
		border: none;
		color: var(--text);
		font-size: 1.5rem;
		font-family: var(--font-body);
		outline: none;
	}
	.cmd-search-row input::placeholder {
		color: var(--text-muted);
	}
	.cmd-list {
		max-height: 36rem;
		overflow-y: auto;
		padding: 0.6rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.cmd-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		width: 100%;
		padding: 0.95rem 1.2rem;
		border: 1px solid transparent;
		border-left: 3px solid transparent;
		border-radius: var(--radius-xs);
		background: transparent;
		color: var(--text);
		cursor: pointer;
		text-align: left;
		transition: background-color var(--t-fast) ease, border-color var(--t-fast) ease;
	}
	.cmd-item.selected {
		background: var(--primary-tint2);
		border-left-color: var(--primary);
		color: var(--primary);
	}
	.cmd-item.current .cmd-item-label {
		color: var(--primary);
	}
	.cmd-item-left {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.cmd-item-label {
		font-family: var(--font-heading);
		font-size: 1.45rem;
		letter-spacing: 0.7px;
		text-transform: uppercase;
	}
	.cmd-item-group {
		font-size: 1.15rem;
		color: var(--text-muted);
	}
	.cmd-empty {
		padding: 2.4rem 1.4rem;
		text-align: center;
		font-size: 1.35rem;
		color: var(--text-grey);
	}

	/* ---- MOBILE DRAWER HELPERS ---- */
	.drawer-btn-left {
		display: inline-flex;
		align-items: center;
		gap: 1rem;
	}
	:global(.drawer-group[open] > summary .chevron-svg) {
		transform: rotate(180deg);
	}

	/* ---- RESPONSIVE ---- */
	@media (max-width: 900px) {
		.hdr-search-btn .hdr-btn-label,
		.hdr-search-btn .kbd-tag {
			display: none;
		}
	}

	@media (max-width: 600px) {
		.rail-toggle-btn {
			display: none;
		}
		.mobile-only-stats {
			display: block;
		}
		.stats-dropdown-anchor,
		.stats-dropdown-drawer,
		.header-divider,
		.header-section-name,
		.hdr-user-btn .hdr-btn-label {
			display: none;
		}
		.context-bar {
			margin-bottom: 1.2rem;
			padding-bottom: 1rem;
		}
		.context-group,
		.context-sep {
			display: none;
		}
		.context-title {
			font-size: 1.7rem;
		}
		.section-details-panel {
			min-width: 24rem;
		}
	}
</style>
