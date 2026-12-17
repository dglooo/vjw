import type { SceneDoc, SceneId } from '../doc'
import { sceneDb } from '../library'
import { assetBytes, type WorldAssets } from '../worldAssets'

// Share a Web Lock across live instances, drafts and both undo stacks in this tab.
// Only new models need an in-memory Blob. Persisted models stay in IndexedDB.
type Hold = { count: number; ready: ReturnType<typeof sceneDb.lease>; blob?: Blob }
const holds = new Map<string, Hold>()
const drafts = new Map<SceneId, () => void>()

export const keysOf = (doc: SceneDoc) => doc.layers.flatMap(l => l.world?.assets ?? [])

export function retain(keys: readonly string[], fresh?: WorldAssets) {
  const unique = new Set(keys)
  for (const key of unique) {
    let hold = holds.get(key)
    if (!hold) {
      hold = { count: 0, ready: sceneDb.lease(key) }
      void hold.ready.catch(e => console.warn('World model lease failed', e))
      holds.set(key, hold)
    }
    hold.count++
    hold.blob ??= fresh?.get(key)
  }
  return () => {
    for (const key of unique) {
      const hold = holds.get(key)!
      if (--hold.count) continue
      holds.delete(key)
      void hold.ready.then(release => release(), () => {})
    }
  }
}

export async function readModel(key: string) {
  const hold = holds.get(key)
  if (!hold) throw Error('No live World model. Relink the original GLB.')
  await hold.ready
  return hold.blob ? assetBytes(key, hold.blob) : sceneDb.asset(key)
}

export function trackDraft(id: SceneId, doc?: SceneDoc) {
  const keys = doc ? keysOf(doc) : []
  const release = drafts.get(id)
  if (keys.length) drafts.set(id, retain(keys))
  else drafts.delete(id)
  release?.()
}

export function draftAssets(doc: SceneDoc) {
  const blobs = new Map<string, Blob>()
  for (const key of keysOf(doc)) {
    const blob = holds.get(key)?.blob
    if (blob) blobs.set(key, blob)
  }
  return blobs
}
