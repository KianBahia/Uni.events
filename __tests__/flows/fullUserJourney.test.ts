/**
 * Full end-to-end user journey test.
 *
 * Simulates the complete lifecycle a real user goes through:
 *
 *  1.  Account creation (register a new user)
 *  2.  Login (simulateLogin)
 *  3.  Browse the event feed and association list
 *  4.  Create an association (admin flow)
 *  5.  Create an event linked to that association
 *  6.  Subscribe to the association
 *  7.  Enroll in the event
 *  8.  Verify the user appears in the event attendee list
 *  9.  Follow another user
 *  10. Check the friend-sorted user list
 *  11. Update the user profile
 *  12. Admin edits the association and event
 *  13. Unenroll from the event
 *  14. Unsubscribe from the association
 *  15. Unfollow the friend
 *  16. Delete the account
 *  17. Verify everything has been cleaned up
 */

import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { associationRepositoryLocal } from '../../src/model/association/associationRepositoryLocal';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { UserPermissions } from '../../src/model/user/UserPermissions';
import { sortUsers } from '../../src/model/user/User';
import { formatEventPrice } from '../../src/model/event/Event';
import type { User } from '../../src/model/user/User';
import type { Association } from '../../src/model/association/Association';
import type { Event } from '../../src/model/event/Event';

// ─── Test data ────────────────────────────────────────────────────────────────

const NEW_USER: User = {
  id: 'e2e-user-001',
  university_id: 'uni-epfl',
  email: 'e2etest@epfl.ch',
  display_name: 'E2E Test User',
  photo_url: null,
  role: 'app_admin', // admin so they can create associations/events
  created_at: new Date().toISOString(),
};

const NEW_ASSOCIATION: Association = {
  id: 'e2e-assoc-001',
  university_id: 'uni-epfl',
  name: 'E2E Test Association',
  description: 'An association created during end-to-end testing.',
  about: 'This association was created to verify the full admin create-flow.',
  category: 'TECH',
  logo_url: 'https://example.com/logo.png',
  banner_url: 'https://example.com/banner.png',
  instagram_url: 'https://instagram.com/e2etestassoc',
  telegram_url: null,
  website_url: 'https://e2etestassoc.epfl.ch',
  facebook_url: null,
  whatsapp_url: null,
  linkedin_url: null,
  discord_url: 'https://discord.gg/e2etest',
  tiktok_url: null,
  youtube_url: null,
  email_contact: 'contact@e2etestassoc.epfl.ch',
  created_at: new Date().toISOString(),
};

const NEW_EVENT: Event = {
  id: 'e2e-event-001',
  university_id: 'uni-epfl',
  association_id: 'e2e-assoc-001',
  title: 'E2E Test Event',
  description: 'An event created during end-to-end testing.',
  image_url: 'https://example.com/event-banner.jpg',
  category: 'TECH',
  tags: ['e2e', 'test', 'tech'],
  start_date: '2026-09-15T14:00:00Z',
  end_date: '2026-09-15T18:00:00Z',
  location_name: 'BC Building, EPFL, Lausanne',
  location_lat: 46.5191,
  location_lng: 6.5668,
  price_type: 'paid',
  price_amount: 15,
  price_currency: 'CHF',
  created_at: new Date().toISOString(),
};

// ─── Cleanup helper ────────────────────────────────────────────────────────────

async function fullCleanup() {
  await eventRepositoryLocal.deleteEvent(NEW_EVENT.id).catch(() => {});
  await associationRepositoryLocal.deleteAssociation(NEW_ASSOCIATION.id).catch(() => {});
  await userRepositoryLocal.deleteUser(NEW_USER.id).catch(() => {});
}

// ─── Journey ──────────────────────────────────────────────────────────────────

