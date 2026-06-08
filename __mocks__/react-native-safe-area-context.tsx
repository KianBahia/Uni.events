import React from 'react';

export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
export const SafeAreaProvider = ({ children }: any) => children;
export const SafeAreaView = ({ children, style }: any) => (
  <>{children}</>
);
export const useSafeAreaFrame = () => ({ x: 0, y: 0, width: 375, height: 812 });
