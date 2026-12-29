// НА ЛАДОНИ · one gesture from the valley floor, reversible from any pose.
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from '../three/palm/lens.frag?raw'

type Rig = typeof import('../three/palm')
let rig: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig['palmStage']> | undefined
const load = () => loading ??= import('../three/palm').then(async m => { await m.decodePalm(); rig = m }).catch((e: unknown) => {
  console.error('native/palm: the load failed', e)
})
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']

export const palm: NativeDef = {
  id: 'native/palm', name: 'НА ЛАДОНИ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT) · ImageGen',
  tags: ['ладонь', 'лес', 'снег', 'рука', 'туман', 'palm', 'forest', 'mountain', 'snow', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила движения', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Подъём', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'riseSeconds', label: 'Время подъёма, с', type: 'float', min: 2, max: 4, default: 3, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig.palmStage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
    let bloom: ReturnType<typeof createBloom> | undefined
    let stage: ReturnType<Rig['palmStage']> | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.palmStage(gl, !!size)
          if (!size) prepared = undefined
        }
        const time = f.layerTime ?? f.time, music = frameMusic(f,s)
        const pose = motion(time, f.sync.bpm, music, v)
        const src = stage.render(f.width, f.height, pose, v, time, music)
        const keep = glState(gl, size || bloom ? state : undefined)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = size ? src : (bloom ??= createBloom(gl, 4)).apply(src, f.width, f.height, .17)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          finish({ uRes: [f.width, f.height], uImage, uRaw: src })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        stage?.dispose()
        bloom?.dispose()
      },
    }
  },
}
