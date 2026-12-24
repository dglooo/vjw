// native/echo (Infernal Echo, user order 2026-12-05): the recursion's math, the person's cover, the def and the built-in.
// plan_multicam_cp2.md S2.3 (T15, T16): a new camera generation leaves nothing of the old angle, and the next box snaps.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import { cam } from '../camera/camera'
import { defaults, parseScene } from '../doc'
import type { FrameInput } from '../frame'
import { BUILTIN } from './builtin'
import { slot } from './history'

// A GL stub that knows which camera generation drew each target and each ring slot.
let generation = 1, bound: unknown, layer = 0, stamps = 0, clears = 0, stale = 0
const by = new Map<unknown, number>(), slots: number[] = [] // no entry: cleared, or never drawn
const u: Record<string, unknown> = {} // every uniform's last value
vi.mock('../gl/engine', () => ({ // takes the page's canvas + WebGL at import, as in the scene tests
  copy: () => void (stamps++, slots[layer] = generation), // the ring's push
  fullscreenProgram: () => (now: Record<string, unknown>) => {
    Object.assign(u, now)
    for (const x of Object.values(now)) if ((by.get(x) ?? generation) !== generation) stale++
    for (let i = 0; i < Number(now.uN ?? 0); i++) if (slots[slot(Number(now.uHead), i, 32)] !== generation) stale++
    by.set(bound, generation)
  },
  renderTarget: () => {
    const both = {} // the framebuffer and its texture
    return { framebuffer: both, attachments: [both], fit() {} }
  },
}))
vi.mock('../camera/camera', async (real: () => Promise<object>) => ({ ...(await real()), clipStatus: () => ({ generation }) }))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) }))
const impl: Record<string, (...a: unknown[]) => unknown> = {
  getParameter: () => bound, // the scene asks for the bound framebuffer only
  bindFramebuffer: (_, fb) => void (bound = fb),
  framebufferTextureLayer: (...a) => void (layer = Number(a[4])),
  clearBufferfv: () => void (clears++, by.delete(bound)),
}
const gl = new Proxy({}, { get: (_, k: string) => impl[k] ?? (() => ({})) }) as WebGL2RenderingContext
const F = { dt: 1 / 60, time: 0, width: 1728, height: 1118, hdr: true } as FrameInput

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

test('T15 a new camera generation: no copy, thread or figure of the old angle is read from that frame on', async () => {
  const { echo } = await import('./echo')
  const stage = {} // the engine's target
  for (let cut = 160; cut < 180; cut++) { // at every phase of a copy's 20 frames
    generation = 1
    const node = echo.create(gl, [64, 36])
    const frame = () => {
      bound = stage
      stamps = clears = stale = 0
      node.draw(F, defaults(echo))
      return { kept: Number(u.uN) - stamps, clears, stale, stage: bound === stage } // kept: copies stamped before this frame
    }
    frame() // a new ring has no key: its first cut clears what is empty anyway
    for (let i = 1; i < cut; i++) expect(frame()).toMatchObject({ clears: 0, stale: 0, stage: true })
    expect(frame().kept).toBeGreaterThanOrEqual(5) // the column is up
    generation = 2
    expect(frame(), `cut at ${cut}`).toEqual({ kept: 0, clears: 4, stale: 0, stage: true }) // out was read before the clears
    for (let i = 0; i < 160; i++) expect(frame()).toMatchObject({ clears: 0, stale: 0, stage: true })
    expect(frame().kept).toBeGreaterThanOrEqual(5) // and it is back, the new angle's
  }
})

test('T16 another camera angle: the figure stands where its first box says; the same angle glides on', async () => {
  const { echo, stand } = await import('./echo')
  const cover = (next: number, at: number) => { // angle 1 for a second, 3 empty frames, then angle 2's box: its first frame
    generation = 1
    const node = echo.create(gl, [64, 36])
    for (let i = -60; i <= 3; i++) {
      if (i === at) generation = next
      cam.stats = i < 0 ? { area: 0.2, cx: 0.3, cy: 0.5, box: [0.2, 0.2, 0.4, 0.9] } : i < 3 ? { area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] } : { area: 0.2, cx: 0.7, cy: 0.6, box: [0.6, 0.4, 0.8, 0.95] }
      node.draw(F, defaults(echo))
    }
    return u.uXf
  }
  const way = (k: number) => near(stand(0.3 + 0.4 * k, 0.2 + 0.2 * k, 0.9 + 0.05 * k, 16 / 9, 1728 / 1118, false)) // k of the way from box 1 to box 2
  expect(cover(1, 0)).toEqual(way(1 - Math.exp(-1 / 60 / 0.5))) // no cut: 3 % of it, as ever
  for (const at of [0, 3]) expect(cover(2, at), `the generation moves at frame ${at}`).toEqual(way(1))
})
