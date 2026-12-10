import { Capacitor, registerPlugin } from '@capacitor/core'

export const isNativeRwbz = Capacitor.isNativePlatform()
export const RwbzUpdater = registerPlugin('RwbzUpdater')
export const RwbzWireGuard = registerPlugin('RwbzWireGuard')
