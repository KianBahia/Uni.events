/**
 * R17 (a)-(c): the theme choice persists and "system" works.
 *   (a) choosing light, dark or system writes it to AsyncStorage ('@uni-events_theme'), and a fresh store
 *       (a restart) restores it with loadPreference(); an invalid stored value is ignored;
 *   (b) with "system", useIsDark follows the OS scheme (useColorScheme) when it changes; explicit light/dark
 *       ignore the OS;
 *   (c) the user can choose all three from the UI (Settings). Expect red: Settings has a light/dark Switch
 *       only (app/settings/index.tsx:105, setPreference(v ? 'dark' : 'light')).
 * AsyncStorage is the project's in-memory mock (__mocks__/@react-native-async-storage/async-storage.ts).
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

jest.mock('../../src/model/notifications/pushTokens', () => ({
  savePushToken: jest.fn().mockResolvedValue({ success: true }),
  removePushToken: jest.fn().mockResolvedValue({ success: true }),
}));

const KEY = '@uni-events_theme';
type Store = typeof import('../../src/model/store/themeStore');

describe('R17 (a) the theme choice persists across a restart', () => {
  // A "restart" = the store's in-memory state goes back to its initial value while storage keeps its
  // contents. (A first version used jest.isolateModules, which also gave the store a fresh copy of the
  // AsyncStorage mock with its own empty map, so it could never read what was written: a harness bug,
  // corrected after run 1; see docs/testing/evidence/r16-r18-red.txt.)
  const { useThemeStore } = require('../../src/model/store/themeStore') as Store;
  const restart = () => useThemeStore.setState({ preference: 'system' });
  beforeEach(async () => { await AsyncStorage.clear(); restart(); });

  it.each(['light', 'dark', 'system'] as const)('choosing %s writes it to storage, and a fresh store restores it', async (choice) => {
    if (choice === 'system') useThemeStore.getState().setPreference('dark'); // so restoring "system" is a real change
    useThemeStore.getState().setPreference(choice);
    await Promise.resolve();
    expect(await AsyncStorage.getItem(KEY)).toBe(choice);

    useThemeStore.setState({ preference: choice === 'dark' ? 'light' : 'dark' }); // in-memory state lost
    await useThemeStore.getState().loadPreference();
    expect(useThemeStore.getState().preference).toBe(choice);
  });

  it('an invalid stored value is ignored (stays on the current value)', async () => {
    await AsyncStorage.setItem(KEY, 'purple');
    restart();
    await useThemeStore.getState().loadPreference();
    expect(useThemeStore.getState().preference).toBe('system');
  });
});

describe('R17 (b) "system" follows the OS colour scheme', () => {
  const { useThemeStore } = require('../../src/model/store/themeStore') as Store;
  const { useIsDark } = require('../../src/ui/theme/useThemeColors') as typeof import('../../src/ui/theme/useThemeColors');
  let scheme: 'light' | 'dark' = 'light';
  beforeEach(() => { jest.spyOn(ReactNative, 'useColorScheme').mockImplementation(() => scheme); });
  afterEach(() => { jest.restoreAllMocks(); act(() => useThemeStore.getState().setPreference('system')); });

  it('with "system", the theme switches when the OS scheme changes', () => {
    act(() => useThemeStore.getState().setPreference('system'));
    scheme = 'light';
    const { result, rerender } = renderHook(() => useIsDark());
    expect(result.current).toBe(false);
    scheme = 'dark';
    rerender({});
    expect(result.current).toBe(true);
  });

  it.each([['light', false], ['dark', true]] as const)('an explicit %s choice ignores the OS scheme', (choice, expected) => {
    act(() => useThemeStore.getState().setPreference(choice));
    for (const os of ['light', 'dark'] as const) {
      scheme = os;
      const { result, unmount } = renderHook(() => useIsDark());
      expect(result.current).toBe(expected);
      unmount();
    }
  });
});

describe('R17 (c) all three choices are offered in Settings', () => {
  // finding 39: Settings has a light/dark switch only, no "System" option
  it.failing('Settings offers a "System" theme option that sets the preference to "system"', () => {
    const { useThemeStore } = require('../../src/model/store/themeStore') as Store;
    const SettingsScreen = require('../../app/settings/index').default;
    act(() => useThemeStore.getState().setPreference('dark'));
    const { queryAllByText } = render(<SettingsScreen />);
    const systemOption = queryAllByText(/^(system|system default|automatic|use device setting)$/i);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: 'settings-theme-options', systemOptionsFound: systemOption.length })}`);
    expect(systemOption.length).toBeGreaterThan(0);
    act(() => { (systemOption[0].props.onPress ?? (() => undefined))(); });
    expect(useThemeStore.getState().preference).toBe('system');
  });
});
