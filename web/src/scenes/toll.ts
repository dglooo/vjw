// НАБАТ. The same guarded Three.js and lens passes as СТАНОК.
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from './pelagiaLens.frag?raw'

type Rig = typeof import('../three/toll')
let rig: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig['belfry']> | undefined
const load = () => loading ??= import('../three/toll').then(m => { rig = m }, (e: unknown) => {
  console.error('native/toll: the load failed', e)
})
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']

export const toll: NativeDef = {
  id: 'native/toll', name: 'НАБАТ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['колокол', 'вода', 'призраки', 'бронза', 'toll', 'bell', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'swing', label: 'Размах колокола', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'tide', label: 'Волны от бочки', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Явление теней', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig.belfry(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
    let bloom: ReturnType<typeof createBloom> | undefined
    let stage: ReturnType<Rig['belfry']> | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.belfry(gl, !!size)
          if (!size) prepared = undefined
        }
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const src = stage.render(f.width, f.height, pose, v)
        const keep = glState(gl, size || bloom ? state : undefined)
        try {
          // The fullscreen passes configure triangle attributes on the default VAO.
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = size ? src : (bloom ??= createBloom(gl, 4)).apply(src, f.width, f.height, .35)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          finish({ uRes: [f.width, f.height], uImage })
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
