import { createElement, Fragment, useEffect } from 'react';
import { Text } from 'react-native';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();

export const useRouter = () => ({ replace: mockReplace, push: mockPush, back: mockBack });
export const useSegments = () => [];
export const useLocalSearchParams = () => ({});

// Screens set their native header's title/headerRight via <Stack.Screen options={...} />
// instead of rendering their own header — render those here so tests can still see them.
interface StackScreenOptions {
  title?: string;
  headerRight?: () => React.ReactNode;
}
export const Stack = {
  Screen: ({ options }: { options?: StackScreenOptions }) => {
    if (!options) return null;
    return createElement(
      Fragment,
      null,
      options.title ? createElement(Text, null, options.title) : null,
      options.headerRight ? options.headerRight() : null
    );
  },
};
export const router = { replace: mockReplace, push: mockPush, back: mockBack };

// In tests there is no navigation context, so simulate focus firing once on mount.
export const useFocusEffect = (callback: () => void | (() => void)) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { return callback() ?? undefined; }, []);
};

export { mockReplace, mockPush, mockBack };
