// Initialise i18next so screens using useTranslation()/t() render real copy in tests
// (same side-effect import the app does in app/_layout.tsx).
import './src/i18n';

// Silence known non-critical Expo warnings in test output
const originalWarn = console.warn.bind(console);
jest.spyOn(console, 'warn').mockImplementation((msg, ...args) => {
  if (typeof msg === 'string' && (msg.includes('expo-') || msg.includes('NativeEventEmitter'))) return;
  originalWarn(msg, ...args);
});
