// Silence known non-critical Expo warnings in test output
const originalWarn = console.warn.bind(console);
jest.spyOn(console, 'warn').mockImplementation((msg, ...args) => {
  if (typeof msg === 'string' && (msg.includes('expo-') || msg.includes('NativeEventEmitter'))) return;
  originalWarn(msg, ...args);
});
