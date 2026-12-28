// ПЕРФОЛЕНТА · the strip, cutouts and blanks move through fixed light.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityBind, densityInputs } from './density'
import lens from './punchLens.frag?raw'

type Stage = typeof import('../three/punch').punchStage
let stage: Stage | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Stage> | undefined
const load = () => loading ??= import('../three/punch')
  .then(m => { stage = m.punchStage }, (e: unknown) => { console.error('native/punch: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const punch: NativeDef = {
  id: 'native/punch', name: 'ПЕРФОЛЕНТА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['перфолента', 'ритм', 'металл', 'tape', 'punch', 'sequencer', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .25, max: 2.5, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    ...densityInputs,
  ],
  bind: densityBind,
  async warm() {
    await load()
    if (stage && !prepared) {
      prepared = stage(stageGl)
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
          rig = (!size && prepared) || stage(gl)
          if (!size) prepared = undefined
        }
        const uImage = rig.render(f.width, f.height, listen(f, v), Math.min(.1, f.dt) * +v.rate, +v.intensity)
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
