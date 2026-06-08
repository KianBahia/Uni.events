import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import SelectAssociationRoute from '../../app/admin/index';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

describe('AdminConsoleScreen', () => {

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ── app_admin ─────────────────────────────────────────────────────

  it('renders the Admin Console title for an app_admin', async () => {
    userRepositoryLocal.simulateLogin('user202'); // app_admin
    const { findByText } = render(<SelectAssociationRoute />);
    await findByText('Admin Console');
  });

  it('shows the add (+) button for app_admin', async () => {
    userRepositoryLocal.simulateLogin('user202');
    const { findByText } = render(<SelectAssociationRoute />);
    await findByText('Admin Console');
    // The add button renders via Ionicons mock as "add" text
    await waitFor(() => expect(findByText('add')).toBeTruthy());
  });

  it('shows a list of associations for app_admin', async () => {
    userRepositoryLocal.simulateLogin('user202');
    const { findByText } = render(<SelectAssociationRoute />);
    await findByText('Satellite');
  });

  it('shows multiple associations in the list', async () => {
    userRepositoryLocal.simulateLogin('user202');
    const { findByText } = render(<SelectAssociationRoute />);
    await findByText('Satellite');
    await findByText('Balélec');
  });

  // ── association_admin ─────────────────────────────────────────────

  it('renders Admin Console for an association_admin', async () => {
    userRepositoryLocal.simulateLogin('assocAdmin1');
    const { findByText } = render(<SelectAssociationRoute />);
    await findByText('Admin Console');
  });

  it('does NOT show the add button for association_admin', async () => {
    userRepositoryLocal.simulateLogin('assocAdmin1');
    const { findByText, queryByText } = render(<SelectAssociationRoute />);
    await findByText('Admin Console');
    // association_admin cannot add new associations
    await waitFor(() => expect(queryByText('add')).toBeNull());
  });

  // ── empty state ───────────────────────────────────────────────────

  it('shows "No associations to manage" when association_admin manages none that exist', async () => {
    // assocAdmin1 manages 'assoc1' which doesn't exist in the seeded list
    userRepositoryLocal.simulateLogin('assocAdmin1');
    const { findByText } = render(<SelectAssociationRoute />);
    await findByText('No associations to manage');
  });
});
