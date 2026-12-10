import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const { version: packageVersion } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const version = process.env.APP_VERSION || packageVersion
const isAndroid = process.env.APP_TARGET === 'android'

export default defineConfig({
  plugins: [react()],
  base: isAndroid || process.env.VERCEL ? '/' : '/KRW/',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __IS_NATIVE_BUILD__: JSON.stringify(isAndroid),
  },
})
