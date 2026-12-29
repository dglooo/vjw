// ГРАВИТАЦИЯ · the right wall becomes the floor.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from './gravitywell.frag?raw'

type Stage = typeof import('../three/gravitywell').gravitywellStage
let stage: Stage | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Stage> | undefined
const load = () => loading ??= import('../three/gravitywell')
  .then(m => { stage = m.gravitywellStage }, (e: unknown) => { console.error('native/gravitywell: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const gravitywell: NativeDef = {
  id: 'native/gravitywell', name: 'ГРАВИТАЦИЯ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['гравитация', 'лестницы', 'шахта', 'бетон', 'gravity', 'stairs', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила движения', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Поворот', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  async warm() {
    await load()
    if (stage && !prepared) {
      prepared = stage(stageGl)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
    let rig: ReturnType<Stage> | undefined
    return {
      hidden: () => !stage,
      draw(f, v, _src, s) {
        if (!stage || gl.isContextLost()) return
        if (!rig) {
          rig = (!size && prepared) || stage(gl)
          if (!size) prepared = undefined
        }
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const uImage = rig.render(f.width, f.height, pose, +v.stroke, +v.snare)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          finish({ uRes: [f.width, f.height], uImage })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { rig?.dispose() },
    }
  },
}
