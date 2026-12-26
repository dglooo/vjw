import type { PerspectiveCamera } from 'three'
import type { ManualDrop } from '../../frame'
import { smooth } from '../../scenes/flight'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
export const lens = 1930, horizon = 780, eye = 308000/lens

// The shared musical latch owns direction. Measure the traverse in real
// seconds and retain the exact rail position if D interrupts a repeat.
export function dolly() {
  let last = NaN, audio = NaN, previous = 0, rail = 0, cycle = 0, editing = false
  return (time: number, sound: number, open: number, seconds: number, period: number, reveal: number, hand?: ManualDrop) => {
    const dt = time-last, delta = sound-audio
    const scrub = reveal>0 && open===reveal
    if (scrub || (editing && open===0)) {
      rail = reveal
      cycle = 0
    } else if (hand?.reset || !Number.isFinite(dt) || dt<0 || dt>.5 || delta<0 || delta>.5) {
      rail = cycle = 0
    } else if (!open || open<previous || (hand?.owned && hand.action==='release')) {
      rail = Math.max(0,rail-dt/2.8)
      cycle = 0
    } else if (period>0 && (rail===1 || cycle>0)) {
      cycle = (cycle+dt/Math.max(6,period))%1
      // Rest at the design eye for two fifths of each orbit.
      rail = 1-.65*Math.sin(Math.PI*Math.max(0,(cycle-.4)/.6))**2
    } else {
      rail = Math.min(1,rail+dt/seconds)
      cycle = 0
    }
    last = time
    audio = sound
    previous = open
    editing = scrub
    if (hand && !scrub && rail>0) hand.busy = true
    return smooth(rail)
  }
}

export function track(c: InstanceType<typeof PerspectiveCamera>, aspect: number, align: number, orbit: number, p: Pose) {
  const t = p.uClock, rest = 1-align
  const drift = (Math.sin(.35*t)+.32*Math.sin(.58*p.uFlow))*orbit
  const side = 524*rest + (3+35*rest)*drift
  const h = Math.max(818,Math.min(940,1672/aspect),1250/aspect)
  c.position.set(side,eye+orbit*(1.16*Math.sin(.47*t)-p.uPressure),-12*drift+18*rest)
  c.aspect = aspect
  c.fov = 360/Math.PI*Math.atan(.5*h/lens)
  c.updateProjectionMatrix()
  // Shift the lens to follow the traveller on the opposite bank.
  c.projectionMatrix.elements[8] = -2*(side*lens/4400+Math.max(0,1500-h*aspect)*-.46)/(h*aspect)
  c.projectionMatrix.elements[9] = (2*(horizon-470.5)+Math.min(0,h-940)*.69)/h
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
}
