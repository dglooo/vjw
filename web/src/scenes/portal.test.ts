// native/portal (Cosmic Portal, user order 2026-12-04): the person's cover, the def's contract and the built-in.
// plan_multicam_cp2.md S2.3 (T16): after a new camera generation the next box snaps.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import { cam } from '../camera/camera'
import { defaults, parseScene } from '../doc'
import type { FrameInput } from '../frame'
import { BUILTIN } from './builtin'

let generation = 1
const u: Record<string, unknown> = {} // every uniform's last value
vi.mock('../gl/engine', () => ({ // takes the page's canvas + WebGL at import, as in the scene tests
  fullscreenProgram: () => (now: object) => void Object.assign(u, now),
  program: () => ({}), renderTarget: () => ({ attachments: [{}], fit() {} }), tint() {},
}))
vi.mock('../camera/camera', async (real: () => Promise<object>) => ({ ...(await real()), clipStatus: () => ({ generation }) }))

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

test('triBox: the default triangle takes the lower half; a moved one stays on the target', async () => {
  const { triBox } = await import('./portal')
  expect(triBox(0, 0, 1, 40, 1728, 1118)).toEqual([0, 0, 1728, 599]) // the order's: the base on the bottom edge, the apex at the centre, + the glow
  expect(triBox(0.16, 0.12, 0.7, 40, 1728, 1118)).toEqual([495, 94, 1233, 472]) // clipped at the right edge
  expect(triBox(-0.5, -0.3, 0.3, 40, 1728, 1118)).toEqual([0, 0, 300, 0]) // below the stage: an empty box, never a negative size
})

test('the def: ⚡ hit is its only flash input, the knobs default to the order\'s look; the built-in repeats its bind', async () => {
  const { portal, portalN } = await import('./portal')
  expect(defaults(portal)).toEqual({ bass: 0.5, mid: 0.5, treb: 0.3, hit: 0, rim: 2, contrast: 1.8, exposure: 1, triX: 0, triY: 0, triSize: 1, line: 1, lineGlow: 1 })
  expect(portal.flash).toEqual(['hit'])
  expect(portal.inputs.find((x) => x.name === 'rim')).toMatchObject({ type: 'float', min: 1, max: 8 })
  expect(portalN()).toBe(2 * (220 * 50 + 236 * 130 + 24 * 300 + 40 * 300)) // 121 760 points on the stage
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

// builtin:cosmic-portal as merged (tag cosmic-portal-fix1): the twin rule (design L721) keeps it as it is.
const PORTAL = {
  v: 1, id: 'builtin:cosmic-portal', name: 'Cosmic Portal', star: true,
  layers: [{
    gen: {
      ref: 'native/portal', values: { rim: 2 },
      bind: {
        bass: { source: 'bass', amount: 1, attack: 0.06, release: 0.35, min: 0, max: 1 },
        mid: { source: 'mid', amount: 1, attack: 0.1, release: 0.5, min: 0, max: 1 },
        treb: { source: 'hats', amount: 1, attack: 0.08, release: 0.35, min: 0, max: 1 },
        hit: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 },
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

test('T-TW1 the twin: Cosmic Portal\'s layers + native/finish, unstarred, after Infernal Echo; the original untouched', () => {
  const at = (id: string) => BUILTIN.findIndex((x) => x.id === id)
  const portal = BUILTIN[at('builtin:cosmic-portal')], twin = BUILTIN[at('builtin:cosmic-portal-hdr')]
  expect(portal).toStrictEqual(PORTAL)
  expect(twin.layers).toStrictEqual(portal.layers)
  expect([twin.name, twin.star, twin.post?.ref]).toEqual(['Cosmic Portal HDR', false, 'native/finish'])
  expect(parseScene(JSON.parse(JSON.stringify(twin)))).toStrictEqual(twin)
  expect([at('builtin:infernal-echo'), at('builtin:cosmic-portal-hdr')]).toEqual([at('builtin:cosmic-portal') + 1, at('builtin:cosmic-portal') + 2])
})

test('T16 another camera angle: the figure stands where its first box says; the same angle glides on', async () => {
  const { portal, standXf } = await import('./portal')
  const gl = new Proxy({}, { get: () => () => ({}) }) as WebGL2RenderingContext
  const cover = (next: number, at: number) => { // angle 1 for a second, 3 empty frames, then angle 2's box: its first frame
    generation = 1
    const node = portal.create(gl, [64, 36])
    for (let i = -60; i <= 3; i++) {
      if (i === at) generation = next
      cam.stats = i < 0 ? { area: 0.2, cx: 0.3, cy: 0.5, box: [0.2, 0.2, 0.4, 0.9] } : i < 3 ? { area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] } : { area: 0.2, cx: 0.7, cy: 0.6, box: [0.6, 0.4, 0.8, 0.95] }
      node.draw({ dt: 1 / 60, time: 0, width: 1728, height: 1118, hdr: true } as FrameInput, defaults(portal))
    }
    return u.uXf
  }
  const way = (k: number) => standXf(0.3 + 0.4 * k, 0.2 + 0.2 * k, 0.9 + 0.05 * k, 16 / 9, 1728 / 1118, false).map((x) => expect.closeTo(x, 9)) // k of the way from box 1 to box 2
  expect(cover(1, 0)).toEqual(way(1 - Math.exp(-1 / 60 / 0.5))) // no cut: 3 % of it, as ever
  for (const at of [0, 3]) expect(cover(2, at), `the generation moves at frame ${at}`).toEqual(way(1))
})
