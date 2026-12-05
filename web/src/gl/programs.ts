// The program cache (GPU engine 9.2, design R11), GL-free: programs.test.ts runs it with fake compiles. engine.ts keeps
// two: the built-ins' (no bound: the code bounds them, and their natives keep what they got) and the toys' (bounded:
// the shader editor and the AI compile new code with every edit).

/** Programs by source pair, compiled once each: `make` on the main thread (null when it fails to compile or link),
 *  `makeAsync` off it (rejects when it fails, caching nothing). A failed pair is an entry too: asked again, it answers
 *  null without compiling (or logging) again. Above `max` entries, a new one evicts (`free`) the least recently used
 *  ones that no live node holds, never itself, so a caller can hold what it got; held ones stay even above `max`. */
export function programCache<P extends object>(max: number, make: (vs: string, fs: string) => P | null, makeAsync: (vs: string, fs: string) => Promise<P>, free: (p: P) => void) {
  const cache = new Map<string, P | null>() // the least recently used first
  const users = new Map<P, number>() // the live nodes drawing each
  const compiling = new Map<string, Promise<unknown>>()
  const touch = (key: string) => {
    const p = cache.get(key)!
    cache.delete(key)
    cache.set(key, p)
    return p
  }
  const put = (key: string, p: P | null) => {
    cache.set(key, p)
    for (const [k, q] of cache) {
      if (cache.size <= max) break
      if (k === key || (q && users.has(q))) continue
      cache.delete(k)
      if (q) free(q)
    }
    return p
  }
  return {
    get(vs: string, fs: string) {
      const key = vs + '\0' + fs
      return cache.has(key) ? touch(key) : put(key, make(vs, fs))
    },
    /** get() off the main thread: resolves once the pair is cached. A second call while one compiles waits for that
     *  one (GPU engine 9.1), so no pair compiles twice; a result a sync get() beat meanwhile is freed. */
    getAsync(vs: string, fs: string): Promise<unknown> {
      const key = vs + '\0' + fs
      if (cache.has(key)) return Promise.resolve(touch(key))
      let p = compiling.get(key)
      if (!p) compiling.set(key, (p = makeAsync(vs, fs).then((q) => (cache.has(key) ? free(q) : put(key, q))).finally(() => compiling.delete(key))))
      return p
    },
    /** A live node's program: `d` 1 as it is built with `p`, −1 as it is freed. Returns `p`. */
    hold<Q extends P | null | undefined>(p: Q, d: 1 | -1): Q {
      if (!p) return p
      const n = (users.get(p) ?? 0) + d
      if (n > 0) users.set(p, n)
      else users.delete(p)
      return p
    },
  }
}
