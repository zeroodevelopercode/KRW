import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const source = join(root, 'assets/rwbz-saturn.svg')
const androidRes = join(root, 'android/app/src/main/res')
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }

for (const [density, size] of Object.entries(densities)) {
  const dir = join(androidRes, 'mipmap-' + density)
  mkdirSync(dir, { recursive: true })
  await sharp(source).resize(size, size, { fit: 'cover' }).png().toFile(join(dir, 'ic_launcher.png'))
  await sharp(source).resize(size, size, { fit: 'cover' }).png().toFile(join(dir, 'ic_launcher_round.png'))
}

const adaptiveDir = join(androidRes, 'mipmap-anydpi-v26')
const valuesDir = join(androidRes, 'values')
mkdirSync(adaptiveDir, { recursive: true })
mkdirSync(valuesDir, { recursive: true })

await sharp(source).resize(432, 432, { fit: 'cover' }).png()
  .toFile(join(androidRes, 'mipmap-xxxhdpi', 'ic_launcher_foreground.png'))

const adaptiveIcon = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/rwbz_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`
writeFileSync(join(adaptiveDir, 'ic_launcher.xml'), adaptiveIcon)
writeFileSync(join(adaptiveDir, 'ic_launcher_round.xml'), adaptiveIcon)
writeFileSync(join(valuesDir, 'rwbz_launcher_colors.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="rwbz_launcher_background">#050A12</color>
</resources>
`)

console.log('Generated Saturn launcher icons (legacy + adaptive) from SVG source.')
