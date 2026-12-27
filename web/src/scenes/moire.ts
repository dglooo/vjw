// МУАР · original VeeJay Wizard optical print.
import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import stripes from './moire.frag?raw'

export const moire: NativeDef = {
  id: 'native/moire', name: 'МУАР', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['полосы', 'оптика', 'воронки', 'монохром', 'moire', 'op art'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .22, max: .8, default: .46 },
    { name: 'density', label: 'Частота полос', type: 'float', min: .6, max: 1.2, default: 1, bindable: false },
    { name: 'reveal', label: 'Слияние', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create() {
    const motion = pelagiaMotion(), print = fullscreenProgram(stripes)
    let previous: number[] | undefined
    return {
      draw(f, v, _src, s) {
        const { uOpen, uFlow, uPressure, uFlutter, uStrokes } =
          motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const sheet = [uOpen, uFlow, uPressure, .6 * uFlutter + .4 * +v.snare]
        print({
          uRes: [f.width, f.height], uDensity: v.density, uStrokes,
          uSheet: sheet, uPrevious: previous ?? sheet,
        })
        previous = sheet
      },
    }
  },
}
