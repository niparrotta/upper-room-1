import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.theupperroom.app',
  appName: 'The Upper Room',
  webDir: 'dist/public',
  server: {
    url: 'https://upperroomlearning.com',
    cleartext: false,
    androidScheme: 'https',
  },
  ios: {
    backgroundColor: '#081225',
    infoPlistValues: {
      NSContactsUsageDescription: 'The Upper Room uses your contacts to find friends who are also on the app.',
    },
  },
  plugins: {
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#081225',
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
