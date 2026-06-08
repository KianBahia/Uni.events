export const MediaType = { Images: 'images', Videos: 'videos', All: 'all' };
export const launchImageLibraryAsync = jest.fn().mockResolvedValue({ canceled: true, assets: [] });
export const launchCameraAsync = jest.fn().mockResolvedValue({ canceled: true, assets: [] });
export const requestMediaLibraryPermissionsAsync = jest.fn().mockResolvedValue({ granted: true, status: 'granted' });
export const requestCameraPermissionsAsync = jest.fn().mockResolvedValue({ granted: true, status: 'granted' });
