// native/portal (Cosmic Portal, user order 2026-12-04): the person's cover, the def's contract and the built-in.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import { defaults, parseScene } from '../doc'
import { BUILTIN } from './builtin'

vi.mock('../gl/engine', () => ({})) // takes the page's canvas + WebGL at import, as in the scene tests

test('standXf: the mask box spans the head line to the feet line, its centroid stands under the apex', async () => {
  const { standXf } = await import('./portal')
  const at = (xf: number[], x: number, y: number) => [x * xf[0] + xf[2], y * xf[1] + xf[3]] // camUv = stageUv · xf.xy + xf.zw
  const xf = standXf(0.3, 0.2, 0.9, 16 / 9, 1728 / 1118, false)
  expect(at(xf, 0.5, 0.89)).toEqual([expect.closeTo(0.3), expect.closeTo(0.9)]) // the feet
  expect(at(xf, 0.5, 0.57)[1]).toBeCloseTo(0.2) // the head
  expect((xf[0] * 16) / 1728).toBeCloseTo((xf[1] * 9) / 1118) // the picture's aspect: camera px per stage px, x = y
  const m = standXf(0.3, 0.2, 0.9, 16 / 9, 1728 / 1118, true) // a webcam: mirrored about the centroid
  expect([m[0], at(m, 0.5, 0.89)[0]]).toEqual([expect.closeTo(-xf[0]), expect.closeTo(0.3)])
  const far = standXf(0.5, 0.6, 0.7, 16 / 9, 16 / 9, false) // a far person: not blown up past MIN_H, still on the feet line
  expect([far[1], at(far, 0.5, 0.89)[1]]).toEqual([expect.closeTo(0.35 / 0.32), expect.closeTo(0.7)])
})

test('the def: ⚡ hit is its only flash input, rim is the user knob in px; the built-in repeats its bind', async () => {
  const { portal, portalN } = await import('./portal')
  expect(defaults(portal)).toEqual({ bass: 0.5, mid: 0.5, treb: 0.3, hit: 0, rim: 2 })
  expect(portal.flash).toEqual(['hit'])
  expect(portal.inputs.find((x) => x.name === 'rim')).toMatchObject({ type: 'float', min: 1, max: 8 })
  expect(portalN()).toBe(2 * (200 * 44 + 260 * 64 + 16 * 240 + 32 * 220)) // 72 640 points on the stage
  expect(portalN(0.25)).toBeLessThan(portalN() / 12) // a tile

  const d = BUILTIN.find((x) => x.id === 'builtin:cosmic-portal')!
  expect(parseScene(JSON.parse(JSON.stringify(d)))).toStrictEqual(d)
  expect([d.name, d.star, d.layers.length, d.layers[0].mask]).toEqual(['Cosmic Portal', true, 1, undefined]) // plays without a camera
  const bind = d.layers[0].gen.bind!
  expect(bind).toEqual(portal.bind)
  expect(bind.hit).toMatchObject({ source: 'kick', attack: 0, min: 0, max: 1 }) // I-FL1: flashGate rests below its ON line
  for (const [k, source] of [['bass', 'bass'], ['mid', 'mid'], ['treb', 'hats']]) { // the highs on hats: a built-in binds no `treb` source (doc.test.ts)
    expect(bind[k].source).toBe(source)
    expect(SOURCE_IDS).toContain(source)
    expect(Math.min(bind[k].attack, bind[k].release), k).toBeGreaterThan(0) // smoothed: nothing steps
  }
  expect(bind.treb.release).toBeGreaterThanOrEqual(0.3) // its sparkle's light is slow
})
