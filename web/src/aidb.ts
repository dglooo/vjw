// IndexedDB `vjw-ai` (design_gpu_engine C11, C3 rule 2): the AI versions' `ring` (stage 10) and the drafts parked after
// a GPU loss, apart from the library's `vjw`, which stays at version 1. Rule for later: a new store goes into a new
// database, never a version bump. The browser side is one seam (`Parked`), so `park` runs in Vitest.
import type { SceneDoc } from './doc'

const KEEP = 5 // parked drafts kept, the newest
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

/** `vjw-ai` version 1, created whole at first use: `ring` keyed by `[id, n]` (rows `{ id, n, ... }`), `parked` keyed
 *  by an auto-increment number. A connection closed under us is let go, as library.ts's `idb()`. */
function idb(): Parked {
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
  /** One request in its own transaction, resolved once the transaction commits. */
  async function run<T>(mode: IDBTransactionMode, req: (s: IDBObjectStore) => IDBRequest<T>) {
    const tx = (await open()).transaction('parked', mode)
    const r = req(tx.objectStore('parked'))
    return new Promise<T>((ok, fail) => {
      tx.oncomplete = () => ok(r.result)
      tx.onabort = () => fail(tx.error)
    })
  }
  return {
    all: () => run('readonly', (s) => s.getAll()),
    keys: () => run('readonly', (s) => s.getAllKeys()),
    add: (d) => run('readwrite', (s) => s.add(d)),
    del: (k) => run('readwrite', (s) => s.delete(k)),
  }
}

export const aidb = createAiDb(idb())
