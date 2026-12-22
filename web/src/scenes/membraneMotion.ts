import type { PointsState } from '../camera/points'
import { choirMotion } from './choirMotion'
import { trackedFace } from './faceKit'
import { firstLightBind } from './flight'
import type { MusicFrame } from './musicTail'

const { buoyancy, swell, soar } = firstLightBind
export const membraneBind = {
  bass: { ...buoyancy, attack: .04, release: .18 },
  kick: { ...swell, attack: .016, release: .095 },
  drop: soar,
}

interface Camera { points: PointsState; aspect: number; mirror: boolean; follow: number }

export function membraneMotion() {
  // The Choir already synchronizes the MusicTail envelope, tempo and three-axis
  // head tracking. Only the rigid pose is transferred to this closed-eyed cast.
  const perform = choirMotion()
  let time = 0, origin = 0, camera = 0
  return (music: MusicFrame, dt: number, bpm: number, drop: number, hold: number,
    reveal: number, rate: number, bass: number, now: number, live?: Camera) => {
    const track = live && live.follow > 0 && trackedFace(live.points.face, now) ? live : null
    const { head, lift, phase } = perform(music, dt, bpm, drop, hold, reveal, rate, 0, bass, now,
      track ? { face: track.points.face, shapes: track.points, expression: 0, aspect: track.aspect,
        mirror: track.mirror, follow: track.follow } : undefined)
    time += dt
    camera += ((track ? track.points.face.on : 0) - camera) * (1 - Math.exp(-music.dt * 5))
    const drift = 1 - camera
    // Reset the wave origin while at rest. A new front always starts at the
    // cheekbones, even when the operator waits many bars for the first drop.
    if (lift === 0) origin = phase
    return {
      open: lift, phase: (phase - origin) * 2.15, time,
      head: [
        .304 * head[0] + drift * (.078 * Math.sin(time * .51) + .028 * Math.sin(time * .87)),
        .35 * head[1] + drift * .044 * Math.sin(time * .62),
        .18 * head[2] + drift * .032 * Math.sin(time * .44),
      ],
    }
  }
}
