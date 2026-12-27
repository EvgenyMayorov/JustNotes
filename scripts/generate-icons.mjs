// Генерация PWA-иконок из public/logo.png (без белых углов, полный квадрат).
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'public', 'logo.png')
const out = (name) => path.join(root, 'public', name)

// Внутренняя область логотипа, целиком лежащая внутри скруглённого квадрата
const crop = { left: 245, top: 200, width: 825, height: 825 }

const square = await sharp(src).extract(crop).toBuffer()

const sizes = [
  ['pwa-192x192.png', 192],
  ['pwa-512x512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-32.png', 32],
]
for (const [name, size] of sizes) {
  await sharp(square).resize(size, size).png().toFile(out(name))
  console.log('created', name)
}
