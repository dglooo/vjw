// С ДРУГОЙ СТОРОНЫ · defer both Three and the full resolution plate until warm or first use.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from './pelagiaLens.frag?raw'

type Rig = Awaited<ReturnType<typeof import('../three/farSide/stage').loadFarSide>>
let stage: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig> | undefined
const load = () => loading ??= import('../three/farSide/stage')
  .then(m => m.loadFarSide())
  .then(s => { stage = s }, (e: unknown) => { console.error('native/far-side: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const farSide: NativeDef = {
  id: 'native/far-side', name: 'С ДРУГОЙ СТОРОНЫ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT) · ImageGen',
  tags: ['лес', 'тень', 'дверь', 'дождь', 'силуэт', 'far side', 'forest', 'horror', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Напор ветра', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Поворот в дверях', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1.6, default: 1, bindable: false },
    { name: 'rain', label: 'Дождь', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'haze', label: 'Туман', type: 'float', min: 0, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  async warm() {
    await load()
    if (stage && !prepared) {
      prepared = stage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), finish = fullscreenProgram(lens)
    let rig: ReturnType<Rig> | undefined
    return {
      hidden: () => !stage,
      draw(f, v, _src, s) {
        if (!stage || gl.isContextLost()) return
        if (!rig) {
          rig = (!size && prepared) || stage(gl, !!size)
          if (!size) prepared = undefined
        }
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const uImage = rig.render(f.width, f.height, pose, v)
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
