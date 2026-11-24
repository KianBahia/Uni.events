/**
 * R19: reset-password screen, end to end through the UI. TDD red phase.
 * Spec: docs/testing/requirements.md (R19).
 *
 * Clauses -> tests
 *   C1/C2 valid link shows the form; invalid link shows the invalid state and no form    U1, U2
 *   C3    validation error is shown on screen                                            U3
 *   C4/C7 valid submit: setSession, then updateUser, then redirect to /(tabs)            U4
 *   C6    updateUser failure is shown on screen                                          U5
 *
 * The screen reads the deep-link URL with expo-linking's useURL() (assumption A5); it is mocked here.
 */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import ResetPasswordScreen from '../../app/reset-password';
import { supabase } from '../../src/model/db/supabaseClient';
import { mockReplace } from '../../__mocks__/expo-router';

jest.mock('expo-linking', () => ({ useURL: jest.fn() }));

const mockUseURL = Linking.useURL as unknown as jest.Mock;
const mockSetSession = supabase.auth.setSession as unknown as jest.Mock;
const mockUpdateUser = supabase.auth.updateUser as unknown as jest.Mock;

const VALID_LINK =
  'uni-events://reset-password#access_token=AT123&expires_in=3600&refresh_token=RT456&token_type=bearer&type=recovery';

beforeEach(() => {
  mockUseURL.mockReturnValue(VALID_LINK);
  mockSetSession.mockReset().mockResolvedValue({ data: { session: {}, user: {} }, error: null });
  mockUpdateUser.mockReset().mockResolvedValue({ data: { user: {} }, error: null });
  mockReplace.mockClear();
});

describe('R19 ResetPasswordScreen', () => {
  it('U1 valid link: shows new and confirm password fields and the submit button', async () => {
    const { findByPlaceholderText, getByPlaceholderText, getByText } = render(<ResetPasswordScreen />);
    await findByPlaceholderText('New password');
    expect(getByPlaceholderText('Confirm new password')).toBeTruthy();
    expect(getByText('Set new password')).toBeTruthy();
  });

  it('U2 invalid link: shows the invalid-link message and no form', async () => {
    mockUseURL.mockReturnValue(null);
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
});
