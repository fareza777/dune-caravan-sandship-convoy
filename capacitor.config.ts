import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.f7developer.dunecaravan',
  appName: 'Dune Caravan',
  webDir: 'dist',
  backgroundColor: '#07060C',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
