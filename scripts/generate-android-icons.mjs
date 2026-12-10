import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const svg = join(root, 'assets/rwbz-saturn.svg')
const androidRes = join(root, 'android/app/src/main/res')
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }
for (const [density, size] of Object.entries(densities)) {
  const dir = join(androidRes, 'mipmap-' + density)
  mkdirSync(dir, { recursive: true })
  await sharp(svg).resize(size, size).png().toFile(join(dir, 'ic_launcher.png'))
  await sharp(svg).resize(size, size).png().toFile(join(dir, 'ic_launcher_round.png'))
}
const adaptiveDir = join(androidRes, 'mipmap-xxxhdpi')
await sharp(svg).resize(432, 432, { fit: 'contain' }).png().toFile(join(adaptiveDir, 'ic_launcher_foreground.png'))
console.log('Generated RWBZ Saturn launcher icons.')
