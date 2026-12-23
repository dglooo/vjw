// ПЕЛАГИЯ · Three.js. Same score and glass as ПЕЛАГИЯ, independently selectable.
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic } from './musicTail'
import { pelagia } from './pelagia'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from './pelagiaLens.frag?raw'

type Rig = typeof import('../three/pelagia')
let rig: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig['jellyfish']> | undefined
const load = () => loading ??= import('../three/pelagia').then(m => { rig = m }, (e: unknown) => {
  console.error('native/pelagia-three: the load failed', e)
})
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

export const pelagiaThree: NativeDef = {
  ...pelagia,
  id: 'native/pelagia-three', name: 'ПЕЛАГИЯ · Three.js',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  inputs: [
    ...pelagia.inputs,
    { name: 'orbit', label: 'Размах камеры', type: 'float', min: 0, max: 1.6, default: 1, bindable: false },
    { name: 'snare', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  bind: tensionBind,
  async warm() {
    await load()
    // Start pays for the first shader compilation and upload. The next full layer owns the rig.
    if (rig && !prepared) {
      prepared = rig.jellyfish(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
    let bloom: ReturnType<typeof createBloom> | undefined
    let stage: ReturnType<Rig['jellyfish']> | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.jellyfish(gl, !!size)
          if (!size) prepared = undefined
        }
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const src = stage.render(f.width, f.height, pose, v)
        // The initial bloom allocation also binds framebuffers and changes unpack state.
        const keep = glState(gl, size || bloom ? state : undefined)
        try {
          gl.activeTexture(gl.TEXTURE0)
          const uImage = size ? src : (bloom ??= createBloom(gl)).apply(src, f.width, f.height, 1.13)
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
