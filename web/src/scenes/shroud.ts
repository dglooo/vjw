// САВАН · VeeJay Wizard. All three impressions belong to the same lit surface.
import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import silk from './shroud.frag?raw'

export const shroud: NativeDef = {
  id: 'native/shroud', name: 'САВАН', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard',
  tags: ['shroud', 'ghost', 'horror', 'silk', 'ткань', 'призраки', 'лица'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'tide', label: 'Размах волны', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Крик', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create() {
    const motion = pelagiaMotion(), draw = fullscreenProgram(silk)
    return {
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        draw({ ...pose, uRes: [f.width, f.height], uTide: +v.tide })
      },
    }
  },
}
