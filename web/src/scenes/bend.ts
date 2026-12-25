// ИЗЛОМ. Three.js loads on warm or on first use, alongside the other shared-context scenes.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from '../three/bend/lens.frag?raw'

type Rig = typeof import('../three/bend/stage')
let rig: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig['bendStage']> | undefined
const load = () => loading ??= import('../three/bend/stage').then(m => { rig = m }, (e: unknown) => {
  console.error('native/bend: the load failed', e)
})
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const bend: NativeDef = {
  id: 'native/bend', name: 'ИЗЛОМ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['излом', 'танец', 'лес', 'дождь', 'силуэты', 'туман', 'bend', 'forest', 'horror', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила движения', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Волна', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'bow', label: 'Прогиб танцовщиц', type: 'float', min: 0, max: 1.14, default: 1, bindable: false },
    { name: 'arch', label: 'Изгиб деревьев', type: 'float', min: 0, max: 1.15, default: 1, bindable: false },
    { name: 'wave', label: 'Интервал волны', type: 'float', min: .3, max: 2, default: 1, bindable: false },
    { name: 'fog', label: 'Густота тумана', type: 'float', min: 0, max: 1.6, default: 1, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1.6, default: 1, bindable: false },
    { ...weakHold, default: 5, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig.bendStage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
    let stage: ReturnType<Rig['bendStage']> | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.bendStage(gl, !!size)
          if (!size) prepared = undefined
        }
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const uImage = stage.render(f.width, f.height, pose, v, f.sync.bpm, f.manualDrop?.action === 'release')
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          finish({ uRes: [f.width, f.height], uImage })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        stage?.dispose()
      },
    }
  },
}
