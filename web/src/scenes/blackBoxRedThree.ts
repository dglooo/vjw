// The 16 Red Shift plates and their original timeline, rendered on the shared Three.js stage.
import { cam, clipStatus } from '../camera/camera'
import { coverFit } from '../camera/xf'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { alterEgoBind, alterTurn } from './alterEgoMotion'
import { blackBox } from './blackBox'
import { cutStroke, redCutWidth, tesseractPose } from './blackBoxTesseract'
import { frameMusic } from './musicTail'
import lens from './pelagiaLens.frag?raw'

type Rig = typeof import('../three/redShift')
type Stage = ReturnType<Rig['redStage']>
let rig: Rig | undefined, loading: Promise<void> | undefined, prepared: Stage | undefined
const load = () => loading ??= import('../three/redShift').then(m => { rig = m })
  .catch((e: unknown) => console.error('native/black-box-red-shift-three: the load failed',e))
const state = [...PASS_LIST,'VIEWPORT','DRAW_FRAMEBUFFER_BINDING','READ_FRAMEBUFFER_BINDING','VERTEX_ARRAY_BINDING','BLEND']

export const blackBoxRedThree: NativeDef = {
  id: 'native/black-box-red-shift-three', name: 'Black Box · Red Shift 3D',
  kind: 'generator', category: 'geometry', credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['camera', 'cube', 'portrait', '3D', 'red shift'],
  inputs: blackBox.inputs, bind: alterEgoBind, flash: ['snare'],
  async warm() {
    await load()
    if (rig && !prepared && !stageGl.isContextLost()) {
      prepared = rig.redStage(stageGl,false)
      prepared.warm()
    }
  },
  create(gl,size) {
    void load()
    const move = alterTurn(), pose = tesseractPose(true), stroke = cutStroke(), width = redCutWidth()
    const finish = fullscreenProgram(lens)
    let clock = 0, drift = 0, spark = 0
    let stage: Stage | undefined, bloom: ReturnType<typeof createBloom> | undefined
    return {
      hidden: () => !rig,
      draw(f,v,_src,s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.redStage(gl,!!size)
          if (!size) prepared = undefined
        }
        const music = frameMusic(f,s)
        const open = move(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, music)
        const dt = f.dt * +v.rate, w = f.width, h = f.height
        clock += dt
        drift += dt*(.65 + 2.4*+v.hats)
        spark = heatStep(spark,+v.snare,music.dt)
        const live = !size && !cam.error && cam.w > 0 && cam.h > 0 && clipStatus().videoReady
        const src = stage.render(w,h,pose(clock,open,+v.bass,+v.orbit,w/h), {
          uOpen: open, uSpark: spark, uDrift: drift, uStroke: stroke(open,music),
          uWidth: width(+v.bass,music.dt), uDust: +v.dust, uCrop: +v.crop,
        }, live ? { video: cam.tex, xf: coverFit(1,1,cam.w,cam.h,cam.xf[0] < 0) } : null)
        const keep = glState(gl,size || bloom ? state : undefined)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = size ? src : (bloom ??= createBloom(gl,4)).apply(src,w,h,.17)
          gl.bindFramebuffer(gl.FRAMEBUFFER,keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number,number,number,number]))
          finish({ uImage, uRes: [w,h] })
        } finally {
          restore(gl,keep)
        }
      },
      dispose() {
        stage?.dispose()
        bloom?.dispose()
      },
    }
  },
}
