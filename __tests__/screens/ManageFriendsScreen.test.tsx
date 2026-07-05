import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ManageFriendsScreen from '../../app/settings/manage-friends';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

afterEach(async () => {
  // Best-effort cleanup so friend state doesn't leak between tests
  await userRepositoryLocal.removeFriend('user202').catch(() => {});
  await userRepositoryLocal.declineFriendRequest('user202').catch(() => {});
  userRepositoryLocal.simulateLogin('user202');
  await userRepositoryLocal.declineFriendRequest('user101').catch(() => {});
  userRepositoryLocal.simulateLogin('user101');
});

describe('ManageFriendsScreen', () => {

  // ── Structure ─────────────────────────────────────────────────────

  it('renders the search bar', async () => {
    const { getByPlaceholderText } = render(<ManageFriendsScreen />);
    await waitFor(() => expect(getByPlaceholderText(/Search/i)).toBeTruthy());
  });

  // ── Friends grid (empty search) ──────────────────────────────────

  it('shows a "0 Friends" header and empty state when the user has no friends', async () => {
    const { findByText } = render(<ManageFriendsScreen />);
    await findByText('0 Friends');
    await findByText(/No friends yet/i);
  });

  // ── Search ────────────────────────────────────────────────────────

  it('shows a search result with an Add Friend button for a non-friend', async () => {
    const { findByPlaceholderText, findByText } = render(<ManageFriendsScreen />);
    fireEvent.changeText(await findByPlaceholderText(/Search/i), 'Bella');
    await findByText('Bella');
    await findByText('Add Friend');
  });

  it('shows empty state when search matches no user', async () => {
    const { findByPlaceholderText, findByText } = render(<ManageFriendsScreen />);
    fireEvent.changeText(await findByPlaceholderText(/Search/i), 'xyznonexistent');
    await findByText('No users found');
  });

  it('search is case-insensitive', async () => {
    const { findByPlaceholderText, findByText } = render(<ManageFriendsScreen />);
    fireEvent.changeText(await findByPlaceholderText(/Search/i), 'BELLA');
    await findByText('Bella');
  });

  it('returns to the friends grid when search is cleared', async () => {
    const { findByPlaceholderText, findByText, queryByText } = render(<ManageFriendsScreen />);
    const searchInput = await findByPlaceholderText(/Search/i);
    fireEvent.changeText(searchInput, 'Bella');
    await findByText('Bella');

    fireEvent.changeText(searchInput, '');
    await findByText('0 Friends');
    expect(queryByText('Add Friend')).toBeNull();
  });

  // ── Sending a request ────────────────────────────────────────────

  it('tapping Add Friend switches the row to Requested', async () => {
    const { findByPlaceholderText, findByText, queryByText } = render(<ManageFriendsScreen />);
    fireEvent.changeText(await findByPlaceholderText(/Search/i), 'Bella');
    const addButton = await findByText('Add Friend');

    fireEvent.press(addButton);
    await findByText('Requested');
    expect(queryByText('Add Friend')).toBeNull();
  });

  // ── Incoming requests ────────────────────────────────────────────

  it('shows an incoming request banner and accepts into the friends grid', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');

    const { findByText } = render(<ManageFriendsScreen />);
    await findByText('Friend Request');
    const acceptButton = await findByText('Accept');

    fireEvent.press(acceptButton);
    await findByText('1 Friend');
  });

  it('declining an incoming request removes the banner without adding a friend', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');

    const { findByText, getByTestId, queryByText } = render(<ManageFriendsScreen />);
    await findByText('Friend Request');

    fireEvent.press(getByTestId('decline-request-button'));
    await findByText('0 Friends');
    expect(queryByText('Bella')).toBeNull();
  });

  // ── Error state ───────────────────────────────────────────────────

  it('shows error state when no user is logged in', async () => {
    userRepositoryLocal.simulateLogin('nonexistent-user');
    const { findByText } = render(<ManageFriendsScreen />);
    await findByText(/Not logged in|error/i);
  });
});
