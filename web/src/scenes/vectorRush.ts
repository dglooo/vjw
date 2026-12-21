import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { acidWeaveBind } from './acidWeaveMotion'
import stageChevron from './stageChevron.glsl?raw'
import { masks, wall } from './stageMask'
import { frameMusic } from './musicTail'
import fs from './vectorRush.frag?raw'
import { vectorRushMotion } from './vectorRushMotion'

export const vectorRush: NativeDef = {
  id: 'native/vector-rush', name: 'VECTOR RUSH', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['DJ', 'streaks', 'particles'],
  inputs: [
    { name: 'rail', label: 'rails + torrent', type: 'color', default: [.015, 1, .38, 1] },
    { name: 'flare', label: 'burst', type: 'color', default: [1, .025, .64, 1] },
    { name: 'speed', type: 'float', min: .2, max: 2, default: 1 },
    { name: 'density', type: 'float', min: .25, max: 1.5, default: 1 },
    ...Object.keys(acidWeaveBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  flash: ['drop'], bind: acidWeaveBind,
  create(_gl, size) {
    const out = fullscreenProgram(fs.replace('// STAGE_CHEVRON', stageChevron))
    const motion = vectorRushMotion()
    return {
      draw(f, v, _src, s) {
        const m = motion(f.dt, f.sync.bpm, +v.drop, +v.kick, +v.snare, +v.bass, +v.hats, +v.speed,
          f.maskDt, size ? 1 : masks.duration, size || s?.energy === undefined ? undefined : frameMusic(f, s))
        const opacity = 1 - m.wall
        const shutter = size ? opacity : masks.draw(wall(opacity), f.maskPaid).opacity
        out({
          uRes: [f.width, f.height], uRail: v.rail, uFlare: v.flare, uDensity: +v.density,
          uRush: m.rush, uRest: m.rest, uPink: m.pink,
          uWall: 1 - shutter,
          uTravel: m.travel, uGust: m.gust, uSpray: m.spray,
        })
      },
    }
  },
}
