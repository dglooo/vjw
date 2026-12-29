// РЕЗОНАНС · VeeJay Wizard. One cloud, no trail or screen-space glow.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind, tensionMotion } from './tensionMotion'
import vertex from './chladni.vert?raw'
import fragment from './chladni.frag?raw'

const state = ['BLEND', 'blendEquation', 'blendFunc', 'COLOR_CLEAR_VALUE', 'CURRENT_PROGRAM',
  'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const chladni: NativeDef = {
  id: 'native/chladni', name: 'РЕЗОНАНС', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['песок', 'Хладни', 'резонанс', 'частицы', 'chladni', 'sand', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'intensity', label: 'Сила вибрации', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Подъём песка', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const motion = tensionMotion()
    const sand = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    return {
      draw(f, v, _src, s) {
        if (!sand || gl.isContextLost()) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.DEPTH_TEST)
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(sand.program)
          setUniforms(sand, { ...pose, uRes: [f.width, f.height], uTile: !!size, uForce: +v.intensity })
          gl.drawArrays(gl.POINTS, 0, size ? 36000 : 494000)
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
