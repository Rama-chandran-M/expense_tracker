import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.expensepulse.app',
  appName: 'ExpensePulse',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorPasskey: {
      // Set origin to your hosted HTTPS frontend domain (and host
      // /.well-known/assetlinks.json there) for native Android Passkeys:
      // origin: 'https://your-frontend-domain.com',
      // domains: ['your-frontend-domain.com'],
      autoShim: true,
    },
  },
};

export default config;
