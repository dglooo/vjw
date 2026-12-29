import type { Value } from '../fx/types'
import { densityBind, type Density } from './density'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const exchangeBind = { ...densityBind, drop: firstLightBind.soar }

export function exchangeMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let held = false, age = 5, from = 0, to = 0, turn = 0, wake = 0, grip = 0
  let kick = 0, snare = 0, jab = 0, crack = 0, spray = 0, clock = 0
  return (music: MusicFrame, d: Density, dt: number, bpm: number, v: Readonly<Record<string, Value>>) => {
    const on = tail({ ...music, bpm, drop: +v.drop, hold: +v.hold })
    const reset = d.reset || music.manualDrop?.reset
    if (reset) {
      held = false
      age = 5
      from = to = turn = wake = grip = kick = snare = jab = crack = spray = clock = 0
    }
    const drive = (x: number) => reset ? 0 : Math.min(1, x * +v.intensity)
    const k = drive(d.kick), s = drive(d.snare), hats = drive(d.hats)
    const sub = drive(d.sub), mid = drive(d.mid), voices = drive(d.density)
    const accent = (k > .38 && k - kick > .14) || (s > .5 && s - snare > .18)
    kick = k
    snare = s
    const follow = (x: number, y: number, decay: number) => y + (x - y) * Math.exp(-music.dt * (y > x ? 72 : decay))
    jab = follow(jab, k, 9)
    crack = follow(crack, s, 11)
    spray = follow(spray, hats, 12)

    const t = Math.min(.1, dt) * +v.rate
    const beats = t * Math.min(240, Math.max(60, bpm || 150)) / 60
    age += beats
    // Integer half turns are parked poses. Release takes the closest route
    // back to an even half turn, including during a crossing.
    if (on !== held || (on && age >= 3.65 && accent)) {
      age = 0
      from = turn
      to = on ? Math.floor(turn) + 1 : 2 * Math.round(turn / 2)
      held = on
    }
    turn = from + (to - from) * smooth(held ? (age - .32) / 1.76 : age / 1.68)
    wake += (turn - wake) * (1 - Math.exp(-beats / (.57 * +v.tail)))
    grip = Math.min(1, Math.max(0, grip + beats * (held ? 2.8 : -.78)))
    returning(music.manualDrop, !held && (turn !== to || grip > 0 || Math.abs(turn - wake) > .012))

    const travel = +v.travel
    const gap = .018 + travel * (.067 - .019 * sub) * (1 - .96 * jab) * (1 - .46 * smooth(grip))
    clock = (clock + t * (.008 + .069 * sub + .18 * jab + .11 * voices)) % 64
    return {
      uTurn: turn % 2, uLag: turn - wake, uGap: gap, uClock: clock, uTravel: travel, uTail: +v.tail,
      uPitch: .342 + .022 * mid - .037 * jab, uRoll: .156 + .072 * drive(d.reese) - .098 * sub - .08 * crack,
      uSpray: spray, uVoices: voices,
    }
  }
}
