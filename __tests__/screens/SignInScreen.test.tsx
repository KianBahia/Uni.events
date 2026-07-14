import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import SignInScreen from '../../app/sign-in';
import { supabase } from '../../src/model/db/supabaseClient';
import * as WebBrowser from 'expo-web-browser';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

// Auth is now Microsoft Entra ID OAuth only — no email/password/sign-up/forgot flows.

describe('SignInScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userRepositoryLocal.simulateLogin('user101');
  });

  // ── Static content ────────────────────────────────────────────────

  it('renders the brand name', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText('Uni.Events')).toBeTruthy();
  });

  it('renders the tagline', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText('Your campus, connected.')).toBeTruthy();
  });

  it('renders the Microsoft sign-in button', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText('Sign in with Microsoft')).toBeTruthy();
  });

  it('does NOT render email/password fields', () => {
    const { queryByPlaceholderText, queryByText } = render(<SignInScreen />);
    expect(queryByPlaceholderText('you@epfl.ch')).toBeNull();
    expect(queryByPlaceholderText('••••••••')).toBeNull();
    expect(queryByText('Forgot Password?')).toBeNull();
    expect(queryByText('Sign Up')).toBeNull();
  });

  it('renders the dev bypass button', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText(/Dev: Skip auth/)).toBeTruthy();
  });

  // ── OAuth flow ────────────────────────────────────────────────────

  it('starts the Microsoft OAuth flow when the button is pressed', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValueOnce({ type: 'cancel' });
    const { getByText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign in with Microsoft'));
    await waitFor(() => {
      expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'azure' })
      );
    });
  });

  it('exchanges the code and checks the profile after a successful redirect', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValueOnce({
      type: 'success',
      url: 'unievents://auth/callback?code=abc123',
    });
    const { getByText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign in with Microsoft'));
    await waitFor(() => {
      expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('abc123');
    });
  });

  it('shows an error and signs out when the university domain is unsupported', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValueOnce({
      type: 'success',
      url: 'unievents://auth/callback?code=abc123',
    });
    // No current user => getCurrentUser resolves null => treated as unsupported domain.
    userRepositoryLocal.simulateLogin('nonexistent-user');
    const { getByText, findByText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign in with Microsoft'));
    await findByText(/supported yet/i);
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });
});
