import { expect, test } from 'vitest'
import { createDropOutput, createLiveRoute } from './liveReturn'

const fire = { fired: .8, confirmed: null, drop: .8 }
const rise = { fired: null, confirmed: null, drop: .56 }
const accent = { event: 'return', permit: true, level: .56 } as const

test('M1 · Manual clears the flash and blocks every automatic output while keeping the measurement', () => {
  const draw = createDropOutput()
  expect(draw(false, false, fire)).toMatchObject({ fired: true, eligibleFire: true, level: .8, permit: undefined })
  for (const measured of [rise, fire, { ...rise, confirmed: .8 }]) {
    expect(draw('manual', false, measured)).toMatchObject({
      clearFlash: true, muteBang: true, fired: false, eligibleFire: false, confirmed: null, level: 0, permit: false,
    })
  }
  expect(fire).toEqual({ fired: .8, confirmed: null, drop: .8 })
})

test('M1 · FX preserves native Set edges and Return pools them. Off and visual veto stay independent', () => {
  const draw = createDropOutput()
  expect(draw('fx', false, fire)).toMatchObject({ eligibleFire: true, permit: false })
  expect(draw('fx', false, rise, accent)).toMatchObject({ eligibleFire: false, permit: true })
  expect(draw(true, false, fire).eligibleFire).toBe(false)
  expect(draw(true, false, rise, accent).eligibleFire).toBe(true)
  for (const mode of [false, true, 'fx', 'manual'] as const) expect(draw(mode, true, fire).eligibleFire).toBe(false)
})

test('M2 · leaving Manual discards a held rise, hidden bang and delayed cut until fresh events', () => {
  const draw = createDropOutput()
  draw('fx', false, fire)
  draw('manual', false, rise)
  expect(draw(false, false, rise)).toMatchObject({ permit: false, level: 0 })
  draw('manual', false, fire)
  expect(draw(false, false, { ...rise, confirmed: .8 })).toMatchObject({
    level: 0, permit: false, muteBang: true, confirmed: null, fired: false,
  })
  expect(draw(false, false, { ...rise, drop: .1 }).level).toBe(0)
  expect(draw(false, false, rise)).toMatchObject({ level: .56, permit: undefined, muteBang: true })
  expect(draw(false, false, fire)).toMatchObject({ clearFlash: false, muteBang: false, fired: true, eligibleFire: true, level: .8 })
  expect(draw(false, false, { ...rise, confirmed: .8 }).confirmed).toBe(.8)
  draw('manual', false, fire)
  expect(draw(true, false, rise, accent)).toMatchObject({ eligibleFire: true, permit: true, level: .56 })
})

// 21 s of music, depleted low during the last 3 s, then a coincident kick and snare.
function prepared(fps: number, mode?: 'fx', { quiet = false, steady = false, attacks = 0,
  missing = [] as number[], start = 0, nativeAt = -1 } = {}) {
  const route = createLiveRoute(mode)
  for (let i = start * fps; i < 21 * fps; i++) {
    const t = i / fps, bin = Math.floor(10 * i / fps), drums = steady && i % (fps / 2) === 0
    if (missing.includes(bin)) continue
    const hat = bin >= 185 && bin < 185 + attacks
    const out = route.update(t, drums, drums || hat, quiet ? 0 : t < 18 || steady ? .04 : .01,
      quiet ? 0 : .1, quiet ? 0 : .03, t === nativeAt, 0)
    if (t !== nativeAt && (out.event || out.permit)) throw Error('unexpected history edge')
  }
  return route
}

