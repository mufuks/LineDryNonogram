import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cervocraft.linedry',
  appName: 'Line Dry',
  webDir: 'dist',
  backgroundColor: '#efe9dd',
  android: {
    backgroundColor: '#efe9dd',
    allowMixedContent: false,
    captureInput: true,
  },
  ios: {
    backgroundColor: '#efe9dd',
    contentInset: 'never',
    scrollEnabled: false,
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
    zoomEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      launchFadeOutDuration: 150,
      backgroundColor: '#efe9dd',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: '#efe9dd',
      style: 'LIGHT',
    },
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
      hidden: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_linedry',
      iconColor: '#C86B45',
    },
  },
};

export default config;
