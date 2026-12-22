import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import fs from './acidWeave.frag?raw'
import { masks } from './stageMask'
import { frameMusic } from './musicTail'
import { acidWeaveBind, acidWeaveMotion } from './acidWeaveMotion'

export const acidWeave: NativeDef = {
  id: 'native/acid-weave', name: 'ACID WEAVE', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['DJ', 'scales', 'braid'],
  inputs: [
    { name: 'zoom', type: 'float', min: .65, max: 1.8, default: 1 },
    { name: 'grain', label: 'scale size', type: 'float', min: .65, max: 1.6, default: 1 },
    ...Object.keys(acidWeaveBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  flash: ['drop'], bind: acidWeaveBind,
  create(_gl, size) {
    const out = fullscreenProgram(fs)
    const motion = acidWeaveMotion()
    return {
      draw(f, v, _src, s) {
        const m = motion(f.dt, f.sync.bpm, +v.drop, +v.kick, +v.snare, +v.bass, +v.hats,
          f.maskDt, size ? 1 : masks.duration, size || s?.energy === undefined ? undefined : frameMusic(f, s))
        out({
          uRes: [f.width, f.height], uZoom: +v.zoom, uGrain: +v.grain,
          uTravel: m.travel, uSpin: m.spin, uGear: m.gear,
          uOpen: m.open, uWall: m.wall, uContour: m.contour,
        })
      },
    }
  },
}
