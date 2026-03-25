import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.theupperroom.app',
  appName: 'The Upper Room',
  webDir: 'dist/public',
  server: {
    url: 'https://upperroomlearning.com',
    cleartext: false,
    androidScheme: 'https',
    allowNavigation: ['*.replit.com', 'replit.com'],
  },
  plugins: {
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#0f172a',
      overlaysWebView: false,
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
