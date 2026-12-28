import type { ManualDrop } from '../frame'
import { smooth } from './flight'
import { visibleReturn } from './musicTail'
import { tensionMotion } from './tensionMotion'

// The shared turn announces admission on the hit, before its eased pose
// moves. Strike immediately and let that turn take over the sustain.
export function dischargeMotion() {
  const move = tensionMotion(), returning = visibleReturn()
  let last = NaN, audio = NaN, busy = false, struck = -Infinity, charge = 0, direction = 1
  return (...args: Parameters<typeof move>) => {
    const [time, bpm, music, v, step] = args
    const hand: ManualDrop = music.manualDrop ?? { action: undefined, owned: false, active: false, reversible: false }
    const pose = move(time, bpm, { ...music, manualDrop: hand }, v, step)
    const field = time - last, sound = music.now - audio
    last = time
    audio = music.now
    if (hand.reset || field < 0 || field > .5 || sound < 0 || sound > .5) {
      struck = -Infinity
      charge = 0
    } else if (+v.drop >= .5 && hand.busy && (!busy || (hand.action === 'start' && hand.active))) {
      struck = pose.uClock
      charge = 1
    } else if (charge > 0) {
      const beats = field * Math.min(240, Math.max(60, bpm || 150)) * +v.rate / 60
      charge = Math.max(0, charge - beats / 2.5)
    }
    busy = !!hand.busy
    // An immediate release can precede even the first step of the shared
    // attack. Keep ownership until the visible return stroke also dies out.
    pose.uOpen = Math.max(pose.uOpen, smooth(charge))
    returning(hand, pose.uOpen > +v.reveal)
    if (pose.uWave[0] === 0) direction = -direction
    const impact = Math.exp(-6.5 * (pose.uClock - struck))
    return { ...pose, impact, direction }
  }
}
