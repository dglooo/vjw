import type { Value } from '../fx/types'
import { densityBind, type Density } from './density'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const jawsBind = { drop: firstLightBind.soar, ...densityBind }

export function jawsMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let kick = 0, snare = 0, hat = 0, x = 0, y = 0, dust = 0
  let left = 0, top = 0, squeeze = 0, held = false
  let openX = false, age = 0, force = 0, dx = 0, dy = 0
  return (d: Density, m: MusicFrame, bpm: number, v: Readonly<Record<string, Value>>, dt: number) => {
    const reset = d.reset || m.manualDrop?.reset
    const on = tail({ ...m, bpm, drop: +v.drop, hold: +v.hold })
    if (reset) {
      kick = snare = hat = x = y = dust = left = top = squeeze = age = force = dx = dy = 0
      held = openX = false
    }
    const drive = (a: number) => reset ? 0 : Math.min(1, a * +v.intensity)
    const k = drive(d.kick), s = drive(d.snare), h = drive(d.hats)
    const sub = drive(d.sub), mid = drive(d.mid), bass = drive(d.reese), voices = drive(d.density)
    const recoil = +v.recoil, stroke = +v.travel
    const follow = (a: number, b: number, attack: number, release: number) =>
      b + (a - b) * Math.exp(-m.dt * (b > a ? attack : release / recoil))
    x = follow(x, k, 92, 9)
    y = follow(y, s, 85, 11)
    dust = follow(dust, h, 86, 16)

    // Pinch first. Each subsequent musical accent releases one pair, never both.
    age += m.dt * Math.min(240, Math.max(60, bpm || 150)) / 60
    if (on && !held) {
      age = force = dx = dy = 0
      openX = false
    }
    const drum = k - kick > .18 || s - snare > .18
    if (on && age > .32 && (drum || (age > .46 && h - hat > .32))) {
      age = 0
      openX = !openX
      force = drum ? .65 + .35 * Math.max(k, s) : .72 * h
    }
    kick = k
    snare = s
    hat = h
    held = on
    const spread = force * (1 - smooth((age - .12) / (.66 * recoil)))
    dx = follow(dx, openX ? spread : 0, 48, 42)
    dy = follow(dy, openX ? 0 : spread, 48, 42)
    squeeze = Math.max(0, Math.min(1, squeeze + m.dt * (on ? 21 : -3.6 / recoil)))
    returning(m.manualDrop, squeeze > 0)
    const grip = smooth(squeeze)
    const gapX = .083 + stroke * (.19 * (1 - x) + .019 * (1 - sub))
    const gapY = .098 + stroke * (.145 * (1 - y) + .019 * (1 - mid))
    const uGap = [
      gapX + grip * (.038 + stroke * .354 * dx - gapX),
      gapY + grip * (.044 + stroke * .282 * dy - gapY),
    ]

    // Quantised grain velocities wrap on whole cycles of these two clocks.
    const t = Math.min(.1, dt) * +v.rate
    left = (left + t * (.028 + .18 * sub + .31 * x + .09 * voices + .17 * grip)) % 64
    top = (top + t * (.031 + .21 * mid + .38 * y + .12 * voices + .21 * grip)) % 64
    return { uGap, uClock: [left, top], uRelief: [sub, bass], uDebris: [dust, voices] }
  }
}
