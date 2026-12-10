import { Capacitor } from '@capacitor/core'
import { SocialLogin } from '@capgo/capacitor-social-login'

const GOOGLE_WEB_CLIENT_ID = '234484894367-dlsiqj9ekro7ebs1emrbh267foe70jhi.apps.googleusercontent.com'

let initialization

export function initializeNativeGoogleLogin() {
  if (!Capacitor.isNativePlatform()) return Promise.resolve()
  if (!initialization) {
    initialization = SocialLogin.initialize({
      google: {
        webClientId: GOOGLE_WEB_CLIENT_ID,
        mode: 'online',
      },
    })
  }
  return initialization
}

export async function getNativeGoogleIdToken() {
  await initializeNativeGoogleLogin()
  const response = await SocialLogin.login({
    provider: 'google',
    options: {
      scopes: ['email', 'profile'],
      style: 'bottom',
      filterByAuthorizedAccounts: false,
    },
  })

  const result = response?.result
  if (result?.responseType !== 'online' || !result?.idToken) {
    throw new Error('Google tidak mengembalikan ID token. Periksa konfigurasi OAuth Android.')
  }
  return result.idToken
}
