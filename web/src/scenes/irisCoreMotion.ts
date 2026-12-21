import type { MaskStats } from '../camera/smooth'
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

// Fit the mask to the portrait plane in reactor space. Its top stays just above
// the axle and its lower crop stays out of frame, even with an off-centre DJ.
export function irisPortrait() {
  let cx = .5, top = 0, scale = 0
  return (s: MaskStats, aspect: number, mirror: boolean, dt: number) => {
    const h = s.box[3] - s.box[1]
    if (aspect <= 0 || s.area < .01 || h < .16) {
      scale = 0
      return null
    }
    const k = scale ? 1 - Math.exp(-dt / .22) : 1
    cx += k * (s.cx - cx)
    top += k * (s.box[1] - top)
    scale += k * (h / .66 - scale)
    return [(mirror ? -scale : scale) / aspect, -scale, cx, top + .085 * scale]
  }
}
