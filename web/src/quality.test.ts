import { describe, expect, test } from 'vitest'
import {
  badge, createGovernor, flipProfile, nextMode, noteWebgpuMs, outputFor, PROFILES, profileOf, profileWord, startProfile,
  type Governor, type Profile,
} from './quality'

const VSYNC = 1000 / 60

/** Feeds `frames` frames after time t (ms), `delta(k)` apart, JS time `jsMs`; returns the last frame's time. */
function run(g: Governor, t: number, frames: number, delta: (k: number) => number = () => VSYNC, jsMs = 4) {
  for (let k = 0; k < frames; k++) g.frame((t += delta(k)), jsMs)
  return t
}
/** 2 s at 60 Hz where frames 10, 30, 50, 70 and 90 miss a vsync (33 ms deltas): 5 late frames. */
const missing5 = (k: number) => (k % 20 === 10 && k < 100 ? 2 * VSYNC : VSYNC)

describe('governor', () => {
  test('60 Hz clean for 10 s: scale stays 1, no drops, refresh = the vsync period', () => {
    const g = createGovernor()
    run(g, 0, 721)
    expect(g.scale).toBe(1)
    expect(g.drops).toBe(0)
    expect(g.refreshMs).toBeCloseTo(VSYNC, 6)
  })

  test('33 ms deltas (Energy Saver): refresh ≈ 33 ms and no drops', () => {
    const g = createGovernor()
    run(g, 0, 300, () => 2 * VSYNC)
    expect(g.refreshMs).toBeCloseTo(2 * VSYNC, 6)
    expect(g.drops).toBe(0)
  })

  test('5 late frames in 2 s while GPU-bound step down ×0.85; repeated windows floor at 0.6; reset restores', () => {
    const g = createGovernor()
    let t = run(g, 0, 121) // warm-up: 2 s of clean 60 Hz
    t = run(g, t, 120, missing5)
    expect(g.drops).toBe(5)
    expect(g.scale).toBeCloseTo(0.85, 9)
    for (let w = 0; w < 4; w++) t = run(g, t, 120, missing5)
    expect(g.scale).toBe(0.6)
    g.reset() // a mode change, e.g. to 30: the old 60 Hz deltas must not make every 33 ms frame late
    expect([g.scale, g.drops]).toEqual([1, 0])
    run(g, t, 120, () => 2 * VSYNC)
    expect(g.drops).toBe(0)
  })

  test('late frames while CPU-bound (median JS 14 ms) count as drops but never step down', () => {
    const g = createGovernor()
    let t = run(g, 0, 121) // warm-up: 2 s of clean 60 Hz
    for (let w = 0; w < 3; w++) t = run(g, t, 120, missing5, 14)
    expect(g.drops).toBe(15)
    expect(g.scale).toBe(1)
  })

  test('10 s with no late frame after a step-down probes ×1.1, capped at 1', () => {
    const g = createGovernor()
    let t = run(g, 0, 121) // warm-up: 2 s of clean 60 Hz
    t = run(g, t, 120, missing5) // the last late frame is 0.5 s before the end
    t = run(g, t, 540) // 9.5 s calm
    expect(g.scale).toBeCloseTo(0.85, 9)
    t = run(g, t, 60) // 10.5 s calm
    expect(g.scale).toBeCloseTo(0.935, 9)
    t = run(g, t, 600) // the next probe after another 10 s: a probe that held does not back off
    expect(g.scale).toBe(1)
    run(g, t, 1200)
    expect(g.scale).toBe(1)
  })

  test('a late frame within 2 s of a step-up fails the probe: the next probe needs 20 s', () => {
    const g = createGovernor()
    let t = run(g, 0, 121) // warm-up: 2 s of clean 60 Hz
    t = run(g, t, 120, missing5)
    t = run(g, t, 600) // the probe fires ≈0.5 s before the end
    expect(g.scale).toBeCloseTo(0.935, 9)
    t = run(g, t, 1, () => 2 * VSYNC) // late, < 2 s after the step-up
    t = run(g, t, 60 * 19) // 19 s calm: 10 s no longer suffices
    expect(g.scale).toBeCloseTo(0.935, 9)
    run(g, t, 90) // 20.5 s calm
    expect(g.scale).toBe(1)
  })

  test('jsMs: the median of the last 120 JS times, 0 before 120 samples', () => {
    const g = createGovernor()
    let t = run(g, 0, 120) // 119 samples at 4 ms: the first frame only starts the clock
    expect(g.jsMs).toBe(0)
    t = run(g, t, 1)
    expect(g.jsMs).toBe(4)
    run(g, t, 120, undefined, 12)
    expect(g.jsMs).toBe(12)
  })

  test('P-U7 the GPU cost input = gpuMs + the WebGPU term (N4): GL timer 1.0 ms + WebGPU p95 3.0 ms = 4.0 ms', () => {
    const g = createGovernor()
    const t = run(g, 0, 10)
    noteWebgpuMs(3)
    g.frame(t + VSYNC, 4, 1)
    expect(Math.abs(g.gpuCostMs - 4)).toBeLessThanOrEqual(0.01)
  })

  test('P-U8 no WebGPU term (no timestamp-query): 5 late frames in 2 s still step down ×0.85 on late frames alone', () => {
    const g = createGovernor()
    run(g, run(g, 0, 121), 120, missing5) // 2 s clean warm-up, then 2 s with 5 late frames; no native reports a term
    expect(g.webgpuMs).toBe(0)
    expect(g.scale).toBeCloseTo(0.85, 9)
  })

  test('a frame without a WebGPU report reads 0: reports add up within a frame and never carry over', () => {
    const g = createGovernor()
    const t = run(g, 0, 10)
    noteWebgpuMs(1.5)
    noteWebgpuMs(1.5) // two WebGPU layers in one frame
    g.frame(t + VSYNC, 4, 1)
    expect([g.webgpuMs, g.gpuCostMs]).toEqual([3, 4])
    g.frame(t + 2 * VSYNC, 4, 1)
    expect([g.webgpuMs, g.gpuCostMs]).toEqual([0, 1])
  })
})

