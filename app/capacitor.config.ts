import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.linedry.nonogram',
  appName: 'Line Dry',
  webDir: 'dist',
  backgroundColor: '#efe9dd',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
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
