// ВЫШЕ КРОН · Only a live instance of the portrait preset can claim a mask.
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import type { Input } from '../fx/types'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { ridgeCrop } from './ridgelineMotion'
import { tensionBind } from './tensionMotion'
import lens from './pelagiaLens.frag?raw'

type Rig = typeof import('../three/canopy')
type Stage = ReturnType<Rig['canopyStage']>
let rig: Rig | undefined, loading: Promise<void> | undefined, prepared: Stage | undefined
const load = () => loading ??= import('../three/canopy').then(async m => {
  await m.decodeCanopy()
  rig = m
}).catch((e: unknown) => console.error('native/canopy: the load failed',e))
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']
const portrait: Input[] = [
  { name: 'portrait', label: 'Свет на лице', type: 'float', min: 0, max: 1.35, default: 1, bindable: false },
  { name: 'zoom', label: 'Масштаб лица', type: 'float', min: .65, max: 1.55, default: 1, bindable: false },
]

function preset(live: boolean): NativeDef {
  return {
    id: live ? 'native/canopy-cam' : 'native/canopy', name: live ? 'ВЫШЕ КРОН · КАМЕРА' : 'ВЫШЕ КРОН',
    kind: 'generator', category: 'geometry', credit: 'VeeJay Wizard · Three.js r187 (MIT) · ImageGen',
    tags: ['выше крон', 'ночь', 'лес', 'великан', 'canopy', 'forest', 'giant', 'dnb', '3D', ...(live ? ['камера','camera'] : [])],
    inputs: [
      { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
      { name: 'stroke', label: 'Сила ветра', type: 'float', min: 0, max: 1.5, default: 1 },
      { name: 'reveal', label: 'Наклон великана', type: 'float', min: 0, max: 1, default: 0, bindable: false },
      { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1.45, default: 1, bindable: false },
      ...(live ? portrait : []),
      { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
      ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
    ],
    bind: tensionBind, flash: ['drop'],
    async warm() {
      await load()
      if (rig && !prepared) {
        prepared = rig.canopyStage(stageGl,false)
        prepared.warm()
      }
    },
    create(gl,size) {
      void load()
      const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
      const crop = live && !size ? ridgeCrop() : null
      const release = crop && users.use(true)
      let bloom: ReturnType<typeof createBloom> | undefined, stage: Stage | undefined
      return {
        hidden: () => !rig,
        draw(f,v,_src,s) {
          if (!rig || gl.isContextLost()) return
          if (!stage) {
            stage = (!size && prepared) || rig.canopyStage(gl,!!size)
            if (!size) prepared = undefined
          }
          const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f,s), v)
          const status = crop && cam.live && cam.video && !cam.error && cam.w && cam.h ? clipStatus() : null
          const source = status?.videoReady ? status.generation : -1
          const xf = crop && crop(cam.stats, source < 0 ? 0 : cam.w/cam.h, cam.xf[0] < 0,
            f.maskDt ?? f.dt,source,+v.zoom,f.flashBudget?.time ?? f.time)
          const src = stage.render(f.width,f.height,pose,v,xf ? { xf, video: cam.tex, mask: cam.mask } : null)
          const keep = glState(gl,size || bloom ? state : undefined)
          try {
            gl.bindVertexArray(null)
            gl.activeTexture(gl.TEXTURE0)
            const uImage = size ? src : (bloom ??= createBloom(gl,4)).apply(src,f.width,f.height,.11)
            gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
            gl.viewport(...(keep.get('VIEWPORT') as [number,number,number,number]))
            finish({ uRes: [f.width,f.height],uImage })
          } finally {
            restore(gl,keep)
          }
        },
        dispose() {
          release?.()
          stage?.dispose()
          bloom?.dispose()
        },
      }
    },
  }
}

export const canopy = preset(false)
export const canopyCam = preset(true)
