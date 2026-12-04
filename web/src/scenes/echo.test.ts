// native/echo (Infernal Echo, user order 2026-12-05): the recursion's math, the person's cover, the def and the built-in.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import { defaults, parseScene } from '../doc'
import { BUILTIN } from './builtin'

vi.mock('../gl/engine', () => ({})) // takes the page's canvas + WebGL at import, as in the scene tests

const near = (xs: readonly number[]) => xs.map((x) => expect.closeTo(x, 9))

test('the recursion: a flow about its eye (scale, turn and rise per copy), and the shader reads it back', async () => {
  const { eye, recede, inverse } = await import('./echo')
  const ID = [1, 0, 0, 0] as const
  const at = (m: readonly number[], x: number, y: number) => [m[0] * x - m[1] * y + m[2], m[1] * x + m[0] * y + m[3]] // z·q + w
  const c = eye(0.9, 0, 0.038) // no turn: straight above the centre, rise / −ln scale
  expect(c).toEqual(near([0, 0.038 / -Math.log(0.9)]))
  const one = recede(ID, 1, 0.9, 0, c)
  expect(at(one, c[0], c[1])).toEqual(near(c)) // the eye stays
  expect(at(one, 0, -0.44)[1] - c[1]).toBeCloseTo(0.9 * (-0.44 - c[1]), 9) // the feet: 0.9 of their way from it
  expect(recede(recede(ID, 0.3, 0.9, 0.05, c), 0.7, 0.9, 0.05, c)).toEqual(near(recede(ID, 1, 0.9, 0.05, c))) // per frame = per copy
  const far = recede(ID, 400, 0.9, 0.05, eye(0.9, 0.05, 0.038)) // a turn moves the eye aside; every copy ends in it
  expect(at(far, 0.6, -0.44)).toEqual(near(eye(0.9, 0.05, 0.038)))
  expect(eye(0.9, 0.05, 0.038)[0]).toBeLessThan(0)
  const m = recede(ID, 7.5, 0.88, -0.03, c), p = at(m, 0.21, -0.3)
  expect(at(inverse(m), p[0], p[1])).toEqual(near([0.21, -0.3])) // q = z'·p + w'
})

test('stand: the mask box spans the head line to the feet line, its centroid at the stage centre', async () => {
  const { stand } = await import('./echo')
  const at = (xf: number[], x: number, y: number) => [x * xf[0] + xf[2], y * xf[1] + xf[3]] // camUv = stageUv · xf.xy + xf.zw
  const xf = stand(0.3, 0.2, 0.9, 16 / 9, 1728 / 1118, false)
  expect(at(xf, 0.5, 0.93)).toEqual([expect.closeTo(0.3), expect.closeTo(0.9)]) // the feet
  expect(at(xf, 0.5, 0.38)[1]).toBeCloseTo(0.2) // the head
  expect((xf[0] * 16) / 1728).toBeCloseTo((xf[1] * 9) / 1118) // the picture's aspect kept
  expect(stand(0.3, 0.2, 0.9, 16 / 9, 1728 / 1118, true)[0]).toBeCloseTo(-xf[0]) // a webcam: mirrored
})

test('the def: the order\'s twelve knobs, ⚡ hit its only flash input; the built-in repeats its bind', async () => {
  const { echo, DEPTH } = await import('./echo')
  expect(echo.inputs.slice(0, 12).map((x) => x.label)).toEqual(['Echo Count', 'Feedback Decay', 'Echo Delay', 'Recursive Scale', 'Vertical Offset', 'Rotation', 'Outline Thickness', 'Plasma Distortion', 'Bloom Intensity', 'Primary Color', 'Secondary Color', 'Audio Sensitivity'])
  const d0 = defaults(echo)
  expect([d0.count, echo.inputs[0].max, DEPTH]).toEqual([6, 30, 32]) // the reference's column; up to 30, the ring holds them + the one fading out
  expect([d0.primary, d0.secondary]).toEqual([[1, 1 / 3, 0, 1], [160 / 255, 32 / 255, 240 / 255, 1]]) // #FF5500, #A020F0
  expect(echo.flash).toEqual(['hit'])
  expect(echo.inputs.filter((x) => x.bindable === false).map((x) => x.name)).toEqual(['bloom', 'sens']) // light and its scale: knobs only

  const d = BUILTIN.find((x) => x.id === 'builtin:infernal-echo')!
  expect(parseScene(JSON.parse(JSON.stringify(d)))).toStrictEqual(d)
  expect([d.name, d.star, d.layers.length, d.layers[0].mask]).toEqual(['Infernal Echo', true, 1, undefined]) // plays without a camera
  expect(BUILTIN.indexOf(d)).toBe(BUILTIN.findIndex((x) => x.id === 'builtin:cosmic-portal') + 1)
  const bind = d.layers[0].gen.bind!
  expect(bind).toEqual(echo.bind)
  expect(bind.hit).toMatchObject({ source: 'kick', attack: 0, min: 0, max: 1 }) // I-FL1: flashGate rests below its ON line
  for (const [k, source] of [['bass', 'bass'], ['mid', 'mid'], ['high', 'hats']]) { // the highs on hats: a built-in binds no `treb` source (doc.test.ts)
    expect(bind[k].source).toBe(source)
    expect(SOURCE_IDS).toContain(source)
    expect(Math.min(bind[k].attack, bind[k].release), k).toBeGreaterThan(0) // smoothed: nothing steps
  }
  expect(bind.high.release).toBeGreaterThanOrEqual(0.3) // its light is slow
})
