const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();

export const useRouter = () => ({ replace: mockReplace, push: mockPush, back: mockBack });
export const useSegments = () => [];
export const useLocalSearchParams = () => ({});
export const Stack = { Screen: () => null };
export const router = { replace: mockReplace, push: mockPush, back: mockBack };

export { mockReplace, mockPush, mockBack };