describe('modes', () => {
  test('Q cycles 60A → 60F → 30 → 60A', () => {
    expect([nextMode('60-adaptive'), nextMode('60-full'), nextMode('30')]).toEqual(['60-full', '30', '60-adaptive'])
  })

  test('outputFor: 60F and 30 the base, always even; 30 renders every other frame', () => {
    expect(outputFor('60-full', 1755, 877)).toEqual({ w: 1756, h: 878, everyOtherFrame: false })
    expect(outputFor('30', 2880, 1864)).toEqual({ w: 2880, h: 1864, everyOtherFrame: true })
  })

  test('T-HW8 outputFor 60A: the 60F size, but at most 1920 × 1080 px (floored to even, the aspect kept)', () => {
    const at = (w: number, h: number) => {
      const o = outputFor('60-adaptive', w, h)
      expect(o.everyOtherFrame).toBe(false)
      return [o.w, o.h]
    }
    expect(at(1920, 1080)).toEqual([1920, 1080])
    expect(at(3840, 2160)).toEqual([1920, 1080])
    expect(at(2560, 1440)).toEqual([1920, 1080])
    expect(at(3456, 2236)).toEqual([1790, 1158])
    expect(at(3456, 2234)).toEqual([1790, 1156]) // H2's viewport; round would give 1792 × 1158 = 2 075 136 px
    expect(at(1280, 720)).toEqual([1280, 720])
    expect(at(1755, 877)).toEqual([1756, 878])
    expect(at(0, 0)).toEqual([0, 0])
    const CAP = 1920 * 1080
    for (let i = 0; i < 46; i++)
      for (let j = 0; j < 44; j++) { // 2 024 bases, width 640-7680, height 360-4320, odd sides too
        const bw = 640 + Math.round((i * 7040) / 45)
        const bh = 360 + Math.round((j * 3960) / 43)
        const [w, h] = at(bw, bh)
        const full = outputFor('60-full', bw, bh)
        const base = `${bw}x${bh} → ${w}x${h}`
        expect((w % 2) + (h % 2), base).toBe(0)
        expect(w * h, base).toBeLessThanOrEqual(CAP)
        if (full.w * full.h > CAP) {
          expect(w * h, base).toBeGreaterThanOrEqual(0.99 * CAP)
          expect(Math.abs(w / h / (bw / bh) - 1), base).toBeLessThan(0.01)
        } else expect([w, h], base).toEqual([full.w, full.h])
      }
  })

  test('the badge reads mode · scale · drops', () => {
    expect(badge({ quality: '60-adaptive', scale: 0.8, drops: 3 })).toBe('60A · 0.80× · 3 опозд. кадр.')
  })
})

/** design_hw_profiles_2026-12-13_response4.md §2, the 23 rows verbatim. Src: c = the castle.io corpus, a = ANGLE's
 *  nvidia_1660_linux.json, r = this repo's harness records, b = Bugzilla 1566811, s = skeptic §1.1, x = composed (G8). */
const GPUS: [string, Profile][] = [
  ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1070 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, Vulkan 1.1.119 (NVIDIA GeForce GTX 1660 (0x00002184)), NVIDIA-440.100.0.0)', 'full'], // a
  ['ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar', 'full'], // c
  ['ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (AMD, Radeon RX 580 Series Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // c
  ['ANGLE (NVIDIA, NVIDIA RTX A2000 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'full'], // x
  ['ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)', 'light'], // r
  ['ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)', 'light'], // c
  ['Apple GPU', 'light'], // c
  ['ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'light'], // c
  ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL ES 3.2)', 'light'], // c
  ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001636) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'light'], // c
  ['ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics (0x000015D8) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'light'], // c
  ['AMD Radeon(TM) RX Vega 10 Graphics', 'light'], // b
  ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'light'], // c
  ['WebKit WebGL', 'light'], // r
  ['Mozilla', 'light'], // s
  ['', 'light'],
]
const [GTX] = GPUS[0] // row 1
const [M4] = GPUS[11] // row 12: this Mac