describe('Full user journey — end to end', () => {

  beforeEach(async () => {
    await fullCleanup();
  });

  afterEach(async () => {
    await fullCleanup();
    // Reset login to a known state
    userRepositoryLocal.simulateLogin('user101');
  });

  // ── Step 1: Account creation ──────────────────────────────────────

  it('Step 1 — user can create a new account', async () => {
    const result = await userRepositoryLocal.createUser(NEW_USER);
    expect(result.success).toBe(true);

    const fetched = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(fetched).not.toBeNull();
    expect(fetched!.email).toBe('e2etest@epfl.ch');
    expect(fetched!.display_name).toBe('E2E Test User');
    expect(fetched!.role).toBe('app_admin');
  });

  it('Step 1b — cannot create a duplicate account', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    const duplicate = await userRepositoryLocal.createUser(NEW_USER);
    expect(duplicate.success).toBe(false);
  });

  // ── Step 2: Login ────────────────────────────────────────────────

  it('Step 2 — user can log in after account creation', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const current = await userRepositoryLocal.getCurrentUser();
    expect(current).not.toBeNull();
    expect(current!.id).toBe(NEW_USER.id);
    expect(current!.email).toBe('e2etest@epfl.ch');
  });

  // ── Step 3: Browse feed ───────────────────────────────────────────

  it('Step 3 — logged-in user can browse the event and association feeds', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const events = await eventRepositoryLocal.getAllEvents();
    expect(events.length).toBeGreaterThan(0);
    events.forEach((e) => {
      expect(e.id).toBeDefined();
      expect(e.title).toBeDefined();
      expect(e.start_date).toBeDefined();
    });

    const associations = await associationRepositoryLocal.getAllAssociations();
    expect(associations.length).toBeGreaterThan(0);
    associations.forEach((a) => {
      expect(a.id).toBeDefined();
      expect(a.name).toBeDefined();
    });
  });

  // ── Step 4: Create an association (admin) ─────────────────────────

  it('Step 4 — app_admin can create a new association', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const current = await userRepositoryLocal.getCurrentUser();
    expect(UserPermissions.canAddAssociation(current!.role)).toBe(true);

    const result = await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    expect(result.success).toBe(true);

    const fetched = await associationRepositoryLocal.getAssociation(NEW_ASSOCIATION.id);
    expect(fetched).not.toBeNull();
    expect(fetched!.name).toBe('E2E Test Association');
    expect(fetched!.category).toBe('TECH');
    expect(fetched!.email_contact).toBe('contact@e2etestassoc.epfl.ch');
    expect(fetched!.discord_url).toBe('https://discord.gg/e2etest');
  });

  it('Step 4b — new association appears in the global feed', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);

    const allAssociations = await associationRepositoryLocal.getAllAssociations();
    expect(allAssociations.some((a) => a.id === NEW_ASSOCIATION.id)).toBe(true);
  });

  // ── Step 5: Create an event for that association ───────────────────

  it('Step 5 — admin can create an event linked to their association', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);

    const result = await eventRepositoryLocal.createEvent(NEW_EVENT);
    expect(result.success).toBe(true);

    const fetched = await eventRepositoryLocal.getEvent(NEW_EVENT.id);
    expect(fetched).not.toBeNull();
    expect(fetched!.title).toBe('E2E Test Event');
    expect(fetched!.association_id).toBe(NEW_ASSOCIATION.id);
    expect(fetched!.price_type).toBe('paid');
    expect(fetched!.price_amount).toBe(15);
    expect(fetched!.tags).toContain('e2e');
  });

  it('Step 5b — event price is formatted correctly', async () => {
    const price = formatEventPrice(NEW_EVENT);
    expect(price).toBe('CHF 15.00');
  });

  it('Step 5c — new event appears in the global event feed', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);

    const allEvents = await eventRepositoryLocal.getAllEvents();
    expect(allEvents.some((e) => e.id === NEW_EVENT.id)).toBe(true);
  });

  it('Step 5d — getEventsForAssociation returns the new event', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);

    const result = await associationRepositoryLocal.getEventsForAssociation(NEW_ASSOCIATION.id);
    expect(result.success).toBe(true);
    if (!result.success) throw result.error;
    expect(result.data.some((e) => e.id === NEW_EVENT.id)).toBe(true);
  });

  // ── Step 6: Subscribe to the association ──────────────────────────

  it('Step 6 — user can subscribe to the association', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);

    const result = await userRepositoryLocal.subscribeToAssociation(NEW_ASSOCIATION.id);
    expect(result.success).toBe(true);

    const subscribed = await userRepositoryLocal.getSubscribedAssociationIds(NEW_USER.id);
    expect(subscribed).toContain(NEW_ASSOCIATION.id);
  });

  // ── Step 7: Enroll in the event ───────────────────────────────────

  it('Step 7 — user can enroll in the event', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);

    const result = await userRepositoryLocal.subscribeToEvent(NEW_EVENT.id);
    expect(result.success).toBe(true);

    const enrolled = await userRepositoryLocal.getEnrolledEventIds(NEW_USER.id);
    expect(enrolled).toContain(NEW_EVENT.id);
  });

  // ── Step 8: Attendee list ─────────────────────────────────────────

  it('Step 8 — enrolled user appears in the event attendee list', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);
    await userRepositoryLocal.subscribeToEvent(NEW_EVENT.id);

    const attendees = await userRepositoryLocal.getUsersEnrolledInEvent(NEW_EVENT.id);
    const attendeeIds = attendees.map((u) => u.id);
    expect(attendeeIds).toContain(NEW_USER.id);
  });

  it('Step 8b — attendee list contains user details', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);
    await userRepositoryLocal.subscribeToEvent(NEW_EVENT.id);

    const attendees = await userRepositoryLocal.getUsersEnrolledInEvent(NEW_EVENT.id);
    const thisUser = attendees.find((u) => u.id === NEW_USER.id);
    expect(thisUser!.display_name).toBe('E2E Test User');
    expect(thisUser!.email).toBe('e2etest@epfl.ch');
  });

  // ── Step 9: Send a friend request ─────────────────────────────────

  it('Step 9 — user can send a friend request to another user', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    // Request Alex (user101)
    const result = await userRepositoryLocal.sendFriendRequest('user101');
    expect(result.success).toBe(true);

    const status = await userRepositoryLocal.getFriendshipStatus('user101');
    expect(status).toBe('pending_sent');

    // cleanup
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.declineFriendRequest(NEW_USER.id);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
  });

  it('Step 9b — user cannot send a friend request to themselves', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const result = await userRepositoryLocal.sendFriendRequest(NEW_USER.id);
    expect(result.success).toBe(false);
  });

  // ── Step 10: Friend-sorted user list ──────────────────────────────

  it('Step 10 — friended user appears first in sorted list', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    await userRepositoryLocal.sendFriendRequest('user101'); // Alex
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.acceptFriendRequest(NEW_USER.id);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const friendIds = (await userRepositoryLocal.getFriends(NEW_USER.id)).map((u) => u.id);
    const allUsers = await userRepositoryLocal.getAllUsers();
    const othersOnly = allUsers.filter((u) => u.id !== NEW_USER.id);
    const sorted = sortUsers(friendIds, othersOnly);

    expect(sorted[0].id).toBe('user101'); // Alex is a friend → appears first
    await userRepositoryLocal.removeFriend('user101');
  });

  it('Step 10b — search by name filters the sorted user list', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const allUsers = await userRepositoryLocal.getAllUsers();
    const others = allUsers.filter((u) => u.id !== NEW_USER.id);
    const sorted = sortUsers([], others);

    const queried = sorted.filter((u) =>
      u.display_name.toLowerCase().includes('alex')
    );
    expect(queried.length).toBeGreaterThan(0);
    expect(queried.every((u) => u.display_name.toLowerCase().includes('alex'))).toBe(true);
  });

  // ── Step 11: Profile update ───────────────────────────────────────

  it('Step 11 — user can update their display name', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    await userRepositoryLocal.updateUser(NEW_USER.id, {
      ...NEW_USER,
      display_name: 'Updated E2E Name',
    });

    const updated = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(updated!.display_name).toBe('Updated E2E Name');
  });

  it('Step 11b — user can update their profile photo URL', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    await userRepositoryLocal.updateUser(NEW_USER.id, {
      ...NEW_USER,
      photo_url: 'https://example.com/photo.jpg',
    });

    const updated = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(updated!.photo_url).toBe('https://example.com/photo.jpg');
  });

  // ── Step 12: Admin edits association and event ─────────────────────

  it('Step 12 — admin can edit the association details', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);

    await associationRepositoryLocal.updateAssociation(NEW_ASSOCIATION.id, {
      ...NEW_ASSOCIATION,
      name: 'Updated E2E Association',
      description: 'Updated description',
      instagram_url: 'https://instagram.com/updated',
    });

    const updated = await associationRepositoryLocal.getAssociation(NEW_ASSOCIATION.id);
    expect(updated!.name).toBe('Updated E2E Association');
    expect(updated!.description).toBe('Updated description');
    expect(updated!.instagram_url).toBe('https://instagram.com/updated');
  });

  it('Step 12b — admin can edit event details and price', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);

    await eventRepositoryLocal.updateEvent(NEW_EVENT.id, {
      ...NEW_EVENT,
      title: 'Updated E2E Event',
      price_type: 'free',
      price_amount: null,
      price_currency: null,
    });

    const updated = await eventRepositoryLocal.getEvent(NEW_EVENT.id);
    expect(updated!.title).toBe('Updated E2E Event');
    expect(updated!.price_type).toBe('free');
    expect(formatEventPrice(updated!)).toBe('Free');
  });

  it('Step 12c — canEditAssociation returns true for app_admin', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    expect(
      UserPermissions.canEditAssociation(NEW_USER.role, NEW_ASSOCIATION.id, [])
    ).toBe(true);
  });

  // ── Step 13: Unenroll from event ──────────────────────────────────

  it('Step 13 — user can unenroll from the event', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);
    await userRepositoryLocal.subscribeToEvent(NEW_EVENT.id);

    const result = await userRepositoryLocal.unsubscribeFromEvent(NEW_EVENT.id);
    expect(result.success).toBe(true);

    const enrolled = await userRepositoryLocal.getEnrolledEventIds(NEW_USER.id);
    expect(enrolled).not.toContain(NEW_EVENT.id);
  });

  it('Step 13b — unenrolled user no longer appears in attendee list', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await eventRepositoryLocal.createEvent(NEW_EVENT);
    await userRepositoryLocal.subscribeToEvent(NEW_EVENT.id);
    await userRepositoryLocal.unsubscribeFromEvent(NEW_EVENT.id);

    const attendees = await userRepositoryLocal.getUsersEnrolledInEvent(NEW_EVENT.id);
    expect(attendees.some((u) => u.id === NEW_USER.id)).toBe(false);
  });

  // ── Step 14: Unsubscribe from association ─────────────────────────

  it('Step 14 — user can unsubscribe from the association', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    await userRepositoryLocal.subscribeToAssociation(NEW_ASSOCIATION.id);

    const result = await userRepositoryLocal.unsubscribeFromAssociation(NEW_ASSOCIATION.id);
    expect(result.success).toBe(true);

    const subscribed = await userRepositoryLocal.getSubscribedAssociationIds(NEW_USER.id);
    expect(subscribed).not.toContain(NEW_ASSOCIATION.id);
  });

  // ── Step 15: Remove a friend ──────────────────────────────────────

  it('Step 15 — user can remove a friend', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.acceptFriendRequest(NEW_USER.id);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    await userRepositoryLocal.removeFriend('user101');
    const friendIds = (await userRepositoryLocal.getFriends(NEW_USER.id)).map((u) => u.id);
    expect(friendIds).not.toContain('user101');
  });

  it('Step 15b — removed friend moves back in the sorted list', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    await userRepositoryLocal.sendFriendRequest('user303'); // Charlie
    userRepositoryLocal.simulateLogin('user303');
    await userRepositoryLocal.acceptFriendRequest(NEW_USER.id);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    await userRepositoryLocal.removeFriend('user303');

    const friendIds = (await userRepositoryLocal.getFriends(NEW_USER.id)).map((u) => u.id);
    expect(friendIds).not.toContain('user303');

    const allUsers = await userRepositoryLocal.getAllUsers();
    const others = allUsers.filter((u) => u.id !== NEW_USER.id);
    const sorted = sortUsers(friendIds, others);

    // No one is a friend: list is purely alphabetical; Charlie is not at top
    expect(sorted[0].display_name.localeCompare('Charlie')).toBeLessThanOrEqual(0);
  });

  // ── Step 16 + 17: Delete account and verify cleanup ───────────────

  it('Step 16-17 — deleting account removes the user entirely', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    userRepositoryLocal.simulateLogin(NEW_USER.id);

    const beforeDelete = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(beforeDelete).not.toBeNull();

    await userRepositoryLocal.deleteUser(NEW_USER.id);
    userRepositoryLocal.simulateLogin(null as any);

    const afterDelete = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(afterDelete).toBeNull();
  });

  it('Step 17b — deleted user no longer appears in getAllUsers', async () => {
    await userRepositoryLocal.createUser(NEW_USER);
    await userRepositoryLocal.deleteUser(NEW_USER.id);

    const allUsers = await userRepositoryLocal.getAllUsers();
    expect(allUsers.some((u) => u.id === NEW_USER.id)).toBe(false);
  });

  // ── Complete scenario: full lifecycle in a single test ────────────

  it('COMPLETE JOURNEY — creates account, joins community, enrolls in event, then cleans up', async () => {
    // 1. Create account
    const createResult = await userRepositoryLocal.createUser(NEW_USER);
    expect(createResult.success).toBe(true);

    // 2. Login
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    const current = await userRepositoryLocal.getCurrentUser();
    expect(current!.id).toBe(NEW_USER.id);

    // 3. Browse
    const allEvents = await eventRepositoryLocal.getAllEvents();
    expect(allEvents.length).toBeGreaterThan(0);

    // 4. Create association
    expect(UserPermissions.canAddAssociation(current!.role)).toBe(true);
    const assocResult = await associationRepositoryLocal.createAssociation(NEW_ASSOCIATION);
    expect(assocResult.success).toBe(true);

    // 5. Create event
    const eventResult = await eventRepositoryLocal.createEvent(NEW_EVENT);
    expect(eventResult.success).toBe(true);
    expect(formatEventPrice(NEW_EVENT)).toBe('CHF 15.00');

    // 6. Subscribe to association
    const subResult = await userRepositoryLocal.subscribeToAssociation(NEW_ASSOCIATION.id);
    expect(subResult.success).toBe(true);
    const subscribed = await userRepositoryLocal.getSubscribedAssociationIds(NEW_USER.id);
    expect(subscribed).toContain(NEW_ASSOCIATION.id);

    // 7. Enroll in event
    const enrollResult = await userRepositoryLocal.subscribeToEvent(NEW_EVENT.id);
    expect(enrollResult.success).toBe(true);
    const enrolled = await userRepositoryLocal.getEnrolledEventIds(NEW_USER.id);
    expect(enrolled).toContain(NEW_EVENT.id);

    // 8. Appears in attendees
    const attendees = await userRepositoryLocal.getUsersEnrolledInEvent(NEW_EVENT.id);
    expect(attendees.some((u) => u.id === NEW_USER.id)).toBe(true);

    // 9. Friend Alex
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.acceptFriendRequest(NEW_USER.id);
    userRepositoryLocal.simulateLogin(NEW_USER.id);
    const friendIds = (await userRepositoryLocal.getFriends(NEW_USER.id)).map((u) => u.id);
    expect(friendIds).toContain('user101');

    // 10. Sorted list: Alex is first
    const allUsers = await userRepositoryLocal.getAllUsers();
    const others = allUsers.filter((u) => u.id !== NEW_USER.id);
    const sorted = sortUsers(friendIds, others);
    expect(sorted[0].id).toBe('user101');

    // 11. Update profile
    await userRepositoryLocal.updateUser(NEW_USER.id, { ...NEW_USER, display_name: 'Updated Name' });
    const updated = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(updated!.display_name).toBe('Updated Name');

    // 12. Admin edits association
    const canEdit = UserPermissions.canEditAssociation(current!.role, NEW_ASSOCIATION.id, []);
    expect(canEdit).toBe(true);
    await associationRepositoryLocal.updateAssociation(NEW_ASSOCIATION.id, {
      ...NEW_ASSOCIATION, name: 'Community Association',
    });
    const updatedAssoc = await associationRepositoryLocal.getAssociation(NEW_ASSOCIATION.id);
    expect(updatedAssoc!.name).toBe('Community Association');

    // 13. Unenroll from event
    await userRepositoryLocal.unsubscribeFromEvent(NEW_EVENT.id);
    const enrolledAfter = await userRepositoryLocal.getEnrolledEventIds(NEW_USER.id);
    expect(enrolledAfter).not.toContain(NEW_EVENT.id);

    // 14. Unsubscribe from association
    await userRepositoryLocal.unsubscribeFromAssociation(NEW_ASSOCIATION.id);
    const subscribedAfter = await userRepositoryLocal.getSubscribedAssociationIds(NEW_USER.id);
    expect(subscribedAfter).not.toContain(NEW_ASSOCIATION.id);

    // 15. Remove Alex as a friend
    await userRepositoryLocal.removeFriend('user101');
    const friendIdsAfter = (await userRepositoryLocal.getFriends(NEW_USER.id)).map((u) => u.id);
    expect(friendIdsAfter).not.toContain('user101');

    // 16 & 17. Delete account and verify gone
    await userRepositoryLocal.deleteUser(NEW_USER.id);
    const deletedUser = await userRepositoryLocal.getUser(NEW_USER.id);
    expect(deletedUser).toBeNull();
  });
});
