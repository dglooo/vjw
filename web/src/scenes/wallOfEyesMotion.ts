import type { PointsState } from '../camera/points'
import { trackedFace } from './faceKit'
import { firstLightBind, smooth } from './flight'
import { membraneBind } from './membraneMotion'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const eyesBind = { ...membraneBind, hats: firstLightBind.spray }

// Surveyed A01 in source pixels, Y down. Pupil centre, limbus radius, half
// aperture. Each lid is measured at left, centre and right, plus centre slope.
const sockets = [
  [173,122,65,123, 140,68,136,  0, 171,188,164, 0],
  [533,139,46, 93, 157,105,141,-9, 177,181,157,-5],
  [859,123,74,124, 132,64,127, -2, 178,196,164,-4],
  [1210,123,55,108,134,82,121, -5, 157,171,148,-3],
  [1555,118,51,95, 135,80,119,-10, 159,166,141,-4],

  [155,363,53, 97, 363,322,375,12, 387,409,395, 6],
  [497,358,71,123, 366,307,358,-2, 400,422,386,-3],
  [840,367,48, 94, 364,331,379,10, 393,410,400, 4],
  [1164,375,51,108,401,337,368,-22,417,421,390,-6],
  [1523,362,55,113,375,320,359,-7, 396,415,383,-2],

  [172,587,54,107, 598,544,591, 1, 622,640,607,-2],
  [522,590,51,106, 610,552,598,-2, 630,638,620,-2],
  [855,581,56,110, 590,537,581, 1, 621,632,614,-1],
  [1181,595,50,104,611,559,599, 2, 628,645,617,-3],
  [1521,582,51,103,590,541,584, 1, 618,631,607,-1],

  [165,813,61,122, 820,765,829, 6, 852,873,847, 2],
  [514,818,52,106, 834,778,826,-2, 856,868,845,-3],
  [854,816,52,106, 826,779,815,-6, 855,869,849,-3],
  [1177,824,51,99, 836,790,832, 0, 861,872,851,-1],
  [1508,809,61,119,819,758,805,-6, 854,872,837,-2],
]
const survey = (offset: number) => new Float32Array(sockets.flatMap(row => row.slice(offset, offset + 4)))
export const wall = { uEye: survey(0), uUpper: survey(4), uLower: survey(8) }

interface Live { face: PointsState['face']; xf: Float32Array; now: number; follow: number }

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const { exp, sin, cos, tanh } = Math

export function wallOfEyesMotion() {
  const tail = musicTail(), returning = visibleReturn(), pose = new Float32Array(sockets.length * 4)
  let time = 0, beats = 0, open = 0, age = 0, tracking = 0, x = 0, y = 0
  return (music: MusicFrame, dt: number, bpm: number, drop: number, hold: number, reveal: number,
    rate: number, gaze: number, bass: number, kick: number, hats: number, live?: Live) => {
    const held = tail({ ...music, bpm, drop, hold })
    const goal = held ? 1 : reveal
    open += Math.max(-music.dt * 1.2, Math.min(goal - open, music.dt * 5))
    returning(music.manualDrop, open > reveal)
    if (open === 0) age = 0
    else age += dt * rate
    time += dt * rate
    beats += dt * rate * (bpm || 130) / 60

    // Invert the same mirror and crop as the operator's camera. Track the
    // midpoint between the eye corners, leaving the stage to the sculpture.
    let weight = 0
    if (live && trackedFace(live.face, live.now) && live.xf[0] && live.xf[1]) {
      const { pts, on } = live.face
      const [sx, sy, ox, oy] = live.xf
      const k = tracking ? 1 - exp(-music.dt * 17) : 1
      x = mix(x, ((pts[99] + pts[789]) * .5 - ox) / sx, k)
      y = mix(y, ((pts[100] + pts[790]) * .5 - oy) / sy, k)
      weight = on * live.follow
    }
    tracking = mix(tracking, weight, 1 - exp(-music.dt * (weight ? 12 : 5)))
    const targetX = mix(1.16 * tanh(2 * cos(1.55 * age) + .64 * sin(2.7 * age)), 2 * x - 1, tracking)
    const targetY = mix(.77 * sin(1.92 * age - .55), 2 * y - 1, tracking)

    for (let i = 0; i < sockets.length; i++) {
      const [cx, cy] = sockets[i], u = cx / 836 - 1, v = cy / 470.5 - 1
      const seed = i * 2.39996
      const wander = time * (.51 + .19 * cos(seed)) + (i * .765 + .1) % 1
      const stop = Math.floor(wander), dart = smooth((wander - stop) * 18)
      const read = (k: number) => mix(sin(seed + k * stop), sin(seed + k * (stop + 1)), dart)
      const wave = sin(1.62 * beats - 4 * u - 1.8 * v)
      const focus = smooth((open - .27 * (u + 1)) / .46)
      const dx = mix(.25 * read(2.14) + (.085 + bass * .17) * wave, targetX - u, focus)
      const dy = mix(.31 * read(3.81) + .15 * sin(time + seed), targetY - v, focus)
      // Aim each globe from its own socket at one point in front of the wall.
      // Eye rotations remain bounded even for a tracked face beyond the crop.
      const k = 4 * i
      pose[k] = .54 * tanh(gaze * (dx + .016 * sin(seed + 8 * time) + hats * .04 * wave))
      pose[k + 1] = .31 * tanh(gaze * (dy + .024 * sin(seed + 5 * time)))
      const period = 4.5 + 1.3 * cos(seed)
      const idle = (time + i * 2.517 + .75) % period
      const ripple = (age + 6.1 - .95 - .61 * u - .82 * v + .074 * sin(seed)) % 6.1
      const blink = (t: number) => smooth(t / .083) - smooth((t - .112) / .164)
      pose[k + 2] = mix(blink(idle), blink(ripple), focus)
      pose[k + 3] = .294 + .022 * sin(time * 1.52 + seed) + .107 * focus
        + (.079 + .051 * focus) * bass + .078 * kick + .024 * wave * focus
    }
    return { pose, time, open, age, targetX, targetY }
  }
}
