export const EncodingType = { Base64: 'base64', UTF8: 'utf8' };
export const readAsStringAsync = jest.fn().mockResolvedValue('bW9ja2Jhc2U2NA=='); // "mockbase64"
export const writeAsStringAsync = jest.fn().mockResolvedValue(undefined);
export const deleteAsync = jest.fn().mockResolvedValue(undefined);
export const getInfoAsync = jest.fn().mockResolvedValue({ exists: true, size: 1024 });
export const documentDirectory = 'file:///mock/';
export const cacheDirectory = 'file:///mock/cache/';
