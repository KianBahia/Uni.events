// Mirrors EventRepositoryLocalTest.kt
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { Event } from '../../src/model/event/Event';

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 'test-event-1',
  university_id: 'uni-epfl',
  association_id: 'asso-cs',
  title: 'Test Event',
  description: 'A test event description',
  image_url: null,
  category: 'TECH',
  tags: ['test'],
  start_date: '2026-07-01T10:00:00Z',
  end_date: null,
  location_name: 'Test Hall',
  location_lat: 46.52,
  location_lng: 6.56,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: new Date().toISOString(),
  ...overrides,
});

describe('eventRepositoryLocal', () => {

  afterEach(async () => {
    // Remove test events after each test
    await eventRepositoryLocal.deleteEvent('test-event-1').catch(() => {});
    await eventRepositoryLocal.deleteEvent('test-event-2').catch(() => {});
  });

  // ── getAllEvents ─────────────────────────────────────────────────

  describe('getAllEvents', () => {
    it('returns pre-seeded events', async () => {
      const events = await eventRepositoryLocal.getAllEvents();
      expect(events.length).toBeGreaterThan(0);
    });

    it('all events have required fields', async () => {
      const events = await eventRepositoryLocal.getAllEvents();
      events.forEach((e) => {
        expect(e.id).toBeDefined();
        expect(e.title).toBeDefined();
        expect(e.start_date).toBeDefined();
        expect(e.price_type).toMatch(/^(free|paid|donation)$/);
      });
    });
  });

  // ── getEvent ────────────────────────────────────────────────────

  describe('getEvent', () => {
    it('returns a seeded event by id', async () => {
      const event = await eventRepositoryLocal.getEvent('1');
      expect(event).not.toBeNull();
      expect(event!.title).toBe('Satellite Symposium');
    });

    it('returns null for a non-existent event id', async () => {
      const event = await eventRepositoryLocal.getEvent('nonexistent-id');
      expect(event).toBeNull();
    });
  });

  // ── createEvent ──────────────────────────────────────────────────

  describe('createEvent', () => {
    it('creates an event and retrieves it', async () => {
      const event = makeEvent();
      const result = await eventRepositoryLocal.createEvent(event);
      expect(result.success).toBe(true);

      const fetched = await eventRepositoryLocal.getEvent('test-event-1');
      expect(fetched).not.toBeNull();
      expect(fetched!.title).toBe('Test Event');
    });

    it('created event appears in getAllEvents', async () => {
      await eventRepositoryLocal.createEvent(makeEvent());
      const all = await eventRepositoryLocal.getAllEvents();
      expect(all.some((e) => e.id === 'test-event-1')).toBe(true);
    });

    it('creating an event with a duplicate id does not add a second entry', async () => {
      await eventRepositoryLocal.createEvent(makeEvent());
      const before = await eventRepositoryLocal.getAllEvents();
      await eventRepositoryLocal.createEvent(makeEvent({ title: 'Duplicate' }));
      const after = await eventRepositoryLocal.getAllEvents();
      expect(after.filter((e) => e.id === 'test-event-1')).toHaveLength(1);
      expect(after.length).toBe(before.length);
    });
  });

  // ── updateEvent ──────────────────────────────────────────────────

  describe('updateEvent', () => {
    it('updates an existing event title', async () => {
      const event = makeEvent();
      await eventRepositoryLocal.createEvent(event);
      await eventRepositoryLocal.updateEvent('test-event-1', { ...event, title: 'Updated Title' });

      const updated = await eventRepositoryLocal.getEvent('test-event-1');
      expect(updated!.title).toBe('Updated Title');
    });

    it('updates price fields correctly', async () => {
      const event = makeEvent();
      await eventRepositoryLocal.createEvent(event);
      await eventRepositoryLocal.updateEvent('test-event-1', {
        ...event,
        price_type: 'paid',
        price_amount: 30,
        price_currency: 'CHF',
      });

      const updated = await eventRepositoryLocal.getEvent('test-event-1');
      expect(updated!.price_type).toBe('paid');
      expect(updated!.price_amount).toBe(30);
    });
  });

  // ── deleteEvent ──────────────────────────────────────────────────

  describe('deleteEvent', () => {
    it('deletes an event', async () => {
      await eventRepositoryLocal.createEvent(makeEvent());
      await eventRepositoryLocal.deleteEvent('test-event-1');
      const fetched = await eventRepositoryLocal.getEvent('test-event-1');
      expect(fetched).toBeNull();
    });

    it('deleted event does not appear in getAllEvents', async () => {
      await eventRepositoryLocal.createEvent(makeEvent());
      await eventRepositoryLocal.deleteEvent('test-event-1');
      const all = await eventRepositoryLocal.getAllEvents();
      expect(all.some((e) => e.id === 'test-event-1')).toBe(false);
    });

    it('deleting a non-existent event returns a result object', async () => {
      const result = await eventRepositoryLocal.deleteEvent('ghost-event');
      // Local repo returns { success: false } for missing ID — verify it does not throw
      expect(result).toHaveProperty('success');
    });
  });

  // ── getNewUid ────────────────────────────────────────────────────

  describe('getNewUid', () => {
    it('generates a non-empty string', () => {
      const uid = eventRepositoryLocal.getNewUid();
      expect(typeof uid).toBe('string');
      expect(uid.length).toBeGreaterThan(0);
    });

    it('generates unique IDs each time', () => {
      const ids = new Set(Array.from({ length: 20 }, () => eventRepositoryLocal.getNewUid()));
      expect(ids.size).toBe(20);
    });
  });

  // ── listenAll ────────────────────────────────────────────────────

  describe('listenAll', () => {
    it('calls onChange immediately with the current list', () => {
      const onChange = jest.fn();
      const unsubscribe = eventRepositoryLocal.listenAll(onChange);
      expect(onChange).toHaveBeenCalledTimes(1);
      const receivedEvents = onChange.mock.calls[0][0];
      expect(Array.isArray(receivedEvents)).toBe(true);
      unsubscribe();
    });

    it('calls onChange after a new event is created', async () => {
      const onChange = jest.fn();
      const unsubscribe = eventRepositoryLocal.listenAll(onChange);
      onChange.mockClear();

      await eventRepositoryLocal.createEvent(makeEvent());
      expect(onChange).toHaveBeenCalled();
      const allEvents = onChange.mock.calls[onChange.mock.calls.length - 1][0] as Event[];
      expect(allEvents.some((e) => e.id === 'test-event-1')).toBe(true);
      unsubscribe();
    });

    it('unsubscribe stops further notifications', async () => {
      const onChange = jest.fn();
      const unsubscribe = eventRepositoryLocal.listenAll(onChange);
      unsubscribe();
      onChange.mockClear();

      await eventRepositoryLocal.createEvent(makeEvent());
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
