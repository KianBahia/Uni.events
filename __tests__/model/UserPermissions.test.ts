// Mirrors UserPermissionTest.kt
import { UserPermissions } from '../../src/model/user/UserPermissions';
import { UserRole } from '../../src/model/user/User';

describe('UserPermissions', () => {
  // ── canAddAssociation ───────────────────────────────────────────

  describe('canAddAssociation', () => {
    it('returns true for app_admin', () => {
      expect(UserPermissions.canAddAssociation('app_admin')).toBe(true);
    });

    it('returns false for association_admin', () => {
      expect(UserPermissions.canAddAssociation('association_admin')).toBe(false);
    });

    it('returns false for student', () => {
      expect(UserPermissions.canAddAssociation('student')).toBe(false);
    });
  });

  // ── canEditAssociation ──────────────────────────────────────────

  describe('canEditAssociation', () => {
    const managedIds = ['assoc-1', 'assoc-2'];

    it('app_admin can edit any association', () => {
      expect(UserPermissions.canEditAssociation('app_admin', 'assoc-1', [])).toBe(true);
      expect(UserPermissions.canEditAssociation('app_admin', 'assoc-99', [])).toBe(true);
    });

    it('association_admin can edit their own managed association', () => {
      expect(UserPermissions.canEditAssociation('association_admin', 'assoc-1', managedIds)).toBe(true);
    });

    it('association_admin cannot edit an association they do not manage', () => {
      expect(UserPermissions.canEditAssociation('association_admin', 'assoc-99', managedIds)).toBe(false);
    });

    it('association_admin with empty managed list cannot edit anything', () => {
      expect(UserPermissions.canEditAssociation('association_admin', 'assoc-1', [])).toBe(false);
    });

    it('student cannot edit any association', () => {
      expect(UserPermissions.canEditAssociation('student', 'assoc-1', managedIds)).toBe(false);
      expect(UserPermissions.canEditAssociation('student', 'assoc-1', [])).toBe(false);
    });
  });
});
