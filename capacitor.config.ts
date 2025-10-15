import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.app',
  appName: 'HealthMitrai',
  webDir: 'build',
  server: {
    allowNavigation: ["healthmitrai.netlify.app"],
    cleartext: true
  }
};

export default config;
