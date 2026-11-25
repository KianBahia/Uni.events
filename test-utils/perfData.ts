// Seeded, deterministic event data for the R14 performance harness (no Math.random).
// Mix: events over Jan-Dec 2026, about 30% in the reference "current" month (June 2026, fixed so the
// data doesn't depend on today's date), 5% with an unparseable or null start date, titles and
// categories from small word lists (some contain "mu"), 40 clubs.
import type { Event } from '../src/model/event/Event';

export const PERF_SEED = 20261125;
export const CURRENT_MONTH = { year: 2026, month: 5 }; // June 2026 (0-based month)

/** A small linear congruential generator (Numerical Recipes constants), deterministic per seed. */
export function lcg(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)],
  };
}

const WORDS = ['Music', 'museum', 'Robotics', 'Hackathon', 'Jazz', 'Talk', 'Pizza', 'Climbing', 'Film', 'Startup', 'Chess', 'Yoga', 'Mural', 'Quiz', 'Choir'];
const CATEGORIES = ['MUSIC', 'CULTURE', 'SPORTS', 'TECH', 'SOCIAL', 'ACADEMIC', 'CAREER', 'OTHER'];
const pad = (n: number) => String(n).padStart(2, '0');

export function makeEvents(n: number, seed = PERF_SEED): Event[] {
  const r = lcg(seed);
  return Array.from({ length: n }, (_, i) => {
    const roll = r.next();
    let start_date: string;
    if (roll < 0.05) {
      start_date = (r.next() < 0.5 ? 'not-a-date' : null) as unknown as string; // 5%: unusable date
    } else {
      const month = roll < 0.35 ? CURRENT_MONTH.month : r.pick([0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]); // ~30% in June
      const day = r.int(1, 28);
      start_date = `2026-${pad(month + 1)}-${pad(day)}T${pad(r.int(8, 22))}:${pad(r.pick([0, 15, 30, 45]))}:00.000Z`;
    }
    return {
      id: `perf-${i}`,
      university_id: 'uni-1',
      association_id: `club-${r.int(1, 40)}`,
      title: `${r.pick(WORDS)} ${r.pick(WORDS)} ${i}`,
      description: '',
      image_url: null,
      category: r.pick(CATEGORIES),
      tags: [],
      start_date,
      end_date: null,
      location_name: null,
      location_lat: null,
      location_lng: null,
      price_type: 'free',
      price_amount: null,
      price_currency: null,
      created_at: '2026-01-01T00:00:00.000Z',
    };
  });
}

/** 50 enrolled event ids (from the given events) and 10 subscribed clubs out of 40. */
export function pickIds(events: Event[], seed = PERF_SEED) {
  const r = lcg(seed + 1);
  const enrolled = new Set<string>();
  while (enrolled.size < Math.min(50, events.length)) enrolled.add(events[r.int(0, events.length - 1)].id);
  const clubs = new Set<string>();
  while (clubs.size < 10) clubs.add(`club-${r.int(1, 40)}`);
  return { enrolledEventIds: [...enrolled], subscribedAssociationIds: [...clubs] };
}
