// plan_td_look.md S2.2–S2.4: the history ring's pure helpers, and the native's bind defaults name real sources.
// plan_multicam_cp2.md S2.2 (T14): a new camera generation empties the ring, so no reader shows the old angle.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import type { FrameInput } from '../frame'
import { rgbaDelay, ring, ringSize, slitScan, slot, timeMachine } from './history'

let generation = 1, layer = 0
const slots: unknown[] = [] // the picture each ring slot holds
const out = vi.fn()
vi.mock('../gl/engine', () => ({ // takes the page's canvas + WebGL at import; the helpers need neither
  copy: (u: { uSrc: unknown }) => void (slots[layer] = u.uSrc),
  fullscreenProgram: () => out,
}))
vi.mock('../camera/camera', () => ({ clipStatus: () => ({ generation }) }))
const gl = {
  createTexture() {}, bindTexture() {}, texStorage3D() {}, texParameteri() {}, createFramebuffer() {}, bindFramebuffer() {},
  framebufferTextureLayer: (_t: number, _a: number, _x: unknown, _l: number, i: number) => void (layer = i),
  viewport() {}, getParameter() {},
} as unknown as WebGL2RenderingContext

test('slot: age 0 is the head, ages wrap below 0, the oldest is depth − 1 back', () => {
  expect(slot(5, 0, 32)).toBe(5)
  expect(slot(5, 6, 32)).toBe(31)
  expect(slot(0, 31, 32)).toBe(1)
  expect(slot(31, -1, 32)).toBe(0) // push's step: one newer than the head
})

test('ringSize: ½ the stage under 64 MiB, halved again when 32 slots would pass it', () => {
  const [w, h] = ringSize(1728, 1117)
  expect([w, h]).toEqual([864, 559])
  expect(32 * w * h * 4).toBeLessThanOrEqual(64 << 20) // 61.8 MB
  expect(ringSize(3840, 2160)).toEqual([960, 540]) // ½ = 1920×1080 is 265 MB
})

test('ringSize for a 320×180 tile (2b S3.2): 160×90 × 32 slots ≈ 1.8 MB, against 61.8 MB on the stage', () => {
  const bytes = ([w, h]: [number, number]) => 32 * w * h * 4
  expect(ringSize(320, 180)).toEqual([160, 90])
  expect(bytes(ringSize(320, 180))).toBe(1_843_200)
  expect(bytes(ringSize(1728, 1117))).toBe(61_820_928)
})

test('the ring natives bind known sources', () => {
  for (const d of [rgbaDelay, timeMachine, slitScan]) for (const b of Object.values(d.bind!)) expect(SOURCE_IDS).toContain(b.source)
})

test('T14 Ring.cut: a new key empties the ring and says so, the same key changes nothing', () => {
  const r = ring(gl, [64, 36])
  r.cut(1)
  for (let i = 0; i < 40; i++) r.push({})
  expect([r.cut(1), r.filled]).toEqual([false, 32])
  expect([r.cut(2), r.filled]).toEqual([true, 0])
  r.push({})
  expect([r.cut(2), r.filled]).toEqual([false, 1])
})

test.each([rgbaDelay, timeMachine, slitScan])('T14 $id: nothing of the old angle is in reach from the cut on', (def) => {
  for (const cut of [80, 81]) { // on and off the stride-2 push
    const node = def.create(gl, [64, 36]), filled: number[] = []
    let stale = 0
    for (let i = 0; i < cut + 80; i++) {
      generation = i < cut ? 1 : 2
      const src = i < cut ? 'old angle' : 'new angle'
      node.draw({ width: 64, height: 36 } as FrameInput, {}, src as WebGLTexture)
      const u = out.mock.lastCall![0]
      for (let age = 1; age < u.uFilled; age++) if (slots[slot(u.uHead, age, u.uDepth)] !== src) stale++ // past()'s reach
      filled.push(u.uFilled)
    }
    expect({ stale, before: filled[cut - 1], at: filled[cut], after: filled.at(-1) }).toEqual({ stale: 0, before: 32, at: 1, after: 32 })
  }
})
