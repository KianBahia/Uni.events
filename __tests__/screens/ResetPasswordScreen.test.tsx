/**
 * R19: reset-password screen, end to end through the UI. TDD red phase.
 * Spec: docs/testing/requirements.md (R19).
 *
 * Clauses -> tests
 *   C1/C2 valid link shows the form; invalid link shows the invalid state and no form    U1, U2
 *   C1    link state follows the route params (link opened while the app is running)    U6
 *   C3    validation error is shown on screen                                            U3
 *   C4/C7 valid submit: setSession, then updateUser, then redirect to /(tabs)            U4
 *   C6    updateUser failure is shown on screen                                          U5
 *   C10   invalid link offers "Back to sign in" -> /sign-in; not offered on a valid link U7, U8
 *
 * Link source (assumption A5, corrected): the screen reads the deep link from Expo Router's
 * route params. Expo Router puts the URL fragment under params['#'] and query values under their
 * own keys. An earlier version of this file mocked expo-linking's useURL(). That hook starts as
 * null and only ever reads the launch URL, so it misses a link opened while the app is already
 * running, which U6 now pins.
 */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import ResetPasswordScreen from '../../app/reset-password';
import { supabase } from '../../src/model/db/supabaseClient';
import { mockReplace } from '../../__mocks__/expo-router';

const mockSetSession = supabase.auth.setSession as unknown as jest.Mock;
const mockUpdateUser = supabase.auth.updateUser as unknown as jest.Mock;

// Route params Expo Router produces for the Supabase implicit-flow recovery link (A1, A5)
const VALID_PARAMS = {
  '#': 'access_token=AT123&expires_in=3600&refresh_token=RT456&token_type=bearer&type=recovery',
};

let mockParams: jest.SpyInstance;

beforeEach(() => {
  mockParams = jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue(VALID_PARAMS);
  mockSetSession.mockReset().mockResolvedValue({ data: { session: {}, user: {} }, error: null });
  mockUpdateUser.mockReset().mockResolvedValue({ data: { user: {} }, error: null });
  mockReplace.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('R19 ResetPasswordScreen', () => {
  it('U1 valid link: shows new and confirm password fields and the submit button', async () => {
    const { findByPlaceholderText, getByPlaceholderText, getByText } = render(<ResetPasswordScreen />);
    await findByPlaceholderText('New password');
    expect(getByPlaceholderText('Confirm new password')).toBeTruthy();
    expect(getByText('Set new password')).toBeTruthy();
  });

  it('U2 invalid link (no recovery params): shows the invalid-link message and no form', async () => {
    mockParams.mockReturnValue({});
    const { findByText, queryByPlaceholderText } = render(<ResetPasswordScreen />);
    await findByText('This reset link is invalid or has expired.');
    expect(queryByPlaceholderText('New password')).toBeNull();
  });

  it('U3 mismatching passwords: shows the mismatch error and calls nothing', async () => {
    const { findByPlaceholderText, getByPlaceholderText, getByText, findByText } = render(
      <ResetPasswordScreen />
    );
    fireEvent.changeText(await findByPlaceholderText('New password'), 'abcdef');
    fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'abcdeg');
    fireEvent.press(getByText('Set new password'));
    await findByText('Passwords do not match.');
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('U4 valid submit: session from the link, password updated, redirected to tabs', async () => {
    const { findByPlaceholderText, getByPlaceholderText, getByText } = render(<ResetPasswordScreen />);
    fireEvent.changeText(await findByPlaceholderText('New password'), 'abcdef');
    fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'abcdef');
    fireEvent.press(getByText('Set new password'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)'));
    expect(mockSetSession).toHaveBeenCalledWith({ access_token: 'AT123', refresh_token: 'RT456' });
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'abcdef' });
  });

  it('U5 update fails: the error is shown and the user stays on the screen', async () => {
    mockUpdateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'New password should be different from the old password.' },
    });
    const { findByPlaceholderText, getByPlaceholderText, getByText, findByText } = render(
      <ResetPasswordScreen />
    );
    fireEvent.changeText(await findByPlaceholderText('New password'), 'abcdef');
    fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'abcdef');
    fireEvent.press(getByText('Set new password'));
    await findByText('New password should be different from the old password.');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('U6 link opened while the app is running: the route params arrive after mount and the form appears', async () => {
    mockParams.mockReturnValue({});
    const { findByText, findByPlaceholderText, queryByText, rerender } = render(<ResetPasswordScreen />);
    await findByText('This reset link is invalid or has expired.');

    mockParams.mockReturnValue(VALID_PARAMS);
    rerender(<ResetPasswordScreen />);
    await findByPlaceholderText('New password');
    expect(queryByText('This reset link is invalid or has expired.')).toBeNull();
  });

  // ── C10: a way out of the invalid-link state (the auth gate exempts this route, C9) ──

  it('U7 invalid link: "Back to sign in" navigates to the sign-in screen', async () => {
    mockParams.mockReturnValue({});
    const { findByText, getByText } = render(<ResetPasswordScreen />);
    await findByText('This reset link is invalid or has expired.');
    fireEvent.press(getByText('Back to sign in'));
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('U8 valid link: "Back to sign in" is not offered', async () => {
    const { findByPlaceholderText, queryByText } = render(<ResetPasswordScreen />);
    await findByPlaceholderText('New password');
    expect(queryByText('Back to sign in')).toBeNull();
  });
});
