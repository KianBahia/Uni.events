import { useEffect } from 'react';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();

export const useRouter = () => ({ replace: mockReplace, push: mockPush, back: mockBack });
export const useSegments = () => [];
export const useLocalSearchParams = () => ({});
export const Stack = { Screen: () => null };
export const router = { replace: mockReplace, push: mockPush, back: mockBack };

// In tests there is no navigation context, so simulate focus firing once on mount.
export const useFocusEffect = (callback: () => void | (() => void)) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { return callback() ?? undefined; }, []);
};

export { mockReplace, mockPush, mockBack };