describe('profiles', () => {
  test('T-HW1 profileOf: the 23-row string table', () => {
    for (const [s, p] of GPUS) expect(profileOf(s), s).toBe(p)
  })

  test('T-HW2 profileOf: workstation RTX names read Full (C21)', () => {
    // composed from product names, not verbatim (G8)
    for (const s of [
      'ANGLE (NVIDIA, NVIDIA Quadro RTX 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (NVIDIA, NVIDIA RTX 4000 Ada Generation Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (NVIDIA, NVIDIA RTX PRO 6000 Blackwell Workstation Edition Direct3D11 vs_5_0 ps_5_0, D3D11)',
    ])
      expect(profileOf(s), s).toBe('full')
  })

  test('T-HW3 startProfile: a stored light / full is a hand pick; any other value detects', () => {
    expect(startProfile('full', M4)).toEqual({ profile: 'full', picked: true })
    expect(startProfile('light', GTX)).toEqual({ profile: 'light', picked: true })
    expect(startProfile(null, GTX)).toEqual({ profile: 'full', picked: false })
    for (const s of [null, '', 'auto']) expect(startProfile(s, M4)).toEqual({ profile: 'light', picked: false })
  })

  test('T-HW4 flipProfile: the other profile, a hand pick unless it is the detected one; profileWord', () => {
    expect(flipProfile('light', M4)).toEqual({ profile: 'full', picked: true })
    expect(flipProfile('full', M4)).toEqual({ profile: 'light', picked: false })
    expect(flipProfile('full', GTX)).toEqual({ profile: 'light', picked: true })
    expect(flipProfile('light', GTX)).toEqual({ profile: 'full', picked: false })
    expect([profileWord('light', false), profileWord('full', false), profileWord('light', true), profileWord('full', true)])
      .toEqual(['Light', 'Full', 'Light*', 'Full*'])
  })

  test('T-HW5 PROFILES: Light .6-.75, Full .6-1; Full steps exactly like the default governor', () => {
    expect(PROFILES).toEqual({ light: { min: 0.6, max: 0.75 }, full: { min: 0.6, max: 1 } })
    const a = createGovernor(PROFILES.full)
    const b = createGovernor()
    let t = run(a, 0, 121) // warm-up: 2 s of clean 60 Hz
    run(b, 0, 121)
    expect(a.scale).toBe(b.scale)
    for (let w = 0; w < 5; w++) {
      run(b, t, 120, missing5)
      t = run(a, t, 120, missing5)
      expect(a.scale).toBe(b.scale)
    }
  })

  test("T-HW6 Light on today's rules: starts at .75, steps ×0.85 to the floor .6, probes ×1.1 back to .75", () => {
    const g = createGovernor(PROFILES.light)
    expect(g.scale).toBe(0.75)
    let t = run(g, 0, 121) // warm-up: 2 s of clean 60 Hz
    t = run(g, t, 120, missing5)
    expect(g.scale).toBeCloseTo(0.6375, 9)
    t = run(g, t, 120, missing5)
    expect(g.scale).toBe(0.6) // 0.6375 × 0.85 is under the floor
    for (let w = 0; w < 2; w++) {
      t = run(g, t, 120, missing5)
      expect(g.scale).toBe(0.6)
    }
    t = run(g, t, 540) // the last late frame is 0.5 s before the window's end: 9.5 s calm
    expect(g.scale).toBe(0.6)
    t = run(g, t, 60) // 10.5 s calm: the probe
    expect(g.scale).toBeCloseTo(0.66, 9)
    t = run(g, t, 600)
    expect(g.scale).toBeCloseTo(0.726, 9)
    t = run(g, t, 600) // 0.726 × 1.1 is above the ceiling
    expect(g.scale).toBe(0.75)
    run(g, t, 1200)
    expect(g.scale).toBe(0.75)
  })

  test('T-HW7 reset(range): the range holds for this reset and every later one', () => {
    const g = createGovernor()
    let t = run(g, run(g, 0, 121), 120, missing5) // 5 drops, scale 0.85
    g.reset(PROFILES.light)
    expect([g.scale, g.drops]).toEqual([0.75, 0])
    t = run(g, t, 121) // warm-up
    for (let w = 0; w < 2; w++) t = run(g, t, 120, missing5)
    expect(g.scale).toBe(0.6)
    g.reset()
    expect(g.scale).toBe(0.75)
    g.reset(PROFILES.full)
    expect(g.scale).toBe(1)
  })
})
