import { expect, test, vi } from 'vitest'
import { KNOBS } from '../vs3/chain'
import { finish, slew } from './finish'

vi.mock('./engine', () => ({})) // takes the page's canvas + WebGL at import; the def and the slew need neither

test('T-FIN3 def: native/finish, a filter; exposure 1 and bloom .04 not bindable, radius 1 bindable', () => {
  expect([finish.id, finish.kind]).toEqual(['native/finish', 'filter'])
  expect(finish.inputs.slice(0, 3).map((i) => [i.name, i.type, i.default, i.bindable])).toEqual([
    ['exposure', 'float', 1, false],
    ['bloom', 'float', 0.04, false],
    ['radius', 'float', 1, undefined],
  ])
})

test('T-FIN5 def: stage 6 adds aber, vignette, grain, contrast, saturation, tint and ⚡ hit (flash), all bindable; each default is the no-op and inside its range', () => {
  expect(finish.flash).toEqual(['hit']) // live.ts gates it through flashGate on the scene's shared budget
  expect(finish.inputs.slice(3).map((i) => [i.name, i.type, i.default, i.bindable])).toEqual([
    ['aber', 'float', 0, undefined],
    ['vignette', 'float', 0, undefined],
    ['grain', 'float', 0, undefined],
    ['contrast', 'float', 1, undefined],
    ['saturation', 'float', 1, undefined],
    ['tint', 'color', [1, 1, 1, 0.5], undefined], // white: × 1 at any amount
    ['hit', 'float', 0, undefined],
  ])
  for (const i of finish.inputs.filter((x) => x.type === 'float')) {
    expect(i.default).toBeGreaterThanOrEqual(i.min as number)
    expect(i.default).toBeLessThanOrEqual(i.max as number)
  }
  expect(finish.inputs.at(-1)).toMatchObject({ min: 0, max: 1 }) // hit: rises through flashGate's on-level .5
})

test('T-FIN4 slew: a jump ramps (exposure ×/÷ LIGHT_X per s, bloom its range in KNOB_S), dt capped; a bad value never latches', () => {
  const dt = 1 / 60, x = KNOBS.LIGHT_X ** dt, a = dt / KNOBS.KNOB_S
  const s = slew(null, { exposure: 1, bloom: 0 }, dt)
  expect(s).toEqual({ exposure: 1, bloom: 0 }) // the first frame takes the values
  for (let i = 0; i < 120; i++) {
    const { exposure: e, bloom: k } = s
    slew(s, { exposure: 2, bloom: 1 }, i ? dt : 1) // a 1 s gap moves one DT_MAX step
    expect(s.exposure / e).toBeLessThanOrEqual(x * (1 + 1e-12))
    expect(s.bloom - k).toBeLessThanOrEqual(a + 1e-12)
  }
  expect(s).toEqual({ exposure: 2, bloom: 1 }) // both arrived within 2 s
  expect(slew(null, { exposure: NaN, bloom: -3 }, dt)).toEqual({ exposure: 0.25, bloom: 0 }) // NaN and out of range: the range's end
  expect(slew(null, { exposure: 0, bloom: 9 }, dt)).toEqual({ exposure: 0.25, bloom: 1 })
  slew(s, { exposure: 0, bloom: NaN }, dt) // 0 would stick the ×/÷ slew; its floor is .25
  expect(s.exposure).toBeCloseTo(2 / x, 12)
  expect(s.bloom).toBeCloseTo(1 - a, 12)
})
