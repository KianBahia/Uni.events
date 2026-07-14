// Test mock for expo-web-browser. Defaults to a cancelled auth session; individual
// tests can override openAuthSessionAsync's resolved value as needed.
export const openAuthSessionAsync = jest.fn().mockResolvedValue({ type: 'cancel' });
export const maybeCompleteAuthSession = jest.fn();
