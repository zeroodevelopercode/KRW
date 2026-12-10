import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.rwbz.app',
  appName: 'RWBZ',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    backgroundColor: '#080c13',
    allowMixedContent: false,
  },
}

export default config