for (const fps of [30, 60]) {
  for (const detector of [undefined, 'fx'] as const) {
    test(`LC-T5 · ${detector ?? 'legacy'} · ${fps} Hz rejects silence, steady drums and proportional gain`, () => {
      for (const mode of ['silent', 'steady', 'gain']) {
        const route = prepared(fps, detector, { quiet: mode === 'silent', steady: mode === 'steady' })
        for (let i = 0; i < fps; i++) {
          const frame = route.update(21 + i / fps, !i, !i, mode === 'gain' ? .02 : .08, .2, .06, false, 0)
          expect(frame.event).toBeNull()
          expect(frame.permit).toBe(false)
        }
      }
    })
    test(`LC-T6 · ${detector ?? 'legacy'} · ${fps} Hz native tie wins, follow-up held out until exactly 2 s`, () => {
      for (const native of [false, true]) {
        const route = prepared(fps, detector)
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

  function confirm(route: ReturnType<typeof createLiveRoute>, low = .08, paired = true, high = .06) {
    for (let i = 0; i <= fps / 5; i++) {
      const out = route.update(21 + i / fps, !i, !i && paired, low, .2, high, false, 0)
      if (out.event) return out.event
    }
    return null
  }

  test(`FX · ${fps} Hz needs strong contrast for 5–7 occupied bins or short history`, () => {
    for (const attacks of [5, 6, 7]) {
      expect(confirm(prepared(fps, 'fx', { attacks }))).toBe('return')
      expect(confirm(prepared(fps, 'fx', { attacks }), .064)).toBeNull()
      expect(confirm(prepared(fps, 'fx', { attacks }), .08, true, .025)).toBeNull()
    }
    expect(confirm(prepared(fps, 'fx', { attacks: 8 }))).toBeNull()
    expect(confirm(prepared(fps, 'fx', { start: 13 }))).toBe('return')
    expect(confirm(prepared(fps, 'fx', { start: 13 }), .064)).toBeNull()
    expect(confirm(prepared(fps, 'fx', { start: 14 }))).toBeNull()
    expect(confirm(prepared(fps, 'fx'), .08, false)).toBeNull()
    expect(confirm(prepared(fps, 'fx', { nativeAt: 9.1 }))).toBeNull()
    expect(confirm(prepared(fps, 'fx', { nativeAt: 9 }))).toBe('return')
  })

  test(`FX · ${fps} Hz skips missing bins across a ring wrap, never reuses old samples`, () => {
    const missing = [160, 162, 190, 192]
    expect(confirm(prepared(fps, 'fx', { missing }))).toBe('return')
    expect(confirm(prepared(fps, 'fx', { missing }), .064)).toBeNull()
    for (const extra of [164, 194]) {
      expect(confirm(prepared(fps, 'fx', { missing: [...missing, extra] }))).toBeNull()
    }
  })

  test(`FX · ${fps} Hz confirms a weak restart only on renewed bass, never on the fill alone`, () => {
    for (const renewed of [true, false]) {
      const route = prepared(fps, 'fx')
      const events = []
      for (let i = 0; i < fps / 2; i++) {
        const age = i - fps / 15, hit = !i || !age
        const low = age < 0 ? .01 : age < fps / 10 ? .14 : age > fps / 5 && renewed ? .11 : .02
        const frame = route.update(21 + i / fps, hit, hit, low, .2, .06, false, 0)
        if (frame.event || frame.permit) events.push([age, frame.event, frame.permit])
      }
      expect(events).toEqual(renewed ? [[fps * .3, 'return', true]] : [])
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

function pulse(route: ReturnType<typeof createLiveRoute>, t: number, hit = false, drop = 0) {
  return route.update(t, hit, hit, .08, .2, .06, false, drop)
}

test('FX · duplicates do not spend a permit or restart confirmation, a gap above 110 ms cancels it', () => {
  for (const gap of [.11, .111, .25]) {
    const route = prepared(60, 'fx')
    pulse(route, 21, true)
    expect(route.update(21, true, true, .08, .2, .06, true, .7)).toMatchObject({ event: null, permit: false })
    pulse(route, 21 + gap)
    expect(pulse(route, 21 + gap + .09).event).toBe(gap === .11 ? 'return' : null)
  }
})

test('FX · transport discontinuity clears pending work, accent, crossing and permit age', () => {
  for (const reason of ['reset', 'reverse', 'stall', 'tolerated']) {
    for (const active of [false, true]) {
      const route = prepared(60, 'fx')
      pulse(route, 21, true)
      pulse(route, 21.1)
      if (active) expect(pulse(route, 21.2).permit).toBe(true)
      if (reason === 'reset') route.reset()
      const last = active ? 21.2 : 21.1
      const t = last + (reason === 'reverse' ? -.01 : reason === 'stall' ? .251 : reason === 'tolerated' ? .25 : .1)
      const out = pulse(route, t)
      expect(out.event).toBeNull()
      expect(out.level).toBeCloseTo(active && reason === 'tolerated' ? .56 * Math.exp(-.25) : 0)
      expect(pulse(route, t + .02, false, .6).permit).toBe(!(active && reason === 'tolerated'))
    }
  }
})

test('FX · a visual rise and a rescue share one permit, a held level cannot replay on reset', () => {
  const route = prepared(60, 'fx')
  expect(pulse(route, 21, true, .6).permit).toBe(true)
  pulse(route, 21.1)
  expect(pulse(route, 21.2)).toMatchObject({ event: 'return', permit: false, level: .56 })
  route.reset()
  expect(pulse(route, 21.3, false, .6).permit).toBe(false)
})
