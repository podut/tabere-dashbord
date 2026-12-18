import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
	events: { data: [] as any[], error: null as unknown },
	bookings: { data: [] as any[], error: null as unknown },
	adminCalled: false,
	selectedEventsCols: '',
	selectedBookingsCols: ''
}));

vi.mock('$lib/supabase', () => ({
	supabase: {
		from: () => {
			const q: any = {
				select: (cols: string) => {
					state.selectedEventsCols = cols;
					return q;
				},
				eq: () => q,
				order: async () => state.events
			};
			return q;
		}
	}
}));

vi.mock('$lib/server/supabase.server', () => ({
	getSupabaseAdmin: () => ({
		from: () => {
			state.adminCalled = true;
			const q: any = {
				select: (cols: string) => {
					state.selectedBookingsCols = cols;
					return q;
				},
				in: () => q,
				then: (resolve: any) => resolve(state.bookings)
			};
			return q;
		}
	})
}));

import { getPublicUpcomingEvents } from './publicEvents';

beforeEach(() => {
	state.events = { data: [], error: null };
	state.bookings = { data: [], error: null };
	state.adminCalled = false;
	state.selectedEventsCols = '';
	state.selectedBookingsCols = '';
});

describe('getPublicUpcomingEvents', () => {
	it('computes real booked_count using server admin client without exposing internal columns', async () => {
		state.events = {
			data: [
				{ id: 'e-future', title: 'Meci', date: '2027-05-01T09:00:00Z', max_participants: 10 },
				{ id: 'e-past', title: 'Trecut', date: '2025-01-01T09:00:00Z', max_participants: 10 }
			],
			error: null
		};
		state.bookings = {
			data: [{ event_id: 'e-future' }, { event_id: 'e-future' }, { event_id: 'e-future' }],
			error: null
		};

		const result = await getPublicUpcomingEvents(new Date('2026-12-18T12:00:00Z'));

		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ id: 'e-future', booked_count: 3 });
		expect(state.adminCalled).toBe(true);
		expect(state.selectedBookingsCols).toBe('event_id');
		expect(state.selectedEventsCols).not.toContain('user_id');
		expect(state.selectedEventsCols).not.toContain('event_code');
		expect(state.selectedEventsCols).not.toContain('origin_booking_id');
	});

	it('skips admin bookings query when there are no upcoming events', async () => {
		state.events = {
			data: [{ id: 'e-past', title: 'Trecut', date: '2025-01-01T09:00:00Z' }],
			error: null
		};

		const result = await getPublicUpcomingEvents(new Date('2026-12-18T12:00:00Z'));

		expect(result).toEqual([]);
		expect(state.adminCalled).toBe(false);
	});
});
