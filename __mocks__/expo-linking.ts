// Test mock for expo-linking.
export const parse = jest.fn((url: string) => {
  const query = url.split('?')[1] ?? '';
  const queryParams: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const [k, v] = pair.split('=');
    queryParams[decodeURIComponent(k)] = decodeURIComponent(v ?? '');
  }
  return { queryParams };
});
export const getInitialURL = jest.fn().mockResolvedValue(null);
export const addEventListener = jest.fn(() => ({ remove: jest.fn() }));
export const createURL = jest.fn((path: string) => `unievents://${path}`);
