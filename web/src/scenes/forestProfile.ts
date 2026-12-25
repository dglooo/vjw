// ЛЕС СМОТРИТ · defer both Three and the full resolution plate until warm or first use.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import lens from './pelagiaLens.frag?raw'

type Rig = Awaited<ReturnType<typeof import('../three/forestProfile/stage').loadForestProfile>>
let stage: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig> | undefined
const load = () => loading ??= import('../three/forestProfile/stage')
  .then(m => m.loadForestProfile())
  .then(s => { stage = s }, (e: unknown) => { console.error('native/forest-profile: the load failed', e) })
const state = [...PASS_LIST, 'VERTEX_ARRAY_BINDING']

export const forestProfile: NativeDef = {
  id: 'native/forest-profile', name: 'ЛЕС СМОТРИТ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT) · ImageGen',
  tags: ['лес', 'профиль', 'взгляд', 'дождь', 'силуэт', 'forest profile', 'forest', 'horror', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Волны и ветер', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Совпадение профиля', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'slideSeconds', label: 'Время проезда, с', type: 'float', min: 1, max: 12, default: 3.6, bindable: false },
    { name: 'cycleSeconds', label: 'Период, от 6 с (0 — держать)', type: 'float', min: 0, max: 36, default: 0, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1.6, default: 1, bindable: false },
    { name: 'rain', label: 'Дождь', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'fog', label: 'Туман', type: 'float', min: 0, max: 2, default: 1 },
    { ...weakHold, default: 6, label: 'Слабых долей до возврата', bindable: false },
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
        const time = f.layerTime ?? f.time, music = frameMusic(f, s)
        const pose = motion(time, f.sync.bpm, music, v)
        const uImage = rig.render(f.width, f.height, pose, v, time, music.now)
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
