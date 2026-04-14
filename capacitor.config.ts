import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nicolaparrotta.upperroom',
  appName: 'Upper Room Learning',
  webDir: 'dist/public',
  server: {
    url: 'https://upperroomlearning.com',
    cleartext: false,
    androidScheme: 'https',
  },
  ios: {
    backgroundColor: '#0c1528',
    infoPlistValues: {
      NSContactsUsageDescription: 'The Upper Room uses your contacts to find friends who are also on the app.',
    },
  },
  plugins: {
    StatusBar: {
      style: 'LIGHT',
      overlaysWebView: true,
    },
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#0f172a',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
