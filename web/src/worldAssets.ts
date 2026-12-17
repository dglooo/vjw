import type { SceneDoc } from './doc'
import { inspectModel, checkCost, MAX, readAsset } from './three/worldAsset'
import { parseWorld } from './world/spec'

export type WorldAssets = ReadonlyMap<string, Blob>

export function worldKeys(docs: readonly SceneDoc[]) {
  const keys = new Set<string>()
  for (const doc of docs) {
    for (const layer of doc.layers) {
      const { world } = layer
      if (layer.gen.ref !== 'native/world' && world === undefined) continue
      for (const key of parseWorld(world).assets) keys.add(key)
    }
  }
  return keys
}

const missing = (key: string) => Error(`World model ${key} is missing. Relink the original GLB.`)

async function modelDigest(bytes: ArrayBuffer) {
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

/** Snapshot the file once. The path on disk can change while a draft or undo step holds it. */
export async function localModel(file: File, expected?: string) {
  const bytes = await readAsset(file)
  const digest = await modelDigest(bytes)
  if (expected && digest !== expected) {
    throw Error(`${file.name} does not match ${expected}. Relink the original GLB or use Replace.`)
  }
  return { digest, blob: new Blob([bytes]) }
}

async function verified(key: string, blob: unknown, name = key) {
  if (!(blob instanceof Blob)) throw missing(key)
  if (blob.size > MAX) throw Error(`World model ${key} exceeds 8 MiB. Relink the original GLB.`)
  const bytes = await blob.arrayBuffer()
  const digest = await modelDigest(bytes)
  if (digest !== key) throw Error(`World model ${key} has a different SHA-256 digest. Relink the original GLB.`)
  return { bytes, model: inspectModel(bytes, name) }
}

export async function assetBytes(key: string, blob: unknown, name?: string) {
  return (await verified(key, blob, name)).bytes
}

export async function validateAssets(docs: readonly SceneDoc[], keys: Set<string>, read: (key: string) => Blob | undefined | Promise<Blob | undefined>) {
  const models = new Map<string, ReturnType<typeof inspectModel>>()
  for (const key of keys) models.set(key, (await verified(key, await read(key))).model)
  for (const doc of docs) for (const { world } of doc.layers) {
    if (!world) continue
    for (const { digest, clip } of world.instances) {
      if (clip !== undefined && clip >= models.get(digest)!.clips) throw Error('Unknown animation. Select a clip from this model.')
    }
    const [a, b] = world.instances
    if (b) checkCost(models.get(a.digest)!.cost, models.get(b.digest)!.cost)
  }
}

const lockName = (key: string) => 'vjw:world:' + key

/** v1 scenes stay in place. Only the asset store contains model bytes. */
export function createSceneDb() {
  let conn: Promise<IDBDatabase> | null = null
  const open = () => conn ??= new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open('vjw', 2)
    let blocked = false
    r.onblocked = () => {
      blocked = true
      conn = null
      fail(Error('Library upgrade blocked. Close other VeeJay Wizard tabs and reload.'))
    }
    r.onupgradeneeded = (e) => {
      if (!e.oldVersion) r.result.createObjectStore('scenes', { keyPath: 'id' })
      r.result.createObjectStore('assets')
    }
    r.onsuccess = () => {
      const d = r.result
      if (blocked) return d.close()
      d.onclose = d.onversionchange = () => {
        d.close()
        conn = null
      }
      ok(d)
    }
    r.onerror = () => {
      if (!blocked) conn = null
      fail(r.error)
    }
  })

  async function read<T>(store: string, request: (s: IDBObjectStore) => IDBRequest<T>) {
    const tx = (await open()).transaction(store)
    const r = request(tx.objectStore(store))
    return new Promise<T>((ok, fail) => {
      tx.oncomplete = () => ok(r.result)
      tx.onabort = () => fail(tx.error)
    })
  }
  const all = () => read('scenes', s => s.getAll())
  const blob = (key: string): Promise<Blob | undefined> => read('assets', s => s.get(key))
  const asset = async (key: string) => assetBytes(key, await blob(key))

  async function write(run: (scenes: IDBObjectStore, assets: IDBObjectStore, abort: (e: unknown) => void) => void) {
    const tx = (await open()).transaction(['scenes', 'assets'], 'readwrite')
    return new Promise<void>((ok, fail) => {
      let cause: unknown
      const abort = (e: unknown) => {
        cause = e
        tx.abort()
      }
      tx.oncomplete = () => ok()
      tx.onabort = () => fail(cause ?? tx.error ?? Error('Library transaction aborted'))
      try {
        run(tx.objectStore('scenes'), tx.objectStore('assets'), abort)
      } catch (e) {
        // A synchronous clone/key error does not roll back earlier queued requests by itself.
        abort(e)
      }
    })
  }

  // A tab closing drops its Web Locks. The next sweep also collects such abandoned keys.
  async function prune(released?: string) {
    try {
      const locks = globalThis.navigator?.locks
      if (!locks) return
      let candidates: string[]
      if (released) candidates = [released]
      else {
        const keys = await read('assets', s => s.getAllKeys())
        if (!keys.length) return
        const saved = worldKeys(await all())
        candidates = keys.filter((k): k is string => typeof k === 'string' && !saved.has(k))
      }
      for (const key of candidates) {
        await locks.request(lockName(key), { ifAvailable: true }, async lock => {
          if (!lock) return
          // Another tab may have committed between the scan and this exclusive lease.
          await write((scenes, assets, abort) => {
            const request = scenes.getAll()
            request.onsuccess = () => {
              try {
                if (!worldKeys(request.result).has(key)) assets.delete(key)
              } catch (e) {
                abort(e)
              }
            }
          })
        })
      }
    } catch (e) {
      // Uncertain ownership (e.g. a malformed saved row) must never turn into data loss.
      console.warn('World asset cleanup deferred', e)
    }
  }

  /** Acquire before reading. Each draft or history entry releases its own hold. */
  async function lease(key: string) {
    const locks = globalThis.navigator?.locks
    if (!locks) return async () => {} // No sweeper on browsers without Web Locks.
    let release!: () => void
    const held = new Promise<void>(resolve => { release = resolve })
    let done!: Promise<void>
    await new Promise<void>((ok, fail) => {
      done = locks.request(lockName(key), { mode: 'shared' }, () => {
        ok()
        return held
      })
      done.catch(fail)
    })
    return async () => {
      release()
      await done
      await prune(key)
    }
  }

  async function commit(docs: readonly SceneDoc[], blobs: WorldAssets = new Map()) {
    const keys = worldKeys(docs)
    const fresh = new Map(blobs)
    for (const key of fresh.keys()) if (!keys.has(key)) throw Error(`Unreferenced World model ${key}`)
    await validateAssets(docs, keys, key => fresh.has(key) ? fresh.get(key) : blob(key))
    await write((scenes, assets, abort) => {
      for (const key of keys) {
        if (fresh.has(key)) assets.put(fresh.get(key), key)
        else {
          // Validation ran outside IndexedDB. A concurrent prune must abort this entire save.
          const check = assets.getKey(key)
          check.onsuccess = () => { if (check.result === undefined) abort(missing(key)) }
        }
      }
      for (const doc of docs) scenes.put(doc)
    })
    void prune()
  }

  return {
    all, asset, blob, lease, prune, commit,
    put: (d: SceneDoc, blobs?: WorldAssets) => commit([d], blobs),
    async del(id: string) {
      await write(scenes => scenes.delete(id))
      void prune()
    },
  }
}
