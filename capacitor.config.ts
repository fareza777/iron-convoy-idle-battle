import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.f7developer.ironconvoy',
  appName: 'Iron Convoy: Idle Battle',
  webDir: 'dist',
  android: {
    backgroundColor: '#07060C',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#F4EFE6'
    }
  }
};

export default config;
