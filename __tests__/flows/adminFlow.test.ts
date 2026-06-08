// Mirrors SettingsScreenTest.kt admin role scenarios and admin console flows
// Tests admin permission checks using local repositories
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { associationRepositoryLocal } from '../../src/model/association/associationRepositoryLocal';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { UserPermissions } from '../../src/model/user/UserPermissions';
import { Association } from '../../src/model/association/Association';
import { Event } from '../../src/model/event/Event';

const TEST_ASSOC_ID = 'admin-flow-assoc-1';
const TEST_EVENT_ID = 'admin-flow-event-1';

const makeAssociation = (): Association => ({
  id: TEST_ASSOC_ID,
  university_id: 'uni-epfl',
  name: 'Admin Test Assoc',
  description: 'Created by admin',
  about: '',
  category: 'TECH',
  logo_url: null,
  banner_url: null,
  instagram_url: null,
  telegram_url: null,
  website_url: null,
  facebook_url: null,
  whatsapp_url: null,
  linkedin_url: null,
  discord_url: null,
  tiktok_url: null,
  youtube_url: null,
  email_contact: null,
  created_at: new Date().toISOString(),
});

const makeEvent = (): Event => ({
  id: TEST_EVENT_ID,
  university_id: 'uni-epfl',
  association_id: TEST_ASSOC_ID,
  title: 'Admin Test Event',
  description: 'Created by admin',
  image_url: null,
  category: 'TECH',
  tags: [],
  start_date: '2026-09-01T10:00:00Z',
  end_date: null,
  location_name: null,
  location_lat: null,
  location_lng: null,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: new Date().toISOString(),
});

describe('Admin flow', () => {

  afterEach(async () => {
    await associationRepositoryLocal.deleteAssociation(TEST_ASSOC_ID).catch(() => {});
    await eventRepositoryLocal.deleteEvent(TEST_EVENT_ID).catch(() => {});
  });

  // ── Permission checks ─────────────────────────────────────────────

  it('app_admin can add an association', () => {
    expect(UserPermissions.canAddAssociation('app_admin')).toBe(true);
  });

  it('student cannot add an association', () => {
    expect(UserPermissions.canAddAssociation('student')).toBe(false);
  });

  it('association_admin cannot add a new association', () => {
    expect(UserPermissions.canAddAssociation('association_admin')).toBe(false);
  });

  it('app_admin can edit any association', () => {
    expect(UserPermissions.canEditAssociation('app_admin', 'asso-sat', [])).toBe(true);
  });

  it('association_admin can only edit their managed associations', () => {
    const managedIds = ['asso-sat'];
    expect(UserPermissions.canEditAssociation('association_admin', 'asso-sat', managedIds)).toBe(true);
    expect(UserPermissions.canEditAssociation('association_admin', 'asso-belec', managedIds)).toBe(false);
  });

  it('student cannot edit any association', () => {
    expect(UserPermissions.canEditAssociation('student', 'asso-sat', ['asso-sat'])).toBe(false);
  });

  // ── Admin CRUD operations ─────────────────────────────────────────

  it('admin can create an association', async () => {
    userRepositoryLocal.simulateLogin('assocAdmin1');
    const result = await associationRepositoryLocal.createAssociation(makeAssociation());
    expect(result.success).toBe(true);

    const fetched = await associationRepositoryLocal.getAssociation(TEST_ASSOC_ID);
    expect(fetched).not.toBeNull();
    expect(fetched!.name).toBe('Admin Test Assoc');
  });

  it('admin can update an association', async () => {
    await associationRepositoryLocal.createAssociation(makeAssociation());
    const result = await associationRepositoryLocal.updateAssociation(TEST_ASSOC_ID, {
      ...makeAssociation(),
      name: 'Updated Association Name',
    });
    expect(result.success).toBe(true);

    const fetched = await associationRepositoryLocal.getAssociation(TEST_ASSOC_ID);
    expect(fetched!.name).toBe('Updated Association Name');
  });

  it('admin can delete an association', async () => {
    await associationRepositoryLocal.createAssociation(makeAssociation());
    const result = await associationRepositoryLocal.deleteAssociation(TEST_ASSOC_ID);
    expect(result.success).toBe(true);

    const fetched = await associationRepositoryLocal.getAssociation(TEST_ASSOC_ID);
    expect(fetched).toBeNull();
  });

  it('admin can create an event for an association', async () => {
    await associationRepositoryLocal.createAssociation(makeAssociation());
    const result = await eventRepositoryLocal.createEvent(makeEvent());
    expect(result.success).toBe(true);

    const fetched = await eventRepositoryLocal.getEvent(TEST_EVENT_ID);
    expect(fetched).not.toBeNull();
    expect(fetched!.title).toBe('Admin Test Event');
  });

  it('admin can update an event', async () => {
    await associationRepositoryLocal.createAssociation(makeAssociation());
    await eventRepositoryLocal.createEvent(makeEvent());
    await eventRepositoryLocal.updateEvent(TEST_EVENT_ID, {
      ...makeEvent(),
      title: 'Updated Event Title',
    });

    const updated = await eventRepositoryLocal.getEvent(TEST_EVENT_ID);
    expect(updated!.title).toBe('Updated Event Title');
  });

  it('admin can delete an event', async () => {
    await associationRepositoryLocal.createAssociation(makeAssociation());
    await eventRepositoryLocal.createEvent(makeEvent());
    const result = await eventRepositoryLocal.deleteEvent(TEST_EVENT_ID);
    expect(result.success).toBe(true);

    const fetched = await eventRepositoryLocal.getEvent(TEST_EVENT_ID);
    expect(fetched).toBeNull();
  });

  // ── getManagedAssociations ────────────────────────────────────────

  it('getManagedAssociations returns an array for an admin user', async () => {
    const managed = await associationRepositoryLocal.getManagedAssociations('assocAdmin1');
    expect(Array.isArray(managed)).toBe(true);
  });

  it('getManagedAssociations returns empty array for a non-admin', async () => {
    const managed = await associationRepositoryLocal.getManagedAssociations('user101');
    expect(managed).toHaveLength(0);
  });

  // ── Admin role from user repository ──────────────────────────────

  it('getManagedAssociationIds returns correct IDs for admin', async () => {
    const ids = await userRepositoryLocal.getManagedAssociationIds('assocAdmin1');
    expect(ids).toContain('assoc1');
  });

  it('getManagedAssociationIds returns empty for regular student', async () => {
    const ids = await userRepositoryLocal.getManagedAssociationIds('user101');
    expect(ids).toHaveLength(0);
  });
});
