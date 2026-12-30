import { createTexture } from 'twgl.js'
import { gl } from '../gl/engine'

// Read the dimensions before allocating a decoded bitmap. Walk headers, never EXIF thumbnails.
function dimensions(b: DataView, mime: string) {
  const u32 = (p: number) => b.getUint32(p)
  if (mime === 'image/png' && u32(0) === 0x89504e47 && u32(4) === 0x0d0a1a0a && u32(8) === 13 && u32(12) === 0x49484452) {
    for (let p = 33; p + 12 <= b.byteLength; p += u32(p) + 12) {
      if (u32(p + 4) === 0x6163544c) return // acTL, animated PNG
      if (u32(p + 4) === 0x49444154) return [u32(16), u32(20)] // IDAT
    }
  }
  if (mime === 'image/jpeg' && b.getUint16(0) === 0xffd8) {
    for (let p = 2; p + 4 <= b.byteLength && b.getUint8(p++) === 255;) {
      while (b.getUint8(p) === 255) p++
      const tag = b.getUint8(p++), n = b.getUint16(p)
      if (n < 2 || p + n > b.byteLength || tag === 0xda || tag === 0xd9) return
      if (tag === 0xc0 || tag === 0xc1 || tag === 0xc2) return [b.getUint16(p + 5), b.getUint16(p + 3)]
      p += n
    }
  }
  if (mime === 'image/webp' && u32(0) === 0x52494646 && u32(8) === 0x57454250) {
    const tag = u32(12)
    if (tag === 0x56503820) return [b.getUint16(26, true) & 16383, b.getUint16(28, true) & 16383] // VP8
    if (tag === 0x5650384c) { // VP8L
      const n = b.getUint32(21, true)
      return [(n & 16383) + 1, ((n >>> 14) & 16383) + 1]
    }
    if (tag === 0x56503858 && !(b.getUint8(20) & 2)) { // VP8X, no animation
      const size = (p: number) => b.getUint16(p, true) + 65536 * b.getUint8(p + 2) + 1
      return [size(24), size(27)]
    }
  }
}

export async function readStill(file: File, current: () => boolean) {
  if (file.size > 16 * 1024 * 1024) return 'Размер файла не должен превышать 16 МБ.'
  let bitmap: ImageBitmap | undefined
  try {
    const size = dimensions(new DataView(await file.arrayBuffer()), file.type)
    if (!size) return 'Выберите PNG, JPEG или WebP без анимации.'
    const [w, h] = size
    if (!w || !h || Math.max(w, h) > 8192 || w * h > 25e6) return 'Допустимо до 25 Мп и 8192 пикселей по каждой стороне.'
    if (!current()) return
    const options = { imageOrientation: 'from-image', premultiplyAlpha: 'premultiply' } as const
    bitmap = await createImageBitmap(file, options)
    if (!current()) return
    // Scale the oriented dimensions, including portrait JPEGs stored as landscape.
    const scale = 2048 / Math.max(bitmap.width, bitmap.height)
    if (scale < 1) {
      const resizeWidth = Math.max(1, Math.round(bitmap.width * scale))
      const resizeHeight = Math.max(1, Math.round(bitmap.height * scale))
      const small = await createImageBitmap(bitmap, { ...options, resizeWidth, resizeHeight })
      bitmap.close()
      bitmap = small
    }
    if (!current() || gl.isContextLost()) return
    const tex = createTexture(gl, { src: bitmap, minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, auto: false })
    if (!tex || gl.getError() !== gl.NO_ERROR || gl.isContextLost()) {
      gl.deleteTexture(tex)
      return 'Не удалось загрузить фон в видеопамять.'
    }
    return tex
  } catch {
    return 'Не удалось открыть картинку. Проверьте файл.'
  } finally {
    bitmap?.close()
  }
}
