import { AREA_MAX, type MaskStats } from '../camera/smooth'
import { heatStep } from '../gl/post'
import { alterEgoBind } from './alterEgoMotion'
import { firstLightBind, smooth } from './flight'

export const irisCoreBind = {
  ...alterEgoBind,
  kick: { ...firstLightBind.swell, attack: 0, release: 0 },
}

// Keep the opening eye quiet until a full dive connects it to the live drums.
export function irisCharge(previous: number, reveal: number) {
  return previous >= 1 ? 1 : smooth((reveal - .65) / .32)
}

// Either drum resets the damped stroke. Only an admitted ⚡ snare can ignite it.
export function irisDischarge() {
  let kickHeld = false, snareHeld = false, age = 1, phase = 0, charge = 0, flare = 0
  return (dt: number, kick: number, snare: number) => {
    const ignite = snare >= .5 && !snareHeld
    if (ignite || (kick >= .5 && !kickHeld)) {
      age = 0
      phase = (phase + 37) % 256
    } else age += dt
    kickHeld = kick >= .5
    snareHeld = snare >= .5
    charge = ignite ? snare : Math.min(snare, charge * Math.exp(-10 * dt))
    flare = heatStep(flare, charge, dt)
    if (age >= .6) return { phase, snap: 0, recoil: 0, flare }
    const snap = Math.exp(-10 * age)
    return { phase, snap, recoil: 1.48 * snap * Math.sin(37 * age), flare }
  }
}

// Iris Core fits the whole cutout to the stage. Short Circuit keeps its axle crop.
export function irisPortrait() {
  let cx = .5, top = 0, scale = 0, source = -1
  return (s: MaskStats, aspect: number, mirror: boolean, dt: number, stage?: number, generation = 0) => {
    const [x0, y0, x1, y1] = s.box
    const h = y1 - y0
    if (aspect <= 0 || s.area < .01 || s.area > AREA_MAX || h < .16 || x1 <= x0) {
      scale = 0
      return null
    }
    const k = scale && source === generation ? 1 - Math.exp(-dt / .22) : 1
    source = generation
    cx += k * (s.cx - cx)
    if (stage) {
      // Ease into a tighter shot, but widen immediately for a raised hand or a quick step.
      const span = stage / aspect
      const fit = Math.max(h, (x1 - x0) / span)
      scale = Math.max(fit / .99, scale + k * (fit / .965 - scale))
      const half = .495 * scale * span
      cx = Math.max(x1 - half, Math.min(x0 + half, cx))
      return [(mirror ? -scale : scale) / aspect, -scale, cx, y1 - .5 * scale]
    }
    top += k * (y0 - top)
    scale += k * (h / .66 - scale)
    return [(mirror ? -scale : scale) / aspect, -scale, cx, top + .085 * scale]
  }
}
