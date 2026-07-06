import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import ChangePasswordScreen from '../../app/settings/change-password';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

describe('ChangePasswordScreen', () => {
  it('renders old, new, and confirm password fields', () => {
    const { getByText } = render(<ChangePasswordScreen />);
    expect(getByText('Old password')).toBeTruthy();
    expect(getByText('New password')).toBeTruthy();
    expect(getByText('Confirm password')).toBeTruthy();
  });

  it('renders a Save button', () => {
    const { getByText } = render(<ChangePasswordScreen />);
    expect(getByText('Save')).toBeTruthy();
  });

  it('lets the user type into each password field', () => {
    const { getAllByPlaceholderText } = render(<ChangePasswordScreen />);
    const [oldInput, newInput, confirmInput] = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(oldInput, 'oldpass');
    fireEvent.changeText(newInput, 'newpass123');
    fireEvent.changeText(confirmInput, 'newpass123');
    expect(oldInput.props.value).toBe('oldpass');
    expect(newInput.props.value).toBe('newpass123');
    expect(confirmInput.props.value).toBe('newpass123');
  });
});
