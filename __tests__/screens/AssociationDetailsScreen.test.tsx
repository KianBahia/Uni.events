import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import AssociationDetailsScreen from '../../app/association/[id]';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

// expo-router mock returns id = '1' — but local associations use 'asso-sat' etc.
// We override useLocalSearchParams for each test.

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
  const expoRouter = require('expo-router');
  jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: 'asso-sat' });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AssociationDetailsScreen', () => {

  // ── Loading / error ───────────────────────────────────────────────

  it('renders without crashing for a valid association', async () => {
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText('Satellite');
  });

  it('shows an error state for a non-existent association', async () => {
    const expoRouter = require('expo-router');
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: 'nonexistent-999' });
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText(/not found|error/i);
  });

  // ── Content ───────────────────────────────────────────────────────

  it('displays the association name', async () => {
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText('Satellite');
  });

  it('displays the association description', async () => {
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText(/space and satellite technology/i);
  });

  it('displays the about section', async () => {
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText(/space exploration/i);
  });

  // ── Subscribe / unsubscribe ───────────────────────────────────────

  it('shows a subscribe button when not subscribed', async () => {
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText(/Subscribe|Follow/i);
  });

  it('shows unsubscribe option when already subscribed', async () => {
    userRepositoryLocal.simulateLogin('user202'); // subscribed to asso-sat
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText(/Unsubscribe|Following/i);
  });

  // ── Events for this association ───────────────────────────────────

  it('shows events belonging to this association', async () => {
    const { findByText } = render(<AssociationDetailsScreen />);
    // asso-sat has 'Satellite Symposium' in seed data
    await findByText('Satellite Symposium');
  });

  it('renders Balélec details when switched to asso-belec', async () => {
    const expoRouter = require('expo-router');
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: 'asso-belec' });
    const { findByText } = render(<AssociationDetailsScreen />);
    await findByText('Balélec');
  });
});
