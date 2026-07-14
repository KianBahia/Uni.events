// Test mock for expo-auth-session — avoids native manifest lookups at import time.
export const makeRedirectUri = jest.fn(() => 'unievents://auth/callback');
