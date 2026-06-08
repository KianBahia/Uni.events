// Mirrors HomeScreenTest.kt enrollment/subscription scenarios
// Tests the full enrollment flow using local repositories
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';

const TEST_EVENT_ID = 'flow-test-event-1';

describe('Enrollment flow', () => {

  beforeEach(() => {
    userRepositoryLocal.simulateLogin('user101');
  });

  afterEach(async () => {
    await userRepositoryLocal.unsubscribeFromEvent(TEST_EVENT_ID).catch(() => {});
    await eventRepositoryLocal.deleteEvent(TEST_EVENT_ID).catch(() => {});
  });

  // ── Basic enrollment ──────────────────────────────────────────────

  it('user can enroll in an existing event', async () => {
    // Create a test event
    await eventRepositoryLocal.createEvent({
      id: TEST_EVENT_ID,
      university_id: 'uni-epfl',
      association_id: 'asso-sat',
      title: 'Flow Test Event',
      description: 'Test',
      image_url: null,
      category: 'TECH',
      tags: [],
      start_date: '2026-08-01T10:00:00Z',
      end_date: null,
      location_name: 'Test Hall',
      location_lat: null,
      location_lng: null,
      price_type: 'free',
      price_amount: null,
      price_currency: null,
      created_at: new Date().toISOString(),
    });

    await userRepositoryLocal.subscribeToEvent(TEST_EVENT_ID);
    const enrolledIds = await userRepositoryLocal.getEnrolledEventIds('user101');
    expect(enrolledIds).toContain(TEST_EVENT_ID);
  });

  it('enrolled event appears in the user enrolled list', async () => {
    await eventRepositoryLocal.createEvent({
      id: TEST_EVENT_ID,
      university_id: 'uni-epfl',
      association_id: 'asso-sat',
      title: 'Flow Test Event',
      description: 'Test',
      image_url: null,
      category: 'TECH',
      tags: [],
      start_date: '2026-08-01T10:00:00Z',
      end_date: null,
      location_name: null,
      location_lat: null,
      location_lng: null,
      price_type: 'free',
      price_amount: null,
      price_currency: null,
      created_at: new Date().toISOString(),
    });

    await userRepositoryLocal.subscribeToEvent(TEST_EVENT_ID);
    const enrolledIds = await userRepositoryLocal.getEnrolledEventIds('user101');
    expect(enrolledIds).toContain(TEST_EVENT_ID);
  });

  it('user can unenroll from an event', async () => {
    await userRepositoryLocal.subscribeToEvent('1'); // seeded event
    await userRepositoryLocal.unsubscribeFromEvent('1');
    const enrolledIds = await userRepositoryLocal.getEnrolledEventIds('user101');
    expect(enrolledIds).not.toContain('1');
  });

  it('getUsersEnrolledInEvent returns the enrolled user', async () => {
    userRepositoryLocal.simulateLogin('user303');
    await userRepositoryLocal.subscribeToEvent('1');
    const enrolled = await userRepositoryLocal.getUsersEnrolledInEvent('1');
    const ids = enrolled.map((u) => u.id);
    expect(ids).toContain('user303');
    await userRepositoryLocal.unsubscribeFromEvent('1');
  });

  it('enrolling the same event twice does not duplicate', async () => {
    await userRepositoryLocal.subscribeToEvent('2');
    await userRepositoryLocal.subscribeToEvent('2');
    const ids = await userRepositoryLocal.getEnrolledEventIds('user101');
    expect(ids.filter((id) => id === '2')).toHaveLength(1);
    await userRepositoryLocal.unsubscribeFromEvent('2');
  });

  // ── Enrollment reflects in event attendees ────────────────────────

  it('enrolled user appears in the attendees list', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.subscribeToEvent('1');
    const attendees = await userRepositoryLocal.getUsersEnrolledInEvent('1');
    expect(attendees.some((u) => u.id === 'user202')).toBe(true);
    await userRepositoryLocal.unsubscribeFromEvent('1');
  });

  it('unenrolled user does not appear in the attendees list', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.subscribeToEvent('1');
    await userRepositoryLocal.unsubscribeFromEvent('1');
    const attendees = await userRepositoryLocal.getUsersEnrolledInEvent('1');
    expect(attendees.some((u) => u.id === 'user202')).toBe(false);
  });
});
