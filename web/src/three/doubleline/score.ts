import type { Value } from '../../fx/types'
import type { Sync } from '../../audio/sync'
import { musicTail, type MusicFrame } from '../../scenes/musicTail'
import { smooth } from '../../scenes/flight'

const { min, max, exp, floor } = Math

// The cut clock keeps travelling through the stops. Rain, road and walker share the second clock.
export function score() {
  const sustain = musicTail(), kicks = new Float32Array(4).fill(9)
  let last = NaN, audio = NaN, live = 0, armed = false, open = false, curl = 0, close = 0
  let start = 0, wound = 0, foot = 0, mark = 0, markAt = 0
  let shot = 0, progress = 0, age = 9, fall = 9, sim = 0, eye = 0, freeze = 0
  let kick = 0, snare = 0, hats = 0, spray = 9, slot = 0, pressure = 0, build = 0, force = 1
  return (time: number, sync: Sync, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const hand = music.manualDrop, sound = music.now - audio, gap = time - last
    const reset = !!hand?.reset || sound < 0 || sound > .5 || !(gap >= 0 && gap <= .5)
    const dt = reset ? 0 : gap, bpm = min(240, max(60, sync.bpm || 174))
    last = time
    audio = music.now
    if (reset) {
      kicks.fill(9)
      armed = open = false
      kick = snare = hats = shot = progress = curl = close = freeze = pressure = build = sim = eye = 0
      age = spray = fall = 9
      start = wound = foot = mark = markAt = 0
    }
    live = sound === 0 ? live + music.dt : 0
    const mute = music.silent || live > .06
    if (+v.drop <= .15 || hand?.action === 'start') armed = true
    const held = sustain({ ...music, bpm, hold: +v.hold, drop: armed ? +v.drop : 0 })
    const impact = held && !open
    if (impact) {
      progress = shot = age = freeze = 0
      start = curl > 0 ? curl : .57
      fall = 9
    } else if (!held && open) {
      fall = 0
      close = curl
      progress = shot = 0
      armed = false
    } else {
      // Integrate a fraction of the shot so a live change of cadence never jumps the lens.
      progress += dt * bpm / (240 * min(16, max(1, Math.round(+v.bars || 2))))
      fall += dt
    }
    open = held
    if (progress >= 1 - 1e-9 && fall > .72) {
      progress = max(0, progress - 1)
      shot++
    }
    const k = mute ? 0 : +v.kick, s = mute ? 0 : +v.snare, h = mute ? 0 : +v.hats
    if (s >= .45 && snare < .45 && age > .5 && fall > .72) freeze = .09
    eye += dt * (freeze > 0 ? 3.4 : 1)
    const step = max(0, dt - freeze)
    freeze = max(0, freeze - dt)
    const d = step * +v.rate
    sim += d
    if (!impact) age += step
    if (open) curl = start + (1 - start) * smooth(age / .176)
    else curl = close * (1 - smooth(fall / .72))
    if (hand && curl > 0) hand.busy = true

    for (let i = 0; i < 4; i++) kicks[i] += d
    if (impact || (k > .38 && k > kick + .12 && !reset)) {
      slot = (slot + 1) % 4
      kicks[slot] = 0
      force = impact || floor(sync.bar * 4 + .22) % 2 === 0 ? 1 : .66
    }
    spray = h >= .36 && h - hats > .1 ? 0 : spray + d
    kick = k
    snare = s
    hats = h
    const bass = mute ? 0 : .45 * +v.bass + .35 * +v.subBody + .2 * +v.sub
    pressure += (bass - pressure) * (1 - exp(-step / (bass > pressure ? .08 : .34)))
    build += ((open || mute ? 0 : +v.build) - build) * (1 - exp(-step * (open ? 24 : 8)))
    const hit = kicks[slot], dip = force * 1.65 * (exp(-hit * 7) - exp(-hit * 34))
    // Lift the toe between impacts. A real kick cuts the rise short and stamps the boot.
    const rocking = .22 + .7 * (.5 + .5 * Math.sin(sim * 3.9))
    const lift = max(build, rocking * smooth((hit - .13) / .34)) * smooth((fall - .92) / .4)
    foot = impact ? 0 : foot + ((open ? 0 : lift) - foot) * (1 - exp(-step * (hit < .12 ? 57 : 14)))
    wound = open ? max(wound, smooth(age / .2)) : min(wound, curl)
    const late = open && shot % 5 === 4
    if (late && markAt === 0) markAt = sim
    if (!late) markAt = 0
    if (late) mark = smooth((sim - markAt - .28) / .73)
    else if (open) mark = 0
    return { curl, wound, foot, mark, sim, eye, age, fall, shot, u: progress, open, kicks, hit, dip, spray, pressure, build }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
