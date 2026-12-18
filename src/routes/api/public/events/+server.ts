import { json } from '@sveltejs/kit';
import { getPublicUpcomingEvents } from '$lib/server/publicEvents';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const events = await getPublicUpcomingEvents();
	return json(events);
};
