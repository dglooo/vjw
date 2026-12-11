// Mask math (plan_camera S0.2 + S1.1, the frozen contract). Pure — testable in node.
// Data is top-down u8 (row 0 = the frame's top), values 0..255 = confidence.
export interface MaskStats {
  area: number // mean confidence, 0..1 (D3's presence follows it)
  cx: number // centroid of the >50% pixels, 0..1 of the mask (0 if none)
  cy: number
  box: [x0: number, y0: number, x1: number, y1: number] // 0..1 of the mask, [0,0,0,0] when empty
}

/** EMA weight of a settled mask (design D2, OBS's default); the gate lowers it to SLOW or 0 per mask (S1.1). */
export const KEEP = 0.85

// Gate + presence knobs (S1.1): the design defaults — [R0] re-tunes them (and the jump's shape) on the clip.
export const AREA_MAX = 0.6 // [R0] area above this = a flooded mask, never shown (the "never flash the whole frame" guarantee)
// a jump: the relative area change above this. .7 since the camera cutout bench (2026-12-11, gatesweep.mjs): a fast arm
// is +55 % in one mask (hands30 #216; .5 froze it 3 frames), a vanish is 100 %, a flood is AREA_MAX's; .7 still holds
// every torch flash frame (rel .75 on multiclass). ponytail: .54 is the largest person move measured (30 % headroom); a
// faster one is held again: raise toward .9 (a vanish stays held below 1; the torch flash holds end above .75)
export const JUMP = 0.7
export const HOLD = 6 // [R0] jump masks held at k 0 (≈250 ms) before SLOW accepts
export const SLOW = 0.15 // [R0] k while a jump keeps up past HOLD (a real entry or exit, accepted until it settles)
export const PRESENCE_FULL = 0.08 // [R0] the area that reads presence 1

export interface Gate {
  area: number // follows the masks with the gate's k
  held: number // the jump-streak count; a settle frame resets it
}

/** The mask's EMA weight (the CP1 contract, D2): 0 on a flood (area > AREA_MAX) and during the first HOLD masks of
 * a jump streak; SLOW while the jump keeps up past HOLD (a real entry or exit); KEEP when settled. `g.area`
 * follows with the same k; `g.held` counts the streak — a settle frame resets it, so an alternating strobe
 * (.1/.9/.1/…) never accumulates past 1 and is always held.
 * [R0]: the jump is design D2's relative change |area − g.area| / max(g.area, .02); the step brief's absolute
 * |area − g.area| does not hold a .12-area person's empty frames (|0 − .12| < .5) — this step's "holds the
 * flood/empty" check needs the relative form. */
export function gate(g: Gate, area: number): number {
  let k: number
  if (area > AREA_MAX) k = 0
  else if (Math.abs(area - g.area) / Math.max(g.area, 0.02) > JUMP) k = ++g.held <= HOLD ? 0 : SLOW
  else {
    g.held = 0
    k = KEEP
  }
  g.area += k * (area - g.area)
  return k
}

/** The `presence` binding source (the CP1 contract): rests at 0, full at PRESENCE_FULL, clamped to 0..1. */
export function presence(area: number): number {
  return Math.min(1, Math.max(0, area / PRESENCE_FULL))
}

export function stats(data: Uint8Array, w: number, h: number): MaskStats {
  let sum = 0
  let x0 = w, y0 = h, x1 = 0, y1 = 0, cx = 0, cy = 0, n = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = data[y * w + x]
      sum += v
      if (v > 127) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
        cx += x + 0.5
        cy += y + 0.5
        n++
      }
    }
  return {
    area: sum / (255 * w * h),
    cx: n ? cx / n / w : 0,
    cy: n ? cy / n / h : 0,
    box: n ? [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] : [0, 0, 0, 0],
  }
}

/** Area-preserving box filter (overlap-weighted, so a half-filled block averages exactly). No upscale:
 *  tw ≥ w and th ≥ h returns `data` as is (the ≤320×180 target is already met). */
export function downsample(data: Uint8Array<ArrayBuffer>, w: number, h: number, tw: number, th: number): Uint8Array<ArrayBuffer> {
  if (tw >= w && th >= h) return data
  const out = new Uint8Array(tw * th)
  const sx = w / tw, sy = h / th
  for (let ty = 0; ty < th; ty++) {
    const fy0 = ty * sy, fy1 = fy0 + sy
    const y0 = Math.floor(fy0), y1 = Math.min(h, Math.ceil(fy1))
    for (let tx = 0; tx < tw; tx++) {
      const fx0 = tx * sx, fx1 = fx0 + sx
      const x0 = Math.floor(fx0), x1 = Math.min(w, Math.ceil(fx1))
      let sum = 0, weight = 0
      for (let y = y0; y < y1; y++) {
        const wy = Math.min(fy1, y + 1) - Math.max(fy0, y)
        for (let x = x0; x < x1; x++) {
          const wx = Math.min(fx1, x + 1) - Math.max(fx0, x)
          sum += data[y * w + x] * wx * wy
          weight += wx * wy
        }
      }
      out[ty * tw + tx] = weight ? Math.round(sum / weight) : 0
    }
  }
  return out
}

/** The multiclass model's person (camera cutout bench, 2026-12-11): 1 − its background class (mask 0), levelled from
 *  [LO, 1 − LO] to 0..1 and clamped, a fresh array; the .5 iso-line (stats' area, the bench's IoU) stays put. The levels
 *  clear the floor the model leaves on the room, which every masked layer would show as a ghost of it (T-CAM2's fixture:
 *  every background texel ≥ .05, mean .09 on the GPU delegate, .045 on the CPU; the selfie's .005). The bench's other
 *  mapping, hair + skins + clothes (1 − background − "others"), kept the empty dark chair all the same, cut a held phone
 *  and scored lower (IoU .831 vs .845, flicker 2.2 vs 1.9 %). */
const LO = 0.1
export function person(background: Float32Array): Float32Array {
  return background.map((v) => Math.min(1, Math.max(0, (1 - LO - v) / (1 - 2 * LO))))
}

/** The Fast Guided Filter's knobs (camera.ts fgfPass; He & Sun 2015, s = the camera/mask ratio, 4 at 1280×720 → 320×180):
 *  the box radius in mask texels (2 = 8 px at 720p) and ε (on luma 0..1; larger = softer, fewer holes at textured hands). */
export const FGF_R = 2
export const FGF_EPS = 1e-4

/** 0..1 confidence → u8: 0→0, 1→255, .5→128, out-of-range clamps. A fresh ArrayBuffer (transferable). */
export function quantize(f32: Float32Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(f32.length)
  for (let i = 0; i < f32.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(f32[i] * 255)))
  return out
}
