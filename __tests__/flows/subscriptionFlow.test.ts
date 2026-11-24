// Mirrors AssociationDetailsScreenTest.kt and subscription scenarios
// Tests the full association subscription flow using local repositories
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { associationRepositoryLocal } from '../../src/model/association/associationRepositoryLocal';

const TEST_ASSOC_ID = 'flow-test-assoc-1';

describe('Association subscription flow', () => {

  beforeEach(() => {
    userRepositoryLocal.simulateLogin('user101');
  });

  afterEach(async () => {
    await userRepositoryLocal.unsubscribeFromAssociation(TEST_ASSOC_ID).catch(() => {});
    await userRepositoryLocal.unsubscribeFromAssociation('asso-sat').catch(() => {});
    await associationRepositoryLocal.deleteAssociation(TEST_ASSOC_ID).catch(() => {});
  });

  // ── Basic subscribe/unsubscribe ───────────────────────────────────

  it('user can subscribe to an association', async () => {
    await userRepositoryLocal.subscribeToAssociation('asso-sat');
    const ids = await userRepositoryLocal.getSubscribedAssociationIds('user101');
    expect(ids).toContain('asso-sat');
  });

  it('user can unsubscribe from an association', async () => {
    await userRepositoryLocal.subscribeToAssociation('asso-sat');
    await userRepositoryLocal.unsubscribeFromAssociation('asso-sat');
    const ids = await userRepositoryLocal.getSubscribedAssociationIds('user101');
    expect(ids).not.toContain('asso-sat');
  });

  it('subscribing twice does not duplicate the entry', async () => {
    await userRepositoryLocal.subscribeToAssociation('asso-sat');
    await userRepositoryLocal.subscribeToAssociation('asso-sat');
    const ids = await userRepositoryLocal.getSubscribedAssociationIds('user101');
    expect(ids.filter((id) => id === 'asso-sat')).toHaveLength(1);
  });

  // ── Creating and subscribing to a new association ─────────────────

  it('user can subscribe to a newly created association', async () => {
    await associationRepositoryLocal.createAssociation({
      id: TEST_ASSOC_ID,
      university_id: 'uni-epfl',
      name: 'Flow Test Assoc',
      description: 'Test',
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

    await userRepositoryLocal.subscribeToAssociation(TEST_ASSOC_ID);
    const ids = await userRepositoryLocal.getSubscribedAssociationIds('user101');
    expect(ids).toContain(TEST_ASSOC_ID);
  });

  // ── Association discovery ─────────────────────────────────────────

  it('getAllAssociations returns seeded associations', async () => {
    const associations = await associationRepositoryLocal.getAllAssociations();
    expect(associations.some((a) => a.id === 'asso-sat')).toBe(true);
    expect(associations.some((a) => a.id === 'asso-belec')).toBe(true);
  });

  it('getAssociation returns correct details', async () => {
    const assoc = await associationRepositoryLocal.getAssociation('asso-sat');
    expect(assoc).not.toBeNull();
    expect(assoc!.name).toBe('Satellite');
  });

  it('getEventsForAssociation returns only that associations events', async () => {
    const result = await associationRepositoryLocal.getEventsForAssociation('asso-sat');
    expect(result.success).toBe(true);
    if (!result.success) throw result.error;
    result.data.forEach((e) => {
      expect(e.association_id).toBe('asso-sat');
    });
  });

  // ── Multiple users subscribe independently ────────────────────────

  it('two different users can independently subscribe to the same association', async () => {
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.subscribeToAssociation('asso-sat');

    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.subscribeToAssociation('asso-sat');

    const ids101 = await userRepositoryLocal.getSubscribedAssociationIds('user101');
    const ids202 = await userRepositoryLocal.getSubscribedAssociationIds('user202');

    expect(ids101).toContain('asso-sat');
    expect(ids202).toContain('asso-sat');

    // cleanup
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.unsubscribeFromAssociation('asso-sat');
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.unsubscribeFromAssociation('asso-sat');
  });

  it('one user unsubscribing does not affect another user subscription', async () => {
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.subscribeToAssociation('asso-sat');

    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.subscribeToAssociation('asso-sat');

    // user101 unsubscribes
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.unsubscribeFromAssociation('asso-sat');

    // user202 should still be subscribed
    const ids202 = await userRepositoryLocal.getSubscribedAssociationIds('user202');
    expect(ids202).toContain('asso-sat');

    // cleanup
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.unsubscribeFromAssociation('asso-sat');
  });
});
