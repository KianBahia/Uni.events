import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ManageFriendsScreen from '../../app/settings/manage-friends';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

describe('ManageFriendsScreen', () => {

  // ── Structure ─────────────────────────────────────────────────────

  it('renders the search bar', async () => {
    const { getByPlaceholderText } = render(<ManageFriendsScreen />);
    await waitFor(() => expect(getByPlaceholderText(/Search|search/i)).toBeTruthy());
  });

  // ── User list ─────────────────────────────────────────────────────

  it('shows a list of users excluding the current user', async () => {
    const { findByText, queryByText } = render(<ManageFriendsScreen />);
    // user101 (Alex) should NOT appear (they are the current user)
    await findByText('Bella'); // user202
    expect(queryByText('Alex')).toBeNull();
  });

  it('shows Charlie in the user list', async () => {
    const { findByText } = render(<ManageFriendsScreen />);
    await findByText('Charlie');
  });

  it('shows all users except logged-in user', async () => {
    const { findAllByText } = render(<ManageFriendsScreen />);
    // Should render user rows for multiple users
    await waitFor(async () => {
      const names = await findAllByText(/Bella|Charlie|Admin|Association Admin/);
      expect(names.length).toBeGreaterThan(0);
    });
  });

  // ── Search / filter ───────────────────────────────────────────────

  it('filters users by name when searching', async () => {
    const { getByPlaceholderText, findByText, queryByText } = render(<ManageFriendsScreen />);
    await findByText('Bella');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'Bella');
    await waitFor(() => expect(queryByText('Charlie')).toBeNull());
    expect(queryByText('Bella')).toBeTruthy();
  });

  it('shows empty state when search matches no user', async () => {
    const { getByPlaceholderText, findByText } = render(<ManageFriendsScreen />);
    await findByText('Bella');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'xyznonexistent');
    await waitFor(() => expect(findByText('No users found')).toBeTruthy());
  });

  it('restores full list when search is cleared', async () => {
    const { getByPlaceholderText, findByText } = render(<ManageFriendsScreen />);
    await findByText('Bella');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'Bella');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), '');
    await findByText('Charlie');
  });

  // ── Error state ───────────────────────────────────────────────────

  it('shows error state when no user is logged in', async () => {
    userRepositoryLocal.simulateLogin('nonexistent-user');
    const { findByText } = render(<ManageFriendsScreen />);
    await findByText(/Not logged in|error/i);
  });
});
