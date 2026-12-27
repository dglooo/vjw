// МЕМБРАНА · РОЗОВАЯ · original VeeJay Wizard elastic film.
import { createTexture } from 'twgl.js'
import { fullscreenProgram } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { tensionBind, tensionMotion } from './tensionMotion'
import fragment from './pinkMembrane.frag?raw'

export const pinkMembrane: NativeDef = {
  id: 'native/pink-membrane', name: 'МЕМБРАНА · РОЗОВАЯ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['плёнка', 'розовый', 'латекс', 'волокна', 'pink', 'membrane', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'intensity', label: 'Давление баса', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Разрыв', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl) {
    const film = fullscreenProgram(fragment), motion = tensionMotion()
    const initial = glState(gl, ['unit0.TEXTURE_2D', 'ACTIVE_TEXTURE', 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH',
      'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        film({ ...pose, uRes: [f.width, f.height], uNoise: noise })
      },
      dispose() { gl.deleteTexture(noise) },
    }
  },
}
