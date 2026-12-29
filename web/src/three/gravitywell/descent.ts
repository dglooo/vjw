import type { pelagiaMotion } from '../../scenes/pelagiaMotion'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>

// Measure travel in metres on the layer clock, so a changing bass level
// controls speed without ever teleporting the camera to a new position.
export function descent() {
  let last=0, previous=0, distance=0, stride=0
  return (p:Pose, strength:number) => {
    const { uClock:t, uFlow:flow, uOpen:open }=p
    const dt=t-last, motion=flow-previous
    const music=Math.max(0,motion-(.72+.66*open)*dt)*strength
    last=t
    previous=flow
    distance+=(.42+2.75*open)*dt+(.53+1.31*open)*music
    stride+=dt*(1.08+.38*open)+.35*music
    const kick=strength*Math.exp(-9*Math.min(...p.uStrokes))
    const roll=.216+.043*Math.sin(t*.41)+open*(Math.PI*.5+.062*Math.sin(.64*t))
    return { distance, stride, kick, roll }
  }
}
