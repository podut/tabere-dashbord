import { supabase } from '$lib/supabase';
import { getSupabaseAdmin } from '$lib/server/supabase.server';

export class PublicBookingError extends Error {
	constructor(
		message: string,
		public status: number
	) {
		super(message);
	}
}

export type PublicBookingInput = {
	event_id?: string | null;
	activity_title?: string;
	nume_client: string;
	email?: string;
	telefon?: string;
	mesaj?: string;
	selected_position?: string;
};

const ACTIVE_STATUSES = ['nou', 'confirmat'];

type AtomicBookingRpcResult = {
	ok?: boolean;
	status?: number;
	id?: string;
	error?: string;
};

/**
 * Creeaza o rezervare publica dupa validare server-side:
 * - foloseste RPC-ul atomic create_public_booking (FOR UPDATE pe eveniment,
 *   eliminand race condition-ul de capacitate); daca functia nu a fost inca
 *   aplicata pe baza de date (PGRST202), cade pe verificarea secventiala +
 *   insert server-side cu service_role (zero-downtime la deploy)
 * - statusul e mereu 'nou', indiferent ce trimite clientul
 * - nu se mai foloseste device_id (id fals, nepersistent, fara valoare reala)
 */
export async function createPublicBooking(input: PublicBookingInput) {
	const cleanName = input.nume_client?.trim();
	if (!cleanName) {
		throw new PublicBookingError('nume_client este obligatoriu', 400);
	}

	const admin = getSupabaseAdmin();

	if (typeof admin.rpc === 'function') {
		const { data: rpcData, error: rpcError } = await admin.rpc('create_public_booking', {
			p_nume_client: cleanName,
			p_event_id: input.event_id || null,
			p_activity_title: input.activity_title?.trim() || null,
			p_email: input.email?.trim() || null,
			p_telefon: input.telefon?.trim() || null,
			p_mesaj: input.mesaj?.trim() || null,
			p_selected_position: input.selected_position || null
		});

		if (!rpcError && rpcData && typeof rpcData === 'object') {
			const res = rpcData as AtomicBookingRpcResult;
			if (res.ok && res.id) {
				return { id: res.id };
			}
			if (res.ok === false) {
				throw new PublicBookingError(
					res.error || 'Rezervarea nu a putut fi procesata',
					typeof res.status === 'number' ? res.status : 400
				);
			}
		}

		if (rpcError && rpcError.code !== 'PGRST202') {
			throw rpcError;
		}
	}

	let eventTitle: string | undefined;

	if (input.event_id) {
		const { data: event, error: eventError } = await supabase
			.from('events')
			.select('id, active, is_public, max_participants, title')
			.eq('id', input.event_id)
			.maybeSingle();

		if (eventError) throw eventError;
		if (!event || !event.active || !event.is_public) {
			throw new PublicBookingError('Evenimentul nu exista sau nu mai este disponibil', 404);
		}
		eventTitle = event.title ?? undefined;

		if (typeof event.max_participants === 'number') {
			const { count, error: countError } = await admin
				.from('bookings')
				.select('id', { count: 'exact', head: true })
				.eq('event_id', input.event_id)
				.in('status', ACTIVE_STATUSES);

			if (countError) throw countError;
			if ((count ?? 0) >= event.max_participants) {
				throw new PublicBookingError('Evenimentul este complet ocupat', 409);
			}
		}
	}

	// Insert server-side cu service_role: clientul anon + RETURNING (.select) e respins de RLS
	// (policy SELECT cere admin/proprietar, randul nou are user_id null) => 500 la inscriere.
	const { data, error } = await admin
		.from('bookings')
		.insert([
			{
				event_id: input.event_id || null,
				activity_title: input.activity_title ?? eventTitle,
				nume_client: cleanName,
				email: input.email?.trim() || null,
				telefon: input.telefon?.trim() || null,
				mesaj: input.mesaj?.trim() || null,
				selected_position: input.selected_position || null,
				status: 'nou'
			}
		])
		.select('id')
		.single();

	if (error) throw error;
	return data;
}
