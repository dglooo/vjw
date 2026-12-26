import { AREA_MAX, type MaskStats } from '../camera/smooth'
import { smooth } from './flight'
import { visibleReturn, type MusicFrame } from './musicTail'

// Top-down stage heights → top-down camera UVs. Track a moving crown faster on
// the way up so the head cannot overshoot the top during the framing ease.
export function djCrop() {
  let cx = .5, top = 0, scale = 0, source = -1
  return (s: MaskStats, aspect: number, mirror: boolean, dt: number, generation: number, zoom = 1) => {
    const [x0, y0, x1, y1] = s.box
    const h = y1 - y0
    if (!(aspect > 0 && x1 > x0 && h >= .15 && s.area >= .009 && s.area <= AREA_MAX)) {
      scale = 0
      return null
    }
    const ratio = (x1 - x0) * aspect / h
    const height = Math.max(.59, Math.min(1.65, zoom * .83 / (.24 + .83 * ratio)))
    const k = scale && source === generation ? 1 - Math.exp(-dt / .21) : 1
    source = generation
    scale = Math.min(h / .56, scale + k * (h / height - scale))
    cx += k * (s.cx - cx)
    top = Math.min(y0 + .009 * scale, top + k * (y0 - top))
    return [(mirror ? -scale : scale) / aspect, scale, cx, top - .031 * scale]
  }
}

// Follow the admitted reveal. Reverse with the letters even if the fire is
// still catching up to them when the operator releases D.
export function djMantle() {
  const returning = visibleReturn()
  let front = 0, last = 0, audio = NaN
  return (reveal: number, manual: number, rate: number, { now, dt, manualDrop }: MusicFrame) => {
    if (now < audio || now - audio > .5) front = 0
    audio = now
    const closing = !manualDrop?.active && (reveal < last || (manualDrop?.owned && manualDrop.action === 'release'))
    last = reveal
    const target = closing ? manual : reveal
    const step = dt / Math.max(.56, Math.min(.95, .8 / rate))
    front += Math.max(-step, Math.min(step, target - front))
    returning(manualDrop, front > manual)
    return front
  }
}

// Both the contacts and the print use the same moving baselines. Keep the
// bottom bolted down while the kick compresses the headline against it.
export function djType(reveal: number, bass: number, recoil: number) {
  const top = .225 + .283 * reveal - .014 * bass + .018 * recoil
  const bottom = .98 + .006 * bass
  const silver = (bottom - top - .01) * (.563 - .018 * recoil)
  const red = top + silver + .01
  return {
    // Restore solid steel at the same pose on attack and release, independent of kick recoil.
    through: 1 - smooth(reveal / .76),
    rows: [top, silver, red, bottom - red] as const,
    widths: [.928 + .016 * bass + .007 * recoil, .946 + .019 * bass - .009 * recoil] as const,
  }
}
