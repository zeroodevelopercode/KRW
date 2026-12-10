import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const packageInfo = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const versionName = process.env.ANDROID_VERSION_NAME || packageInfo.version
const versionCode = Number(process.env.ANDROID_VERSION_CODE || 1)
if (!Number.isInteger(versionCode) || versionCode < 1) throw new Error('ANDROID_VERSION_CODE must be a positive integer.')

const appDir = join(root, 'android/app')
const javaDir = join(appDir, 'src/main/java/com/rwbz/app')
const xmlDir = join(appDir, 'src/main/res/xml')
mkdirSync(javaDir, { recursive: true })
mkdirSync(xmlDir, { recursive: true })
copyFileSync(join(root, 'native/android/MainActivity.java'), join(javaDir, 'MainActivity.java'))
copyFileSync(join(root, 'native/android/RwbzUpdaterPlugin.java'), join(javaDir, 'RwbzUpdaterPlugin.java'))
copyFileSync(join(root, 'native/android/RwbzWireGuardPlugin.java'), join(javaDir, 'RwbzWireGuardPlugin.java'))
copyFileSync(join(root, 'native/android/file_paths.xml'), join(xmlDir, 'rwbz_file_paths.xml'))

const manifestPath = join(appDir, 'src/main/AndroidManifest.xml')
let manifest = readFileSync(manifestPath, 'utf8')
if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
  manifest = manifest.replace('<application', '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application')
}
if (!manifest.includes('com.wireguard.android.backend.GoBackend$VpnService')) {
  manifest = manifest.replace('</application>', `
        <service
            android:name="com.wireguard.android.backend.GoBackend$VpnService"
            android:permission="android.permission.BIND_VPN_SERVICE"
            android:exported="true">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
        </service>
    </application>`)
}
if (!manifest.includes('com.rwbz.app.fileprovider')) {
  manifest = manifest.replace('</application>', `
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="com.rwbz.app.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/rwbz_file_paths" />
        </provider>
    </application>`)
}
// Bind Android directly to uniquely named RWBZ resources, avoiding any scaffold/Vite defaults.
const appStart = manifest.indexOf('<application')
if (appStart < 0) throw new Error('Could not locate Android application manifest element.')
const appEnd = manifest.indexOf('>', appStart)
if (appEnd < 0) throw new Error('Could not parse Android application manifest element.')
let appTag = manifest.slice(appStart, appEnd + 1)
const setAttribute = (tag, name, value) => {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp('\\s' + escaped + '="[^"]*"')
  return pattern.test(tag) ? tag.replace(pattern, ' ' + name + '="' + value + '"') : tag.slice(0, -1) + ' ' + name + '="' + value + '">'
}
appTag = setAttribute(appTag, 'android:icon', '@mipmap/rwbz_launcher')
appTag = setAttribute(appTag, 'android:roundIcon', '@mipmap/rwbz_launcher_round')
manifest = manifest.slice(0, appStart) + appTag + manifest.slice(appEnd + 1)
if (!manifest.includes('android:icon="@mipmap/rwbz_launcher"') || !manifest.includes('android:roundIcon="@mipmap/rwbz_launcher_round"')) {
  throw new Error('RWBZ Saturn launcher icon references were not applied.')
}
writeFileSync(manifestPath, manifest)

const gradlePath = join(appDir, 'build.gradle')
let gradle = readFileSync(gradlePath, 'utf8')
gradle = gradle.replace(/versionCode\s+\d+/, 'versionCode ' + versionCode)
gradle = gradle.replace(/versionName\s+['"][^'"]+['"]/, 'versionName "' + versionName + '"')
if (!gradle.includes('signingConfigs {')) {
  gradle = gradle.replace('    buildTypes {', `    signingConfigs {
        release {
            storeFile file(System.getenv('RWBZ_KEYSTORE_PATH'))
            storePassword System.getenv('RWBZ_KEYSTORE_PASSWORD')
            keyAlias System.getenv('RWBZ_KEY_ALIAS')
            keyPassword System.getenv('RWBZ_KEY_PASSWORD')
        }
    }

    buildTypes {`)
  const buildTypesIndex = gradle.indexOf('    buildTypes {')
  const releaseIndex = gradle.indexOf('        release {', buildTypesIndex)
  if (buildTypesIndex < 0 || releaseIndex < 0) throw new Error('Could not locate Android release build type.')
  gradle = gradle.slice(0, releaseIndex) + gradle.slice(releaseIndex).replace('        release {', '        release {\n            signingConfig signingConfigs.release')
}
writeFileSync(gradlePath, gradle)

if (!gradle.includes('com.wireguard.android:tunnel:')) {
  gradle += `
android {
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
        coreLibraryDesugaringEnabled true
    }
}

dependencies {
    implementation 'com.wireguard.android:tunnel:1.0.20260102'
    coreLibraryDesugaring 'com.android.tools:desugar_jdk_libs:2.0.3'
}
`
  writeFileSync(gradlePath, gradle)
}

// The native Google sign-in plugin uses AndroidX Browser 1.9.0.
// Browser 1.9.0 requires AGP 8.9.1+ and compileSdk 36.
// Capacitor 7 stores compileSdkVersion in android/variables.gradle,
// while the Android Gradle Plugin version lives in android/build.gradle.
const variablesPath = join(root, 'android/variables.gradle')
let variablesGradle = readFileSync(variablesPath, 'utf8')
if (!/compileSdkVersion\s*=\s*\d+/.test(variablesGradle)) {
  throw new Error('Could not locate compileSdkVersion in android/variables.gradle')
}
variablesGradle = variablesGradle.replace(/compileSdkVersion\s*=\s*\d+/, 'compileSdkVersion = 36')
writeFileSync(variablesPath, variablesGradle)

const rootExtPath = join(root, 'android/build.gradle')
let rootExtGradle = readFileSync(rootExtPath, 'utf8')
if (!/com\.android\.tools\.build:gradle:[0-9.]+/.test(rootExtGradle)) {
  throw new Error('Could not locate Android Gradle Plugin version in android/build.gradle')
}
rootExtGradle = rootExtGradle.replace(/com\.android\.tools\.build:gradle:[0-9.]+/, 'com.android.tools.build:gradle:8.9.1')
writeFileSync(rootExtPath, rootExtGradle)

// Capacitor's browser helper currently pins AndroidX Browser 1.4.0,
// while the native Google sign-in plugin requires 1.9.0.
// Force one compatible version across Android compile/runtime classpaths.
const rootGradlePath = join(root, 'android/build.gradle')
let rootGradle = readFileSync(rootGradlePath, 'utf8')
const browserResolution = `
subprojects {
    configurations.configureEach {
        resolutionStrategy.force 'androidx.browser:browser:1.9.0'
    }
}
`
if (!rootGradle.includes("androidx.browser:browser:1.9.0")) {
  rootGradle += String.fromCharCode(10) + browserResolution
  writeFileSync(rootGradlePath, rootGradle)
}

console.log('Prepared RWBZ Android ' + versionName + ' (' + versionCode + ')')
