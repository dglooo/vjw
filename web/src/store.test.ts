import { expect, test } from 'vitest'
import { parseScene } from './doc'
import { importSets } from './setlist'
import { clock, pickSaved, store } from './store'

test('patch keeps the snapshot object on a no-op and replaces it on a change', () => {
  const calls: number[] = []
  const off = store.subscribe(() => calls.push(1))
  const before = store.getSnapshot()
  store.patch({ bpm: before.bpm, hold: before.hold })
  expect(store.getSnapshot()).toBe(before)
  store.patch({ bpm: 128 })
  expect(store.getSnapshot()).not.toBe(before)
  expect(store.getSnapshot().bpm).toBe(128)
  expect(calls).toHaveLength(1)
  off()
})

test('editor defaults off; toggling it notifies once per change (app.ts setEditor patches it, 2b S2.1)', () => {
  expect(store.getSnapshot().editor).toBe(false)
  const calls: number[] = []
  const off = store.subscribe(() => calls.push(1))
  store.patch({ editor: true })
  expect(store.getSnapshot().editor).toBe(true)
  store.patch({ editor: false })
  expect(store.getSnapshot().editor).toBe(false)
  expect(calls).toHaveLength(2)
  off()
})

test('pickSaved returns the saved device only if it is present', () => {
  const devices = [{ id: 'a', label: 'Built-in' }, { id: 'b', label: 'USB line-in' }]
  expect(pickSaved(devices, 'b')).toBe(devices[1])
  expect(pickSaved(devices, 'gone')).toBeUndefined()
  expect(pickSaved(devices, null)).toBeUndefined()
})

test('clock: m:ss, floored; minutes past the hour; a dash for an unknown duration or a stream', () => {
  expect([0, 9.99, 83.9, 600, 7200].map(clock)).toEqual(['0:00', '0:09', '1:23', '10:00', '120:00'])
  expect([NaN, Infinity].map(clock)).toEqual(['–:––', '–:––'])
})

test('the Camera Mixer (plan_multicam G3): a set and a scene saved before it load and are saved the same, with no key of its own', () => {
  // the text of setFile() and of library.ts legacyJSON() at 2ea16db8, less the indents
  const set = '{"v":1,"sets":[{"name":"Friday","cues":[{"scene":"user:cam","bars":32,"id":"a","composition":{"name":"Глаза","fragments":[{"bars":32,"preset":"Phaser","mask":"Off","camera":"hide"}]}},{"scene":"user:cam","bars":"hold","text":false,"mask":"Off"}]}]}'
  const scene = '{"v":1,"id":"user:cam","name":"Camera","star":true,"layers":[{"gen":{"ref":"native/tunnel","bind":{"hit":{"source":"kick","amount":1,"attack":0,"release":0.2,"min":0,"max":1}}},"fx":[],"blend":"normal","opacity":1,"speed":1,"res":1},{"gen":{"ref":"native/camera","values":{"look":1}},"fx":[{"ref":"own/flash"}],"blend":"add","opacity":0.8,"speed":1,"res":0.5,"mask":"person"}]}'
  const { sets, dropped } = importSets([], set)
  expect([JSON.stringify({ v: 1, sets }), dropped]).toEqual([set, []])
  expect(JSON.stringify(parseScene(JSON.parse(scene)))).toBe(scene)
  const { angles, camAir, camMain, camPending, camTiming } = store.getSnapshot()
  expect({ angles, camAir, camMain, camPending, camTiming }).toEqual({ angles: [], camAir: -1, camMain: 0, camPending: null, camTiming: 'now' })
})
