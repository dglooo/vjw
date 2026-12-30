// ПОД КОЖЕЙ · the sheet. Threads, knots and collisions run on the GPU in fixed steps, the picture reads between two of them.
import { FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RGBAFormat, WebGLRenderTarget } from 'three'
import { PART, SLOTS } from './body'

export const SHEET = [17.6, 10.7] as const, LIFT = 6.4, KNOTS = 12, STEP = 1 / 60, DROPS = [64, 48] as const
export const cells = (tile: boolean) => tile ? [96, 58] as const : [384, 232] as const
/** Constants that the shaders share with this file. */
export const defines = (tile: boolean) => ({
  GRID: `ivec2(${cells(tile).join()})`, SHEET: `vec2(${SHEET.join()})`, LIFT: LIFT.toFixed(3), THICK: '.055', WAVE: '15.',
  PART, SLOTS, LIMBS: PART * SLOTS, KNOTS, DROPS: `ivec2(${DROPS.join()})`,
})
const target = (w: number, h: number, more: object) => new WebGLRenderTarget(w, h, { format: RGBAFormat, depthBuffer: false, ...more })
export function memory(tile: boolean) {
  const [w, h] = cells(tile), exact = { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter }
  const surface = target(w, h, { ...exact, count: 4 })
  for (const t of surface.textures.slice(1)) {
    t.type = HalfFloatType
    t.minFilter = t.magFilter = LinearFilter
  }
  const crease = target(tile ? 384 : 1536, tile ? 232 : 928, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
  return { ring: [0, 1, 2].map(() => target(w, h, exact)), surface, crease, drops: [0, 1].map(() => target(...DROPS, { ...exact, count: 2 })) }
}
/** Far, middle, near, near: a pull reaches the knots within one step. */
export const PASSES = [16, 8, 4, 2, 1, 3, 1] as const
