import type { Value } from '../fx/types'
import { echoSkinBind } from './echoSkinMotion'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const unzipBind = { drop: firstLightBind.soar, kick: firstLightBind.swell, bass: echoSkinBind.bass }

export function unzipMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let armed = false, travel = 0, time = 0, phase = 0, pitch = 0, speed = 0, last = 0
  return (music: MusicFrame, dt: number, bpm: number, v: Readonly<Record<string, Value>>) => {
    // A drop already high when this layer comes in belongs to the previous shot.
    if (+v.drop < .15 || music.manualDrop?.action === 'start') armed = true
    const held = tail({ ...music, bpm, drop: armed ? +v.drop : 0, hold: +v.hold })
    const rate = +v.rate, step = Math.min(240, Math.max(60, bpm || 150)) * rate / 60
    travel = Math.min(1, Math.max(0, travel + music.dt * step * (held ? 1.58 : -.46)))
    const uOpen = Math.max(+v.reveal, smooth(travel))
    returning(music.manualDrop, uOpen > +v.reveal)
    time += dt * rate
    phase = uOpen ? phase + dt*step : 0
    const kick = +v.kick * +v.tension, bass = +v.bass * +v.tension
    // Throw down, recoil, then leave enough room below the hinge to read
    // the individual kick strokes. The groove latch never follows a stroke.
    const pulse = Math.sin(Math.PI*phase)
    const tug = Math.min(96, 73*kick + (18 + 20*pulse)*bass)
    const snap = held ? (62-.37*tug)*Math.exp(-11*(phase-.65)**2) : 0
    const slider = 550 + (227+tug+snap)*uOpen + 6*(kick+.54*bass)
      + 1.6*Math.sin(2.65*time) + kick*3*Math.sin(51*time)
    const angle = .865 + .006*bass + .008*Math.sin(1.68*time)
      + uOpen*(.044*bass-.042+.018*pulse*bass)

    // Damped hinge. The carriage accelerates under the pull, then the pull
    // overshoots its stop. The spring has a closed form at either display rate.
    const impulse = .8*Math.abs(uOpen - last)/Math.max(.01, music.dt*step*2.4)
    const goal = Math.min(1.1, .034 + .24*kick + .12*bass + uOpen*(.19+.21*bass+.44*kick) + impulse)
    const t = Math.min(.1, dt*rate), c = Math.cos(15*t), s = Math.sin(15*t)
    const x = pitch - goal, decay = Math.exp(-6*t)
    pitch = Math.max(0, goal + decay*(x*c + (speed + 6*x)*s/15))
    speed = pitch === 0 ? 0 : decay*(speed*c - (6*speed + 261*x)*s/15)
    last = uOpen
    const swing = (.022 + .06*kick + .11*pitch)*Math.sin(time*5.3) + .016*bass*Math.sin(15*time)
      + .094*uOpen*bass*pulse
    return { uOpen, slider, angle, pitch, swing, kick, bass, time, phase }
  }
}
