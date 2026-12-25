// Технокуб · suspended kinetic LED installation. Three loads on warm or first use.
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { alterTurn } from './alterEgoMotion'
import { irisCoreBind } from './irisCoreMotion'
import { frameMusic, weakHold } from './musicTail'
import lens from './pelagiaLens.frag?raw'

type Stage = typeof import('../three/technoCube/stage').technoStage
let stage: Stage | undefined, loading: Promise<void> | undefined, prepared: ReturnType<Stage> | undefined
const load = () => loading ??= import('../three/technoCube/stage')
  .then(m => { stage = m.technoStage }, (e: unknown) => console.error('native/techno-cube: the load failed', e))
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']

export const technoCube: NativeDef = {
  id: 'native/techno-cube', name: 'Технокуб', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['cube', 'techno', 'LED', 'laser', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, default: 5, label: 'Слабых долей до возврата' },
    { name: 'reveal', label: 'Раскрытие рамы', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'laser', label: 'Лазер', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'haze', label: 'Дымка', type: 'float', bindable: false, min: 0, max: 2, default: 1 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  async warm() {
    await load()
    if (stage && !prepared && !stageGl.isContextLost()) {
      prepared = stage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const finish = fullscreenProgram(lens), reveal = alterTurn()
    let rig: ReturnType<Stage> | undefined, bloom: ReturnType<typeof createBloom> | undefined
    let clock = 0, flow = 0, spark = 0
    return {
      hidden: () => !stage,
      draw(f, v, _src, s) {
        if (!stage || gl.isContextLost()) return
        if (!rig) {
          rig = (!size && prepared) || stage(gl, !!size)
          if (!size) prepared = undefined
        }
        const open = reveal(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, frameMusic(f, s))
        const dt = f.dt * +v.rate
        clock += dt
        flow += dt * (.92 + 1.7 * +v.hats + 2.8 * +v.kick)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)
        const src = rig.render(f.width, f.height, { open, clock, flow, spark }, v)
        const keep = glState(gl, size || bloom ? state : undefined)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = size ? src : (bloom ??= createBloom(gl, 5)).apply(src, f.width, f.height, .43)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          finish({ uRes: [f.width, f.height], uImage })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        rig?.dispose()
        bloom?.dispose()
      },
    }
  },
}
