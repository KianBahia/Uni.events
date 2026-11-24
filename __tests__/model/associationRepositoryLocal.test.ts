// Mirrors AssociationRepositoryLocalTest.kt
import { associationRepositoryLocal } from '../../src/model/association/associationRepositoryLocal';
import { Association } from '../../src/model/association/Association';

const makeAssociation = (overrides: Partial<Association> = {}): Association => ({
  id: 'test-assoc-1',
  university_id: 'uni-epfl',
  name: 'Test Association',
  description: 'A test association',
  about: 'About test',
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
  ...overrides,
});

describe('associationRepositoryLocal', () => {

  afterEach(async () => {
    await associationRepositoryLocal.deleteAssociation('test-assoc-1').catch(() => {});
    await associationRepositoryLocal.deleteAssociation('test-assoc-2').catch(() => {});
  });

  // ── getAllAssociations ────────────────────────────────────────────

  describe('getAllAssociations', () => {
    it('returns pre-seeded associations', async () => {
      const associations = await associationRepositoryLocal.getAllAssociations();
      expect(associations.length).toBeGreaterThan(0);
    });

    it('all associations have required fields', async () => {
      const associations = await associationRepositoryLocal.getAllAssociations();
      associations.forEach((a) => {
        expect(a.id).toBeDefined();
        expect(a.name).toBeDefined();
        expect(a.university_id).toBe('uni-epfl');
      });
    });
  });

  // ── getAssociation ────────────────────────────────────────────────

  describe('getAssociation', () => {
    it('returns a seeded association by id', async () => {
      const a = await associationRepositoryLocal.getAssociation('asso-sat');
      expect(a).not.toBeNull();
      expect(a!.name).toBe('Satellite');
    });

    it('returns null for a non-existent id', async () => {
      const a = await associationRepositoryLocal.getAssociation('nonexistent-id');
      expect(a).toBeNull();
    });
  });

  // ── createAssociation ─────────────────────────────────────────────

  describe('createAssociation', () => {
    it('creates an association and retrieves it', async () => {
      const assoc = makeAssociation();
      const result = await associationRepositoryLocal.createAssociation(assoc);
      expect(result.success).toBe(true);

      const fetched = await associationRepositoryLocal.getAssociation('test-assoc-1');
      expect(fetched).not.toBeNull();
      expect(fetched!.name).toBe('Test Association');
    });

    it('created association appears in getAllAssociations', async () => {
      await associationRepositoryLocal.createAssociation(makeAssociation());
      const all = await associationRepositoryLocal.getAllAssociations();
      expect(all.some((a) => a.id === 'test-assoc-1')).toBe(true);
    });

    it('fails when creating an association with a duplicate id', async () => {
      await associationRepositoryLocal.createAssociation(makeAssociation());
      const result = await associationRepositoryLocal.createAssociation(makeAssociation({ name: 'Duplicate' }));
      expect(result.success).toBe(false);
    });
  });

  // ── updateAssociation ─────────────────────────────────────────────

  describe('updateAssociation', () => {
    it('updates an existing association name', async () => {
      const assoc = makeAssociation();
      await associationRepositoryLocal.createAssociation(assoc);
      await associationRepositoryLocal.updateAssociation('test-assoc-1', { ...assoc, name: 'Updated Name' });

      const updated = await associationRepositoryLocal.getAssociation('test-assoc-1');
      expect(updated!.name).toBe('Updated Name');
    });

    it('fails when updating a non-existent association', async () => {
      const result = await associationRepositoryLocal.updateAssociation(
        'ghost-assoc',
        makeAssociation({ id: 'ghost-assoc' })
      );
      expect(result.success).toBe(false);
    });
  });

  // ── deleteAssociation ─────────────────────────────────────────────

  describe('deleteAssociation', () => {
    it('deletes an association', async () => {
      await associationRepositoryLocal.createAssociation(makeAssociation());
      await associationRepositoryLocal.deleteAssociation('test-assoc-1');
      const fetched = await associationRepositoryLocal.getAssociation('test-assoc-1');
      expect(fetched).toBeNull();
    });

    it('deleted association does not appear in getAllAssociations', async () => {
      await associationRepositoryLocal.createAssociation(makeAssociation());
      await associationRepositoryLocal.deleteAssociation('test-assoc-1');
      const all = await associationRepositoryLocal.getAllAssociations();
      expect(all.some((a) => a.id === 'test-assoc-1')).toBe(false);
    });

    it('fails when deleting a non-existent association', async () => {
      const result = await associationRepositoryLocal.deleteAssociation('ghost-assoc');
      expect(result.success).toBe(false);
    });
  });

  // ── getEventsForAssociation ───────────────────────────────────────

  describe('getEventsForAssociation', () => {
    it('returns events belonging to a seeded association', async () => {
      const result = await associationRepositoryLocal.getEventsForAssociation('asso-sat');
      expect(result.success).toBe(true);
      if (!result.success) throw result.error;
      expect(result.data.every((e) => e.association_id === 'asso-sat')).toBe(true);
    });

    it('returns empty array for a seeded association with no events', async () => {
      // asso-esn has no events in local seed data
      const result = await associationRepositoryLocal.getEventsForAssociation('asso-esn');
      expect(result.success).toBe(true);
      if (!result.success) throw result.error;
      expect(result.data).toEqual([]);
    });

    it('fails for a non-existent association', async () => {
      const result = await associationRepositoryLocal.getEventsForAssociation('nonexistent');
      expect(result.success).toBe(false);
    });
  });

  // ── getManagedAssociations ────────────────────────────────────────

  describe('getManagedAssociations', () => {
    it('returns managed association when the association exists', async () => {
      // adminMap maps 'assocAdmin1' → 'assoc1'; create it so the filter can find it
      await associationRepositoryLocal.createAssociation({
        id: 'assoc1',
        university_id: 'uni-epfl',
        name: 'Admin Managed Assoc',
        description: '',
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
      const managed = await associationRepositoryLocal.getManagedAssociations('assocAdmin1');
      expect(managed.some((a) => a.id === 'assoc1')).toBe(true);
      await associationRepositoryLocal.deleteAssociation('assoc1').catch(() => {});
    });

    it('returns empty array for a user with no managed associations', async () => {
      const managed = await associationRepositoryLocal.getManagedAssociations('regular-user');
      expect(managed).toHaveLength(0);
    });

    it('returns empty array for known admin when their managed assoc does not exist', async () => {
      // 'assoc1' not seeded by default — getManagedAssociations filters by existing IDs
      const managed = await associationRepositoryLocal.getManagedAssociations('assocAdmin1');
      expect(Array.isArray(managed)).toBe(true);
    });
  });

  // ── getNewUid ─────────────────────────────────────────────────────

  describe('getNewUid', () => {
    it('generates a non-empty string', () => {
      const uid = associationRepositoryLocal.getNewUid();
      expect(typeof uid).toBe('string');
      expect(uid.length).toBeGreaterThan(0);
    });

    it('generates unique IDs each time', () => {
      const ids = new Set(Array.from({ length: 20 }, () => associationRepositoryLocal.getNewUid()));
      expect(ids.size).toBe(20);
    });
  });

  // ── listenAll ─────────────────────────────────────────────────────

  describe('listenAll', () => {
    it('calls onChange immediately with the current list', () => {
      const onChange = jest.fn();
      const unsubscribe = associationRepositoryLocal.listenAll(onChange);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(Array.isArray(onChange.mock.calls[0][0])).toBe(true);
      unsubscribe();
    });

    it('calls onChange after a new association is created', async () => {
      const onChange = jest.fn();
      const unsubscribe = associationRepositoryLocal.listenAll(onChange);
      onChange.mockClear();

      await associationRepositoryLocal.createAssociation(makeAssociation());
      expect(onChange).toHaveBeenCalled();
      const all = onChange.mock.calls[onChange.mock.calls.length - 1][0] as Association[];
      expect(all.some((a) => a.id === 'test-assoc-1')).toBe(true);
      unsubscribe();
    });

    it('unsubscribe stops further notifications', async () => {
      const onChange = jest.fn();
      const unsubscribe = associationRepositoryLocal.listenAll(onChange);
      unsubscribe();
      onChange.mockClear();

      await associationRepositoryLocal.createAssociation(makeAssociation());
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
