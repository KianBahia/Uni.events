import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { mockPush } from '../../__mocks__/expo-router';
import ProfileTab from '../../app/(tabs)/profile';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  mockPush.mockClear();
  userRepositoryLocal.simulateLogin('user101');
});

afterEach(async () => {
  userRepositoryLocal.simulateLogin('user101');
  await userRepositoryLocal.removeFriend('user202').catch(() => {});
  await userRepositoryLocal.declineFriendRequest('user202').catch(() => {});
  userRepositoryLocal.simulateLogin('user202');
  await userRepositoryLocal.declineFriendRequest('user101').catch(() => {});
  userRepositoryLocal.simulateLogin('user101');
});

describe('ProfileScreen', () => {

  // ── Banner ────────────────────────────────────────────────────────

  it("renders the current user's display name on the banner", async () => {
    const { findByText } = render(<ProfileTab />);
    await findByText('Alex');
  });

  it('shows initials fallback when the user has no photo', async () => {
    // user101 (Alex) has no photo_url in local seed data
    const { findByText } = render(<ProfileTab />);
    await findByText('A');
  });

  it('gear icon navigates to Settings', async () => {
    const { findByText } = render(<ProfileTab />);
    fireEvent.press(await findByText('settings-outline'));
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });

  // ── Stat row ──────────────────────────────────────────────────────

  it('shows Friends, Clubs, and Events Attended stats', async () => {
    const { findAllByText, findByText, findByTestId } = render(<ProfileTab />);
    await findAllByText('Friends'); // stat label + carousel section title
    await findByText('Clubs');
    await findByText('Events Attended');
    expect((await findByTestId('stat-friends-value')).props.children).toBe(0);
    expect((await findByTestId('stat-clubs-value')).props.children).toBe(0);
    expect((await findByTestId('stat-events-value')).props.children).toBe(0);
  });

  it('reflects the pre-seeded club count in the stat row', async () => {
    userRepositoryLocal.simulateLogin('user202'); // pre-seeded with 3 subscriptions
    const { findByTestId } = render(<ProfileTab />);
    expect((await findByTestId('stat-clubs-value')).props.children).toBe(3);
  });

  it('Friends stat navigates to manage-friends', async () => {
    const { findByTestId } = render(<ProfileTab />);
    fireEvent.press(await findByTestId('stat-friends-value'));
    expect(mockPush).toHaveBeenCalledWith('/settings/manage-friends');
  });

  // ── Admin console visibility ──────────────────────────────────────

  it('hides Admin Console for a regular student', async () => {
    userRepositoryLocal.simulateLogin('user101'); // student
    const { findByText, queryByText } = render(<ProfileTab />);
    await findByText('Alex');
    expect(queryByText('Admin Console')).toBeNull();
  });

  it('shows Admin Console for an app_admin', async () => {
    userRepositoryLocal.simulateLogin('user202'); // app_admin
    const { findByText } = render(<ProfileTab />);
    await findByText('Admin Console');
  });

  it('shows Admin Console for an association_admin', async () => {
    userRepositoryLocal.simulateLogin('assocAdmin1'); // association_admin
    const { findByText } = render(<ProfileTab />);
    await findByText('Admin Console');
  });

  // ── Add Friends / Edit Profile ────────────────────────────────────

  it('renders the Add Friends button', async () => {
    const { findByText } = render(<ProfileTab />);
    await findByText('Add Friends');
  });

  it('Add Friends button navigates to manage-friends', async () => {
    const { findByText } = render(<ProfileTab />);
    fireEvent.press(await findByText('Add Friends'));
    expect(mockPush).toHaveBeenCalledWith('/settings/manage-friends');
  });

  it('Edit Profile (pencil) button navigates to manage-profile', async () => {
    const { findByLabelText } = render(<ProfileTab />);
    fireEvent.press(await findByLabelText('Edit Profile'));
    expect(mockPush).toHaveBeenCalledWith('/settings/manage-profile');
  });

  // ── Friends carousel ──────────────────────────────────────────────

  it('shows an empty-state hint when the user has no friends', async () => {
    const { findByText } = render(<ProfileTab />);
    await findByText('Add friends to see them here');
  });

  it('renders a tile per friend in the carousel', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.acceptFriendRequest('user202');

    const { findByText, queryByText } = render(<ProfileTab />);
    await findByText('Bella');
    expect(queryByText('Add friends to see them here')).toBeNull();
  });

  it('carousel section title navigates to manage-friends', async () => {
    const { findAllByText } = render(<ProfileTab />);
    const matches = await findAllByText('Friends'); // stat label + carousel section title
    fireEvent.press(matches[matches.length - 1]);
    expect(mockPush).toHaveBeenCalledWith('/settings/manage-friends');
  });

  it('tapping a friend tile navigates to their public profile', async () => {
    userRepositoryLocal.simulateLogin('user202');
    await userRepositoryLocal.sendFriendRequest('user101');
    userRepositoryLocal.simulateLogin('user101');
    await userRepositoryLocal.acceptFriendRequest('user202');

    const { findByText } = render(<ProfileTab />);
    fireEvent.press(await findByText('Bella'));
    expect(mockPush).toHaveBeenCalledWith('/profile/user202');
  });
});
