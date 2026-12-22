// Технокуб · original VeeJay Wizard LED installation.
import { fullscreenProgram } from '../gl/engine'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { alterTurn } from './alterEgoMotion'
import { irisCoreBind } from './irisCoreMotion'
import { frameMusic, weakHold } from './musicTail'
import fs from './technoCube.frag?raw'

export const technoCube: NativeDef = {
  id: 'native/techno-cube', name: 'Технокуб', kind: 'generator', category: 'geometry', credit: 'VeeJay Wizard',
  tags: ['cube', 'techno', 'LED', 'laser', '3D'],
  inputs: [
    { name: 'rate', label: 'speed', type: 'float', min: .5, max: 2, default: 1 },
    weakHold,
    { name: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'orbit', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'laser', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'haze', type: 'float', bindable: false, min: 0, max: 2, default: 1 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create() {
    const draw = fullscreenProgram(fs), reveal = alterTurn()
    let clock = 0, flow = 0, spark = 0
    return {
      draw(f, v, _src, s) {
        const open = reveal(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, frameMusic(f, s))
        const dt = f.dt * +v.rate
        clock += dt
        flow += dt * (.92 + 1.7 * +v.hats + 2.8 * +v.kick)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)

        // Project the highest and lowest opposite vertices to centre the hanging rig through the orbit.
        const orbit = +v.orbit / (.75 + .25 * +v.orbit)
        const yaw = .68 + .10 * open + orbit * (.265 + .063 * open) * Math.sin(.49 * clock - .89)
        const pitch = .36 + orbit * .096 * Math.sin(.41 * clock + .51)
        const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
        const distance = 5.7 - open * .75
        const y = cp + (sy + cy) * sp, z = (sy + cy) * cp - sp
        const top = y / (distance - z), bottom = -y / (distance + z)
        draw({
          uRes: [f.width, f.height], uOpen: open, uClock: clock, uFlow: flow, uSpark: spark,
          uAngles: [sy, cy, sp, cp], uLens: [distance, (.821 + .038 * open) / (top - bottom), (top + bottom) * .5],
          uBass: v.bass, uKick: v.kick, uHats: v.hats, uLaser: v.laser, uHaze: v.haze,
        })
      },
    }
  },
}
