// ПРОБОЙ · Two three-dimensional leaders share one point of contact.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { dischargeMotion } from './dischargeMotion'
import { frameMusic, weakHold } from './musicTail'
import { tensionBind } from './tensionMotion'
import lens from './discharge.frag?raw'

type Stage = typeof import('../three/discharge').dischargeStage
let stage: Stage | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Stage> | undefined
const load = () => loading ??= import('../three/discharge')
  .then(m => { stage = m.dischargeStage }, (e: unknown) => { console.error('native/discharge: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const discharge: NativeDef = {
  id: 'native/discharge', name: 'ПРОБОЙ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['молния', 'разряд', 'плазма', 'тесла', 'discharge', 'lightning', 'plasma', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'intensity', label: 'Изгиб разряда', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Замыкание', type: 'float', min: 0, max: 1, default: 0, bindable: false },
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
    const motion = dischargeMotion(), finish = fullscreenProgram(lens)
    let rig: ReturnType<Stage> | undefined
    return {
      hidden: () => !stage,
      draw(f, v, _src, s) {
        if (!stage || gl.isContextLost()) return
        if (!rig) {
          rig = (!size && prepared) || stage(gl)
          if (!size) prepared = undefined
        }
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        const uImage = rig.render(f.width, f.height, pose)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          finish({ uRes: [f.width, f.height], uImage, uImpact: pose.impact })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { rig?.dispose() },
    }
  },
}
