// ЗА КРОМКОЙ. The live performer stays behind the forest day and night.
import { createTexture } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { ridgeBind, ridgeCrop, ridgeStorm } from './ridgelineMotion'
import { ridgeForks } from './ridgeForks'
import lens from './ridgeline.frag?raw'

type Rig = typeof import('../three/ridgeline')
let rig: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig['ridgeStage']> | undefined
const load = () => loading ??= import('../three/ridgeline').then(m => { rig = m }, (e: unknown) => {
  console.error('native/ridgeline: the load failed', e)
})
const state = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'unit2.TEXTURE_2D',
  'unit3.TEXTURE_2D', 'unit4.TEXTURE_2D', 'unit5.TEXTURE_2D']
const rhythm = { kick: 'Бочка', bass: 'Бас', sub: 'Саб', hats: 'Хэты' }

export const ridgeline: NativeDef = {
  id: 'native/ridgeline', name: 'ЗА КРОМКОЙ', kind: 'generator',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['лес', 'горы', 'дождь', 'молния', 'камера', 'forest', 'camera', 'horror', 'dnb', '3D'],
  bind: ridgeBind, flash: ['lightning'],
  inputs: [
    { name: 'interval', label: 'Средний интервал, с', type: 'float', min: 6, max: 40, default: 10.5, bindable: false },
    { name: 'duration', label: 'Проявление лица, с', type: 'float', min: 1, max: 2, default: 1.65, bindable: false },
    { name: 'lightning', label: 'Сила молнии · 0 выкл.', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'zoom', label: 'Масштаб портрета', type: 'float', min: .75, max: 1.25, default: 1, bindable: false },
    { name: 'rain', label: 'Дождь', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    ...Object.entries(rhythm).map(([name,label]) => ({ name, label, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig.ridgeStage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const finish = fullscreenProgram(lens), storm = ridgeStorm(), fit = ridgeCrop()
    const before = glState(gl)
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { width: 256, height: 256, src: noiseBytes(), wrap: gl.REPEAT, minMag: gl.LINEAR })
    const forks = createTexture(gl, { src: ridgeForks(!!size), wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR, flipY: 0 })
    restore(gl,before)

    const release = users.use(!size)
    let stage: ReturnType<Rig['ridgeStage']> | undefined
    let clock = 0, fall = 0
    return {
      hidden: () => !rig,
      draw(f, v) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.ridgeStage(gl, !!size)
          if (!size) prepared = undefined
        }
        const status = !size && cam.live && cam.video && !cam.error && cam.w && cam.h ? clipStatus() : null
        const source = status?.videoReady ? status.generation : -1
        const xf = fit(cam.stats, source < 0 ? 0 : cam.w/cam.h, cam.xf[0] < 0,
          f.maskDt ?? f.dt, source, +v.zoom, f.flashBudget?.time ?? f.time)
        const flash = storm(f.flashBudget, v, xf ? source : -1)
        const dt = Math.min(.1,f.dt)
        clock += dt
        fall += dt * (.82 + .36 * +v.hats + .12 * +v.kick)
        const wind = .43 * +v.bass + .42 * +v.sub + .35 * +v.kick
        const forest = stage.render(f.width,f.height,clock,wind)
        const keep = glState(gl,state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.BLEND)
          finish({
            ...forest, ...flash, uClock: clock, uFall: fall, uRes: [f.width,f.height],
            uNoise: noise, uForks: forks, uRain: v.rain, uKick: v.kick, uBass: v.bass, uSub: v.sub, uHats: v.hats,
            uCamera: xf ? cam.tex : noise, uMask: xf ? cam.mask : noise, uFit: xf ?? [0,0,0,0],
          })
        } finally {
          restore(gl,keep)
        }
      },
      dispose() {
        release()
        stage?.dispose()
        gl.deleteTexture(noise)
        gl.deleteTexture(forks)
      },
    }
  },
}
