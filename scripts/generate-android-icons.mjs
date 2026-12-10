import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const source = join(root, 'assets/rwbz-saturn.svg')
const res = join(root, 'android/app/src/main/res')
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }

for (const [density, size] of Object.entries(densities)) {
  const dir = join(res, 'mipmap-' + density)
  mkdirSync(dir, { recursive: true })
  for (const name of ['rwbz_launcher', 'rwbz_launcher_round']) {
    await sharp(source).resize(size, size, { fit: 'contain', background: '#050A12' }).png().toFile(join(dir, name + '.png'))
  }
  await sharp(source).resize(size * 2, size * 2, { fit: 'contain', background: { r: 5, g: 10, b: 18, alpha: 0 } }).png().toFile(join(dir, 'rwbz_launcher_foreground.png'))
}

const adaptiveDir = join(res, 'mipmap-anydpi-v26')
const valuesDir = join(res, 'values')
mkdirSync(adaptiveDir, { recursive: true })
mkdirSync(valuesDir, { recursive: true })

const adaptive = name => `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/rwbz_launcher_background" />
    <foreground android:drawable="@mipmap/rwbz_launcher_foreground" />
</adaptive-icon>
`
writeFileSync(join(adaptiveDir, 'rwbz_launcher.xml'), adaptive('rwbz_launcher'))
writeFileSync(join(adaptiveDir, 'rwbz_launcher_round.xml'), adaptive('rwbz_launcher_round'))
writeFileSync(join(valuesDir, 'rwbz_launcher_colors.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="rwbz_launcher_background">#050A12</color></resources>
`)

console.log('Generated uniquely named RWBZ Saturn launcher resources.')
