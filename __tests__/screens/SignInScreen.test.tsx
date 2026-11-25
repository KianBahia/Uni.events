import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import SignInScreen from '../../app/sign-in';
import { supabase } from '../../src/model/db/supabaseClient';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

// useRouter mock is already wired via expo-router mock

describe('SignInScreen', () => {

  // ── Static content ────────────────────────────────────────────────

  it('renders the brand name', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText('Uni.Events')).toBeTruthy();
  });

  it('renders the tagline', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText('Your campus, connected.')).toBeTruthy();
  });

  it('starts in sign-in mode by default', () => {
    const { getAllByText } = render(<SignInScreen />);
    // "Sign In" appears as card title and button — both should exist
    expect(getAllByText('Sign In').length).toBeGreaterThanOrEqual(1);
  });

  it('renders the email input placeholder', () => {
    const { getByPlaceholderText } = render(<SignInScreen />);
    expect(getByPlaceholderText('you@epfl.ch')).toBeTruthy();
  });

  it('renders the password input', () => {
    const { getByPlaceholderText } = render(<SignInScreen />);
    expect(getByPlaceholderText('••••••••')).toBeTruthy();
  });

  it('renders the sign-in submit button', () => {
    const { getAllByText } = render(<SignInScreen />);
    // "Sign In" appears as the card title AND as the button label
    expect(getAllByText('Sign In').length).toBeGreaterThanOrEqual(1);
  });

  it('shows a Forgot Password link in sign-in mode', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText('Forgot Password?')).toBeTruthy();
  });

  it('shows the supported universities hint', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText(/epfl\.ch/)).toBeTruthy();
  });

  // ── Mode toggle ───────────────────────────────────────────────────

  it('toggles to sign-up mode when "Sign Up" link is pressed', () => {
    const { getByText, getAllByText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    // "Create Account" appears as card title and button
    expect(getAllByText('Create Account').length).toBeGreaterThanOrEqual(1);
  });

  it('shows the display name field after switching to sign-up mode', () => {
    const { getByText, getByPlaceholderText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    expect(getByPlaceholderText('First name or display name')).toBeTruthy();
  });

  it('shows confirm password field in sign-up mode', () => {
    const { getByText, getAllByPlaceholderText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    // two •••••••• placeholders: password + confirm password
    expect(getAllByPlaceholderText('••••••••').length).toBe(2);
  });

  it('toggles back to sign-in mode from sign-up mode', () => {
    const { getByText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    fireEvent.press(getByText('Sign In'));
    expect(getByText('Forgot Password?')).toBeTruthy();
  });

  it('hides Forgot Password in sign-up mode', () => {
    const { getByText, queryByText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    expect(queryByText('Forgot Password?')).toBeNull();
  });

  // ── Input changes ─────────────────────────────────────────────────

  it('updates the email field on input', () => {
    const { getByPlaceholderText } = render(<SignInScreen />);
    const input = getByPlaceholderText('you@epfl.ch');
    fireEvent.changeText(input, 'test@epfl.ch');
    expect(input.props.value).toBe('test@epfl.ch');
  });

  it('updates the password field on input', () => {
    const { getByPlaceholderText } = render(<SignInScreen />);
    const input = getByPlaceholderText('••••••••');
    fireEvent.changeText(input, 'secret123');
    expect(input.props.value).toBe('secret123');
  });

  // ── Validation errors ─────────────────────────────────────────────

  it('shows error when submitting with empty email', async () => {
    const { getAllByText, getByText } = render(<SignInScreen />);
    // Press the submit button (last "Sign In" text)
    const buttons = getAllByText('Sign In');
    fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(getByText('Please enter your email.')).toBeTruthy());
  });

  it('shows error when submitting with email but no password', async () => {
    const { getAllByText, getByText, getByPlaceholderText } = render(<SignInScreen />);
    fireEvent.changeText(getByPlaceholderText('you@epfl.ch'), 'test@epfl.ch');
    const buttons = getAllByText('Sign In');
    fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(getByText('Please enter your password.')).toBeTruthy());
  });

  it('shows error when sign-up passwords do not match', async () => {
    const { getByText, getAllByText, getByPlaceholderText, getAllByPlaceholderText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    fireEvent.changeText(getByPlaceholderText('First name or display name'), 'Alice');
    fireEvent.changeText(getByPlaceholderText('you@epfl.ch'), 'alice@epfl.ch');
    const passwords = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwords[0], 'password123');
    fireEvent.changeText(passwords[1], 'differentpass');
    const buttons = getAllByText('Create Account');
    fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(getByText('Passwords do not match.')).toBeTruthy());
  });

  it('shows error when sign-up password is too short', async () => {
    const { getByText, getAllByText, getByPlaceholderText, getAllByPlaceholderText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    fireEvent.changeText(getByPlaceholderText('First name or display name'), 'Alice');
    fireEvent.changeText(getByPlaceholderText('you@epfl.ch'), 'alice@epfl.ch');
    const passwords = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwords[0], '123');
    fireEvent.changeText(passwords[1], '123');
    const buttons = getAllByText('Create Account');
    fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(getByText('Password must be at least 6 characters.')).toBeTruthy());
  });

  // Password policy at sign-up (MIN_PASSWORD_LENGTH = 6, src/model/user/passwordPolicy.ts: the rule
  // shared by sign-up, change-password R11 and reset-password R19): the minimum-length boundary.
  describe('password policy (shared with R11/R19): sign-up length boundary', () => {
    const fillSignUp = (pw: string, confirm: string) => {
      const utils = render(<SignInScreen />);
      fireEvent.press(utils.getByText('Sign Up'));
      fireEvent.changeText(utils.getByPlaceholderText('First name or display name'), 'Alice');
      fireEvent.changeText(utils.getByPlaceholderText('you@epfl.ch'), 'alice@epfl.ch');
      const passwords = utils.getAllByPlaceholderText('••••••••');
      fireEvent.changeText(passwords[0], pw);
      fireEvent.changeText(passwords[1], confirm);
      const buttons = utils.getAllByText('Create Account');
      fireEvent.press(buttons[buttons.length - 1]);
      return utils;
    };

    it('5 characters (one below the minimum) is rejected as too short', async () => {
      const { getByText } = fillSignUp('12345', '12345');
      await waitFor(() => expect(getByText('Password must be at least 6 characters.')).toBeTruthy());
    });

    it('exactly 6 characters (the minimum) passes the length check (next check: confirmation)', async () => {
      // A mismatching confirmation makes the next validation step visible without any network call.
      const { getByText, queryByText } = fillSignUp('123456', '123457');
      await waitFor(() => expect(getByText('Passwords do not match.')).toBeTruthy());
      expect(queryByText('Password must be at least 6 characters.')).toBeNull();
    });
  });

  it('shows error when sign-up has no display name', async () => {
    const { getByText, getAllByText, getByPlaceholderText, getAllByPlaceholderText } = render(<SignInScreen />);
    fireEvent.press(getByText('Sign Up'));
    fireEvent.changeText(getByPlaceholderText('you@epfl.ch'), 'alice@epfl.ch');
    const passwords = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwords[0], 'password123');
    fireEvent.changeText(passwords[1], 'password123');
    const buttons = getAllByText('Create Account');
    fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(getByText('Please enter your name.')).toBeTruthy());
  });

  // ── Dev bypass (only in local-data mode) ─────────────────────────

  it('renders the dev bypass button', () => {
    const { getByText } = render(<SignInScreen />);
    expect(getByText(/Dev: Skip auth/)).toBeTruthy();
  });

  // ── University domain gate ────────────────────────────────────────

  it('signs out and shows an error when the email domain is unsupported', async () => {
    // signInWithPassword succeeds (mock returns no error), but getCurrentUser() finds
    // no profile row (simulated logged-out local user) => unsupported university.
    (supabase.auth.signOut as jest.Mock).mockClear();
    userRepositoryLocal.simulateLogin('nonexistent-user');
    const { getByPlaceholderText, getAllByText, findByText } = render(<SignInScreen />);
    fireEvent.changeText(getByPlaceholderText('you@epfl.ch'), 'someone@unknown.edu');
    fireEvent.changeText(getByPlaceholderText('••••••••'), 'password123');
    const buttons = getAllByText('Sign In');
    fireEvent.press(buttons[buttons.length - 1]);
    await findByText(/not yet supported/i);
    expect(supabase.auth.signOut).toHaveBeenCalled();
    userRepositoryLocal.simulateLogin('user202'); // restore default for other suites
  });
});
