import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute } from 'three'
import type { gait, Pose } from './gait'

// Store actual emission points. Old breath stays in the valley as the neck recoils.
export function breath(tile: boolean) {
  const frequency = tile ? 13 : 24
  const count = Math.floor(2.63*frequency)
  const puffs = new BufferGeometry()
  const origin = new Float32BufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage)
  const plume = new Float32BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
  puffs.setAttribute('aOrigin',origin)
  puffs.setAttribute('aJet',plume)
  puffs.setDrawRange(0,count)
  let last = -Infinity
  function emit(p: Pose, { muzzle, head, alert }: ReturnType<typeof gait>) {
    const end = Math.floor(p.uClock*frequency)
    if (last === end) return
    for (let i = Math.max(last+1,end-count+1); i<=end; i++) {
      const k = (i+count)%count
      const s = i/frequency
      const calm = Math.max(0,Math.sin(1.76*s+2.14))
      const heave = Math.max(0,Math.sin(3.48*p.uWave+.35))
      const lungs = (calm+(heave-calm)*p.uOpen)**.73
      origin.setXYZW(k,muzzle.x,muzzle.y,muzzle.z,s)
      const jet = (.063+.92*lungs+.117*p.uPressure)*(.023+.977*alert)
      plume.setXYZ(k,jet,p.uOpen*(.13+.87*lungs),head.elements[1])
    }
    last = end
    origin.needsUpdate = plume.needsUpdate = true
  }
  return { puffs, emit }
}
