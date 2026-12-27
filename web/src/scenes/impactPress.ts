// ПРЕСС · Two flexible pressings buckle out of a stack of grooved vinyl.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from './impactPress.frag?raw'

type Stage = typeof import('../three/impactPress').impactPressStage
let stage: Stage | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Stage> | undefined
const load = () => loading ??= import('../three/impactPress')
  .then(m => { stage = m.impactPressStage }, (e: unknown) => { console.error('native/impact-press: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const impactPress: NativeDef = {
  id: 'native/impact-press', name: 'ПРЕСС', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['пресс', 'винил', 'диски', 'волна', 'impact', 'press', 'vinyl', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сжатие', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Изгиб дисков', type: 'float', min: 0, max: 1, default: 0, bindable: false },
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
          finish({ uRes: [f.width, f.height], uImage, uOpen: pose.uOpen, uTime: pose.uClock })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { rig?.dispose() },
    }
  },
}
