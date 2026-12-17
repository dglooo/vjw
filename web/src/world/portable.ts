/// <reference lib="esnext.typedarrays" />
import { parseLibrary, type SceneDoc } from '../doc'
import { MAX } from '../three/worldAsset'
import { validateAssets, worldKeys, type WorldAssets } from '../worldAssets'

export const FILE_MAX = 128 * 1024 * 1024
export function checkSize(bytes: number) {
  if (bytes > FILE_MAX) throw Error('File exceeds 128 MiB. Split the library into smaller files.')
}

export interface Bundle { scenes: SceneDoc[]; blobs: WorldAssets }
export interface Imported extends Bundle { multi: boolean }

// Base64 adds four characters per three bytes. Count unique assets only.
export const encodedLength = (bytes: number) => 4 * Math.ceil(bytes / 3)

// Node 20 and older browsers lack the typed array base64 methods.
function base64(bytes: Uint8Array) {
  if (bytes.toBase64) return bytes.toBase64()
  let binary = ''
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(binary)
}

async function encode({ scenes, blobs }: Bundle) {
  const keys = worldKeys(scenes)
  let size = 0
  for (const key of keys) {
    size += encodedLength(blobs.get(key)?.size ?? 0)
    checkSize(size)
  }
  await validateAssets(scenes, keys, key => blobs.get(key))
  const worldAssets: [string, string][] = []
  for (const key of keys) {
    const bytes = new Uint8Array(await blobs.get(key)!.arrayBuffer())
    worldAssets.push([key, base64(bytes)])
  }
  const file = new Blob([JSON.stringify({ v: 1, scenes, worldAssets })], { type: 'application/json' })
  checkSize(file.size)
  return file
}

async function decode(file: Blob): Promise<Imported> {
  checkSize(file.size)
  const x = JSON.parse(await file.text())
  const scenes = parseLibrary(x)
  const multi = 'scenes' in x
  const keys = worldKeys(scenes)
  const blobs = new Map<string, Blob>()
  if ('worldAssets' in x) {
    if (!multi || !Array.isArray(x.worldAssets)) throw Error('Invalid World bundle. Export it again.')
    let total = 0
    for (const row of x.worldAssets) {
      if (!Array.isArray(row) || row.length !== 2) throw Error('Invalid World asset entry.')
      const [key, data] = row
      if (!keys.has(key) || blobs.has(key)) throw Error('Unexpected or duplicate World asset.')
      if (typeof data !== 'string' || data.length > encodedLength(MAX)) throw Error('Invalid World model. Use a GLB up to 8 MiB.')
      const bytes = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(data, { lastChunkHandling: 'strict' })
        : Uint8Array.from(atob(data), c => c.charCodeAt(0))
      if (bytes.length > MAX) throw Error('World model exceeds 8 MiB. Reduce the model size.')
      total += bytes.length
      checkSize(encodedLength(total))
      blobs.set(key, new Blob([bytes], { type: 'model/gltf-binary' }))
    }
  }
  // A bundle must stand alone, even if a missing key already exists locally.
  await validateAssets(scenes, keys, key => blobs.get(key))
  return { scenes, multi, blobs }
}

export function codec(input: Blob | Bundle) {
  return input instanceof Blob ? decode(input) : encode(input)
}
