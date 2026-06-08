import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import EventDetailsScreen from '../../app/event-details/[id]/index';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import * as expoRouter from '../../__mocks__/expo-router';

// event '1' = 'Satellite Symposium', event '2' = 'Balélec Festival' (user303 enrolled)

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
  jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({ id: '1' });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('EventDetailsScreen', () => {

  // ── Loading / error ───────────────────────────────────────────────

  it('renders without crashing for a valid event id', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText('Satellite Symposium');
  });

  it('shows an error state for a non-existent event', async () => {
    jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({ id: 'nonexistent-999' });
    const { findByText } = render(<EventDetailsScreen />);
    await findByText(/not found|error/i);
  });

  // ── Content ───────────────────────────────────────────────────────

  it('displays the event title', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText('Satellite Symposium');
  });

  it('displays the association name as a tappable link', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    // Event '1' belongs to asso-sat = 'Satellite'
    await findByText('Satellite');
  });

  it('displays the event category as a chip', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText('ACADEMIC');
  });

  it('displays the event location', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText('BC Building');
  });

  it('displays the event price', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    // Event 1 is paid: CHF 25.00
    await findByText('CHF 25.00');
  });

  it('displays the event description', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText(/symposium on satellite technology/i);
  });

  // ── Enroll / unenroll ─────────────────────────────────────────────

  it('shows an enroll button when user is not enrolled', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText(/Enroll|Join/i);
  });

  it('shows "Enrolled" button state when already enrolled', async () => {
    userRepositoryLocal.simulateLogin('user303'); // user303 enrolled in event '2'
    jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({ id: '2' });
    const { findAllByText } = render(<EventDetailsScreen />);
    // 'Enrolled' appears as both the action button label and badge
    const enrolled = await findAllByText('Enrolled');
    expect(enrolled.length).toBeGreaterThan(0);
  });

  it('shows attendee count or first-to-attend message', async () => {
    const { findByText } = render(<EventDetailsScreen />);
    await findByText(/Attending|first to attend/i);
  });

  // ── Navigation ────────────────────────────────────────────────────

  it('renders without crashing for event with no location', async () => {
    jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({ id: '3' });
    const { findByText } = render(<EventDetailsScreen />);
    await findByText('Free Pizza & Networking');
  });
});
