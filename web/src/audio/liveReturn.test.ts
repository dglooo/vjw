import { expect, test } from 'vitest'
import { createLiveRoute } from './liveReturn'

// 21 s of music, depleted low during the last 3 s, then a coincident kick and snare.
function prepared(fps: number, quiet = false, steady = false) {
  const route = createLiveRoute()
  for (let i = 0; i < 21 * fps; i++) {
    const t = i / fps, drums = steady && i % (fps / 2) === 0
    const out = route.update(t, drums, drums, quiet ? 0 : t < 18 || steady ? .04 : .01,
      quiet ? 0 : .1, quiet ? 0 : .03, false, 0)
    if (out.event || out.permit) throw Error('unexpected history edge')
  }
  return route
}

for (const fps of [30, 60]) {
  test(`LC-T5 · ${fps} Hz rejects silence, steady drums and proportional gain`, () => {
    for (const mode of ['silent', 'steady', 'gain']) {
      const route = prepared(fps, mode === 'silent', mode === 'steady')
      for (let i = 0; i < fps; i++) {
        const frame = route.update(21 + i / fps, !i, !i, mode === 'gain' ? .02 : .08, .2, .06, false, 0)
        expect(frame.event).toBeNull()
        expect(frame.permit).toBe(false)
      }
    }
  })
  test(`LC-T6 · ${fps} Hz native tie wins, follow-up held out until exactly 2 s`, () => {
    for (const native of [false, true]) {
      const route = prepared(fps)
      const events = [], permits = []
      for (let i = 0; i <= fps * 3; i++) {
        const age = i - fps / 5
        const fire = (native && !age) || age === fps || age === 2 * fps
        const frame = route.update(21 + i / fps, !i, !i, .08, .2, .06, fire, fire ? .8 : 0)
        if (frame.event) events.push([age, frame.event])
        if (frame.permit) permits.push(age)
        if (age === 0) expect(frame.level).toBe(native ? .8 : .56)
        if (age === fps / 2 && !native) expect(frame.level).toBeCloseTo(.56 * Math.exp(-.5))
      }
      expect(events).toEqual([[0, native ? 'native' : 'return'], [2 * fps, 'native']])
      expect(permits).toEqual([0, 2 * fps])
    }
  })
}

test('LC-T6 · discard pending attacks on transport reset, mode replacement or gaps', () => {
  for (const reason of ['reset', 'mode', 'gap', 'reverse']) {
    let route = prepared(60)
    route.update(21, true, true, .08, .2, .06, false, 0)
    route.update(21.1, false, false, .08, .2, .06, false, 0)
    if (reason === 'reset') route.reset()
    if (reason === 'mode') route = createLiveRoute()
    const t = reason === 'gap' ? 21.22 : reason === 'reverse' ? 21.09 : 21.2
    expect(route.update(t, false, false, .08, .2, .06, false, 0).event).toBeNull()
  }
})

test('LC-T12 · a visual-only rise spends a permit without navigation. Held levels never arm on enable', () => {
  const route = createLiveRoute()
  const frame = (t: number, value: number) => route.update(t, false, false, .01, .05, .1, false, value)
  expect(frame(0, .5).permit).toBe(false)
  frame(.02, 0)
  expect(frame(.04, .56)).toMatchObject({ event: null, permit: true })
  expect(frame(.06, .54).permit).toBe(false)
  frame(.08, 0)
  expect(frame(.1, .56).permit).toBe(false)
  route.reset()
  expect(frame(.12, .56).permit).toBe(false)
})
