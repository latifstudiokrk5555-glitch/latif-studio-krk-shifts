import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.latifstudio.krk.shifts',
  appName: 'LATIF STUDIO KRK SHIFTS',
  webDir: 'dist',
  backgroundColor: '#0f1c38',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      backgroundColor: '#0f1c38',
    },
  },
};

export default config;
