// The toy program cache (GPU engine 9.2): programs.ts with fake compiles. A fake program is { fs }; `alive` holds the
// ones made and not freed yet (the GPU's programs).
import { expect, test } from 'vitest'
import { programCache } from './programs'

function fake(max = 64) {
  const alive = new Set<{ fs: string }>(), made: string[] = []
  const make = (_vs: string, fs: string) => {
    made.push(fs)
    if (fs.startsWith('bad')) return null
    const p = { fs }
    alive.add(p)
    return p
  }
  const makeAsync = async (vs: string, fs: string) => make(vs, fs) ?? Promise.reject(new Error(`${fs}: failed`))
  return { alive, made, cache: programCache(max, make, makeAsync, (p) => alive.delete(p)) }
}
const fss = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `toy/${from + i}`)

test('T-EV1 80 distinct toys leave 64 programs: the least recently used ones are freed', () => {
  const { alive, made, cache } = fake()
  for (const fs of fss(80)) {
    cache.get('vs', fs)
    cache.get('vs', 'toy/0') // used all along: a hit after its first compile
  }
  expect(made.length).toBe(80)
  expect([...alive].map((p) => p.fs)).toEqual(['toy/0', ...fss(63, 17)]) // toy/1 … toy/16 went, the least recently used
  // a failed compile is cached too (the 7.4 bug): asked again, no second compile (twgl would log it again)
  expect(cache.get('vs', 'bad/1')).toBeNull()
  expect(cache.get('vs', 'bad/1')).toBeNull()
  expect(made.filter((fs) => fs === 'bad/1').length).toBe(1)
})

test('T-EV2 a live node\'s program survives 80 newer ones; the async lane shares a compile and frees a duplicate', async () => {
  const { alive, made, cache } = fake()
  const live = cache.hold(cache.get('vs', 'live')!, 1)
  for (const fs of fss(80)) cache.get('vs', fs)
  expect(alive.has(live)).toBe(true)
  expect(cache.get('vs', 'live')).toBe(live)
  expect(alive.size).toBe(64)
  cache.hold(live, -1) // its node freed: evictable again, by last use
  for (const fs of fss(64, 100)) cache.get('vs', fs)
  expect(alive.has(live)).toBe(false)
  // 9.1's lane: two calls while one compiles make one program; a sync get() that beats it keeps its own, the late one is freed
  const n = made.length
  await Promise.all([cache.getAsync('vs', 'edit/1'), cache.getAsync('vs', 'edit/1')])
  expect(made.length).toBe(n + 1)
  const late = cache.getAsync('vs', 'edit/2'), first = cache.get('vs', 'edit/2')
  await late
  expect(cache.get('vs', 'edit/2')).toBe(first)
  expect([...alive].filter((p) => p.fs === 'edit/2')).toEqual([first])
  await expect(cache.getAsync('vs', 'bad/2')).rejects.toThrow('bad/2: failed') // caches nothing: the sync check compiles it for its log
  expect(alive.size).toBe(64)
})
