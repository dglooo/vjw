import { expect, test } from 'vitest'
import { adtofWindow, pickEvents, retainCore, SAMPLES_PER_FRAME } from './adtofEvents'

test('C1 pins the converted checkpoint and the upstream attribution and terms', async () => {
  const fsId = 'node:fs' // no node types in the app tsconfig
  const { readFileSync } = await import(/* @vite-ignore */ fsId) as { readFileSync(path: URL): Uint8Array<ArrayBuffer> }
  const model = readFileSync(new URL('../../public/models/adtof/adtof_frame_rnn.onnx', import.meta.url))
  const notice = readFileSync(new URL('../../public/models/adtof/NOTICE.md', import.meta.url))
  async function sha(bytes: Uint8Array<ArrayBuffer>) {
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
  }
  expect(model.byteLength).toBe(2171762)
  expect(await sha(model)).toBe('189ca3c2bc7339a5f0fdc0bb11069d4bcc4fafabd142e945228c368c379b6227')
  expect(await sha(notice)).toBe('352706359483f5843b05b6c3d5821d3dc09366bc7ac79950d825d7dfbd4dd653')
})

test('C2 clips context at each edge and keeps a partial last frame', () => {
  const frames = Math.ceil((4000 * 441 + 1) / SAMPLES_PER_FRAME)
  expect(adtofWindow(0, frames)).toEqual({ left: 0, end: 2000, right: 2400 })
  expect(adtofWindow(2000, frames)).toEqual({ left: 1600, end: 4000, right: 4001 })
  expect(adtofWindow(4000, frames)).toEqual({ left: 3600, end: 4001, right: 4001 })
  expect(adtofWindow(2000, 60000)).toEqual({ left: 1600, end: 4000, right: 4400 })
})

test('C2 validates every activation including discarded columns', () => {
  const joined = new Float32Array(3)
  const out = new Float32Array(5)
  for (const dims of [[1, 2, 5], [1, 1, 4], [1, 1, 5, 1], [2, 1, 5]]) {
    expect(() => retainCore(joined, 0, dims, out)).toThrow()
  }
  for (const data of [out.slice(1), new Float64Array(5), out.slice().fill(NaN, 4), out.fill(Infinity, 4)]) {
    expect(() => retainCore(joined, 0, [1, 1, 5], data)).toThrow()
  }
})

test('C2 discards context and unused columns, then compares peaks across the join', () => {
  const joined = new Float32Array(2001 * 3)
  const first = new Float32Array(2001 * 5)
  first.set([.6, 0, 1, 0, 1, 0, 1, 0, 0, 0], 1999 * 5)
  const last = new Float32Array(401 * 5)
  last.set([0, 1, 0, 0, 0, .9, 0, 1, .7, 1], 399 * 5)
  retainCore(joined, 0, [1, 2001, 5], first)
  retainCore(joined, 2000, [1, 401, 5], last)
  expect(pickEvents(joined)).toEqual([{ frame: 2000, drum: 'kick' }, { frame: 2000, drum: 'hats' }])
})

test('C2 zero-pads both ends and includes equality at each float32 threshold', () => {
  expect(pickEvents(new Float32Array([.24, .26181818, .24]))).toEqual([
    { frame: 0, drum: 'kick' }, { frame: 0, drum: 'snare' }, { frame: 0, drum: 'hats' },
  ])
  expect(pickEvents(new Float32Array([.239, .26, .239]))).toEqual([])
  expect(pickEvents(new Float32Array(30))).toEqual([])
})

test('C2 keeps the first tie, then requires three frames per class and returns file order', () => {
  const hits = new Float32Array([.9, 0, 0, .9, .8, 0, .9, 0, 0, .9, 0, 0])
  expect(pickEvents(hits)).toEqual([
    { frame: 0, drum: 'kick' }, { frame: 1, drum: 'snare' }, { frame: 3, drum: 'kick' },
  ])
})

test('C2 local maxima use thresholded values in [-2,+1], mean uses [-10,+1]', () => {
  const hits = new Float32Array(12 * 3)
  hits[0] = 1
  hits[10 * 3] = .34 // rejected while the initial kick still raises the mean
  hits[11 * 3] = .33
  expect(pickEvents(hits)).toEqual([{ frame: 0, drum: 'kick' }, { frame: 11, drum: 'kick' }])
})
