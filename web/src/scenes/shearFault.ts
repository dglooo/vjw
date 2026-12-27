// РАЗЛОМ · original VeeJay Wizard slit-scan print.
import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind, tensionMotion } from './tensionMotion'
import fragment from './shearFault.frag?raw'

export const shearFault: NativeDef = {
  id: 'native/shear-fault', name: 'РАЗЛОМ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['полосы', 'оранжевый', 'разрыв', 'slit scan', 'shear', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'intensity', label: 'Напор баса', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Разлом', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create() {
    const motion = tensionMotion()
    const print = fullscreenProgram('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + '\n' + fragment)
    return {
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        print({ ...pose, uRes: [f.width, f.height] })
      },
    }
  },
}
