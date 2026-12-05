// IndexedDB `vjw-ai` (design_gpu_engine C11, C3 rule 2, §5.5): the AI versions' `ring` (stage 10) and the drafts parked
// after a GPU loss, apart from the library's `vjw`, which stays at version 1. Rule for later: a new store goes into a new
// database, never a version bump. The browser side is one seam per store (`Parked`, `RingStore`), so the logic runs in
// Vitest.
import type { SceneDoc, SceneId } from './doc'

const KEEP = 5 // parked drafts kept, the newest
/** § Knobs (design §5.5): the versions a ring keeps, the newest. */
export const RING = 20
/** The `parked` store, rows in key order (oldest first). */
export interface Parked { all(): Promise<unknown[]>; keys(): Promise<IDBValidKey[]>; add(doc: SceneDoc): Promise<unknown>; del(key: IDBValidKey): Promise<unknown> }

export function createAiDb(s: Parked) {
  return {
    /** Parks `doc`, an unsaved draft that was on stage at a loss; only the newest 5 stay. */
    async park(doc: SceneDoc) {
      await s.add(doc)
      for (const k of (await s.keys()).slice(0, -KEEP)) await s.del(k)
    },
    /** The parked drafts, newest first. */
    parked: async () => (await s.all()).reverse() as SceneDoc[],
  }
}

/** A version (plan 10.4): `doc` as number `n` of the ring of scene id `id`, an AI save target (aisave.ts saveTarget). */
export interface Version { id: SceneId; n: number; doc: SceneDoc; note?: string }
/** The `ring` store: `id`'s rows in key order (n up); a row in; row `n` of `id` out, or with no `n` all of `id`'s. */
export interface RingStore { of(id: SceneId): Promise<Version[]>; put(v: Version): Promise<unknown>; del(id: SceneId, n?: number): Promise<unknown> }

/** The AI's versions (design §5.5, C5 rule 3): a ring per scene id, numbered from 1, the newest RING kept. ponytail: read
 *  then write, two transactions; two saves of one id at once could take one n (the CLI waits for each answer). */
export function createRing(s: RingStore) {
  return {
    /** `doc` as the next version of `id`'s ring; resolves its n. */
    async save(id: SceneId, doc: SceneDoc, note?: string) {
      const n = ((await s.of(id)).at(-1)?.n ?? 0) + 1
      await s.put({ id, n, doc, ...(note !== undefined && { note }) })
      for (const v of (await s.of(id)).slice(0, -RING)) await s.del(id, v.n)
      return n
    },
    /** `id`'s versions, oldest first: n, the scene's name, the note. */
    list: async (id: SceneId) => (await s.of(id)).map((v) => ({ n: v.n, name: v.doc.name, ...(v.note !== undefined && { note: v.note }) })),
    /** Version `n` of `id`'s ring: its doc, or undefined. */
    get: async (id: SceneId, n: number) => (await s.of(id)).find((v) => v.n === n)?.doc,
    /** Every version of `id` (its scene was deleted). */
    drop: (id: SceneId) => s.del(id),
  }
}
export type Ring = ReturnType<typeof createRing>

/** `vjw-ai` version 1, created whole at first use: `ring` keyed by `[id, n]` (rows `{ id, n, ... }`), `parked` keyed
 *  by an auto-increment number. A connection closed under us is let go, as library.ts's `idb()`. */
function idb() {
  let conn: Promise<IDBDatabase> | null = null
  const open = () =>
    (conn ??= new Promise((ok, fail) => {
      const r = indexedDB.open('vjw-ai', 1)
      r.onupgradeneeded = () => {
        r.result.createObjectStore('ring', { keyPath: ['id', 'n'] })
        r.result.createObjectStore('parked', { autoIncrement: true })
      }
      r.onsuccess = () => {
        const d = r.result
        d.onclose = d.onversionchange = () => {
          d.close()
          conn = null
        }
        ok(d)
      }
      r.onerror = () => fail(r.error)
    }))
  /** One request on `store` in its own transaction, resolved once the transaction commits. */
  async function run<T>(store: 'parked' | 'ring', mode: IDBTransactionMode, req: (s: IDBObjectStore) => IDBRequest<T>) {
    const tx = (await open()).transaction(store, mode)
    const r = req(tx.objectStore(store))
    return new Promise<T>((ok, fail) => {
      tx.oncomplete = () => ok(r.result)
      tx.onabort = () => fail(tx.error)
    })
  }
  const all = (id: SceneId) => IDBKeyRange.bound([id, 0], [id, Infinity]) // every n of `id`
  const parked: Parked = {
    all: () => run('parked', 'readonly', (s) => s.getAll()),
    keys: () => run('parked', 'readonly', (s) => s.getAllKeys()),
    add: (d) => run('parked', 'readwrite', (s) => s.add(d)),
    del: (k) => run('parked', 'readwrite', (s) => s.delete(k)),
  }
  const ring: RingStore = {
    of: (id) => run('ring', 'readonly', (s) => s.getAll(all(id))),
    put: (v) => run('ring', 'readwrite', (s) => s.put(v)),
    del: (id, n) => run('ring', 'readwrite', (s) => s.delete(n === undefined ? all(id) : [id, n])),
  }
  return { parked, ring }
}

const db = idb()
export const aidb = createAiDb(db.parked)
export const ring = createRing(db.ring)
