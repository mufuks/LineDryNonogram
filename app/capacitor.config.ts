import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mufuks.linedry',
  appName: 'Line Dry',
  webDir: 'dist',
  backgroundColor: '#efe9dd',
  android: {
    backgroundColor: '#efe9dd',
    allowMixedContent: false,
    captureInput: true,
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      launchFadeOutDuration: 220,
      backgroundColor: '#efe9dd',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: '#efe9dd',
      style: 'LIGHT',
    },
  },
};

export default config;
