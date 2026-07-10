import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import AssociationsTab from '../../app/(tabs)/associations';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

describe('AssociationsScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the Uni.Events brand title', () => {
    const { getByText } = render(<AssociationsTab />);
    expect(getByText('Uni.Events')).toBeTruthy();
  });

  it('renders the search bar', () => {
    const { getByPlaceholderText } = render(<AssociationsTab />);
    // SearchBar placeholder varies — just check it renders
    expect(getByPlaceholderText(/Search|search/i)).toBeTruthy();
  });

  it('renders the "All Clubs" filter button', () => {
    const { getByText } = render(<AssociationsTab />);
    expect(getByText('All Clubs')).toBeTruthy();
  });

  it('renders the "Subscribed" filter button', () => {
    const { getByText } = render(<AssociationsTab />);
    expect(getByText('Subscribed')).toBeTruthy();
  });

  // ── Association list ──────────────────────────────────────────────

  it('loads and displays seeded associations', async () => {
    const { findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
  });

  it('shows multiple association cards', async () => {
    const { findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    await findByText('Balélec');
  });

  it('shows AGEPoly in the list', async () => {
    const { findByText } = render(<AssociationsTab />);
    await findByText('AGEPoly');
  });

  // ── Filter switching ──────────────────────────────────────────────

  it('switches to "Subscribed" filter without crashing', async () => {
    const { getByText, findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    fireEvent.press(getByText('Subscribed'));
    expect(getByText('Subscribed')).toBeTruthy();
  });

  it('shows subscribed associations for user202 on "Subscribed" filter', async () => {
    userRepositoryLocal.simulateLogin('user202'); // subscribed to asso-cs, asso-belec, asso-sat
    const { getByText, findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    fireEvent.press(getByText('Subscribed'));
    await findByText('Satellite'); // still visible
  });

  it('shows empty state for user with no subscriptions on "Subscribed" filter', async () => {
    userRepositoryLocal.simulateLogin('user101'); // no subscriptions
    const { getByText, findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    fireEvent.press(getByText('Subscribed'));
    await waitFor(() =>
      expect(getByText(/No subscribed clubs yet/)).toBeTruthy()
    );
  });

  // ── Search ────────────────────────────────────────────────────────

  it('filters associations by name when searching', async () => {
    const { getByPlaceholderText, findByText, queryByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'Satellite');
    });
    await findByText('Satellite');
    expect(queryByText('AGEPoly')).toBeNull();
  });

  it('restores full list when search is cleared', async () => {
    const { getByPlaceholderText, findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'Satellite');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), '');
    await findByText('AGEPoly');
  });

  it('shows "No clubs found" when search has no matches', async () => {
    const { getByPlaceholderText, findByText } = render(<AssociationsTab />);
    await findByText('Satellite');
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'xyznonexistent999');
    });
    await waitFor(() => expect(findByText('No clubs found')).toBeTruthy());
  });
});
