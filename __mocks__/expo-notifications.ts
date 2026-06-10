export const AndroidImportance = { HIGH: 4, MAX: 5, DEFAULT: 3 };

export const setNotificationHandler = jest.fn();
export const setNotificationChannelAsync = jest.fn().mockResolvedValue(null);
export const getPermissionsAsync = jest.fn().mockResolvedValue({ status: 'granted' });
export const requestPermissionsAsync = jest.fn().mockResolvedValue({ status: 'granted' });
export const getExpoPushTokenAsync = jest.fn().mockResolvedValue({ data: 'ExponentPushToken[test-token]' });
export const addNotificationReceivedListener = jest.fn().mockReturnValue({ remove: jest.fn() });
export const addNotificationResponseReceivedListener = jest.fn().mockReturnValue({ remove: jest.fn() });
export const getLastNotificationResponseAsync = jest.fn().mockResolvedValue(null);
export const scheduleNotificationAsync = jest.fn().mockResolvedValue('notification-id');
export const cancelAllScheduledNotificationsAsync = jest.fn().mockResolvedValue(null);
export const dismissAllNotificationsAsync = jest.fn().mockResolvedValue(null);
export const setBadgeCountAsync = jest.fn().mockResolvedValue(true);
