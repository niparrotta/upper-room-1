import { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.nicolaparrotta.upperroom",
  appName: "Upper Room Learning",
  webDir: "dist/public",
  server: {
    url: "https://upperroomlearning.com",
    cleartext: false,
    androidScheme: "https",
  },
  ios: {
    backgroundColor: "#0c1528",
    infoPlistValues: {
      NSContactsUsageDescription:
        "Upper Room Learning uses your contacts to find friends who are also on the app.",
      NSPhotoLibraryUsageDescription:
        "Upper Room Learning needs photo access so you can choose a profile picture.",
      NSPhotoLibraryAddUsageDescription:
        "Upper Room Learning may save images you choose to your photo library when you allow it.",
      NSPhotoLibraryLimitedUsageDescription:
        "Upper Room Learning uses the photos you select to set your profile picture.",
      NSCameraUsageDescription:
        "Upper Room Learning needs camera access if you take a new photo for your profile.",
    },
  },
  plugins: {
    StatusBar: {
      style: "LIGHT",
      overlaysWebView: true,
    },
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: "#0f172a",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
