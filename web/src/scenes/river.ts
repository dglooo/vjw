// РУСЛО · a continuous current. Percussion displaces the water and spray.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityBind, densityInputs } from './density'
import lens from '../three/river/lens.frag?raw'

type Stage = typeof import('../three/river').riverStage
let stage: Stage | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Stage> | undefined
const load = () => loading ??= import('../three/river')
  .then(m => { stage = m.riverStage }, (e: unknown) => { console.error('native/river: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const river: NativeDef = {
  id: 'native/river', name: 'РУСЛО', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['русло', 'река', 'лес', 'river', 'water', 'forest', 'techno', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .25, max: 2.5, default: 1 },
    { name: 'force', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1 },
    ...densityInputs,
  ],
  bind: densityBind,
  async warm() {
    await load()
    if (stage && !prepared) {
      prepared = stage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const listen = createDensity(), finish = fullscreenProgram(lens)
    let rig: ReturnType<Stage> | undefined
    return {
      hidden: () => !stage,
      draw(f, v) {
        if (!stage || gl.isContextLost()) return
        if (!rig) {
          rig = (!size && prepared) || stage(gl, !!size)
          if (!size) prepared = undefined
        }
        const uSrc = rig.render(f.width, f.height, listen(f, v), Math.min(.1, f.dt) * +v.rate, +v.force)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          finish({ uRes: [f.width, f.height], uSrc })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { rig?.dispose() },
    }
  },
}
