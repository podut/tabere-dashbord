import { supabase } from '$lib/supabase';
import { getSupabaseAdmin } from '$lib/server/supabase.server';

const PUBLIC_EVENT_COLUMNS =
	'id, title, type, description, date, end_date, start_time, duration, capacity, price, currency, max_participants, image_url, gallery, location, status, positions, created_at';

const ACTIVE_STATUSES = ['nou', 'confirmat'] as const;

/**
 * Evenimente publice, active, cu data viitoare (sau in ziua curenta, pana la 23:59:59),
 * impreuna cu booked_count real calculat server-side (cu service_role, ca sa nu fie
 * filtrat la 0 de RLS-ul pe bookings). Nu returneaza PII, doar numarul agregat per eveniment.
 */
export async function getPublicUpcomingEvents(now: Date = new Date()) {
	const { data, error } = await supabase
		.from('events')
		.select(PUBLIC_EVENT_COLUMNS)
		.eq('active', true)
		.eq('is_public', true)
		.order('date', { ascending: true });

	if (error) throw error;

	const events = (data || []).filter((e) => {
		const datePart = e.date?.substring(0, 10);
		if (!datePart) return false;
		const expiryLimit = new Date(`${datePart}T23:59:59`);
		return expiryLimit >= now;
	});

	if (events.length === 0) return [];

	const eventIds = events.map((e) => e.id);
	const { data: bookings, error: bookingsError } = await getSupabaseAdmin()
		.from('bookings')
		.select('event_id')
		.in('event_id', eventIds)
		.in('status', [...ACTIVE_STATUSES]);

	if (bookingsError) throw bookingsError;

	const bookedCount = new Map<string, number>();
	for (const b of bookings || []) {
		if (!b.event_id) continue;
		bookedCount.set(b.event_id, (bookedCount.get(b.event_id) || 0) + 1);
	}

	return events.map((e) => ({
		...e,
		booked_count: bookedCount.get(e.id) || 0
	}));
}
