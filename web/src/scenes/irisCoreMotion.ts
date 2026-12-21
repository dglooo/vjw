import type { MaskStats } from '../camera/smooth'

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
