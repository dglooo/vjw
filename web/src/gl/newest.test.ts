// The shader editor's compile off the main thread (GPU engine 9.1): newest.ts with a fake programAsync.
import { expect, test } from 'vitest'
import { newest } from './newest'

/** A fake programAsync over a fake program cache (engine.ts's): each compile waits until the test settles it by its fs;
 *  a good one lands in `cache`, a failed one rejects and caches nothing. */
function fake() {
  const cache = new Set<string>(), open = new Map<string, (good: boolean) => void>()
  const compile = (_vs: string, fs: string) => new Promise<void>((ok, no) => open.set(fs, (good) => (good ? (cache.add(fs), ok()) : no(new Error(`${fs}: failed`)))))
  return { cache, compile, settle: (fs: string, good = true) => open.get(fs)!(good) }
}
const passes = (code: string, n: number) => Array.from({ length: n }, (_, i) => ({ vs: 'vs', fs: `${code}/${i}` }))

test('T-ASY1 two edits, the first one resolves last: the second one is on stage', async () => {
  const { cache, compile, settle } = fake(), lane = newest(compile)
  let stage = 'good'
  // live.ts's swap: every pass a cache hit by then, so the node goes on stage
  const swap = (code: string) => () => (passes(code, 5).every((p) => cache.has(p.fs)) ? ((stage = code), null) : `${code}: not compiled`)
  const one = lane(passes('one', 5), swap('one'))
  const two = lane(passes('two', 5), swap('two'))
  for (let i = 0; i < 4; i++) settle(`two/${i}`)
  await new Promise((ok) => setTimeout(ok))
  expect(stage).toBe('good') // 4 of its 5 passes: the last good node plays on
  settle('two/4')
  expect(await two).toBe(null)
  expect(stage).toBe('two')
  for (let i = 0; i < 5; i++) settle(`one/${i}`)
  expect(await one).toBeUndefined() // older, finished last: no swap, no answer
  expect(stage).toBe('two')
})

test('T-ASY2 a failed compile leaves the last good node', async () => {
  const { cache, compile, settle } = fake(), lane = newest(compile)
  let stage = 'good'
  // live.ts's swap: a pass missing from the cache compiles again there, for its log (toyPasses), and nothing swaps
  const swap = (code: string) => () => (passes(code, 3).every((p) => cache.has(p.fs)) ? ((stage = code), null) : `ERROR: B:2: ${code}`)
  const bad = lane(passes('bad', 3), swap('bad'))
  settle('bad/0')
  settle('bad/1', false) // rejects: the lane still answers, and no rejection escapes
  settle('bad/2')
  expect(await bad).toBe('ERROR: B:2: bad')
  expect(stage).toBe('good')
})
