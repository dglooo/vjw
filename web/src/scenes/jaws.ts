// ТИСКИ · VeeJay Wizard. One point pass, with the program owned by the engine cache.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityInputs } from './density'
import { jawsBind, jawsMotion } from './jawsMotion'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import vertex from './jaws.vert?raw'
import fragment from './jaws.frag?raw'

const state = ['BLEND', 'blendEquation', 'blendFunc', 'COLOR_CLEAR_VALUE', 'CURRENT_PROGRAM',
  'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const jaws: NativeDef = {
  id: 'native/jaws', name: 'ТИСКИ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['пирамиды', 'частицы', 'серебро', 'лайм', 'jaws', 'dnb'],
  bind: jawsBind, flash: ['drop'],
  inputs: [
    { name: 'travel', label: 'Ход тисков', type: 'float', min: .4, max: 1.5, default: 1 },
    { name: 'recoil', label: 'Время отдачи', type: 'float', min: .4, max: 1.8, default: 1 },
    { name: 'rate', label: 'Скорость потока', type: 'float', min: .25, max: 2.5, default: 1 },
    { name: 'intensity', label: 'Напор', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    { name: 'drop', label: 'Дроп', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    ...densityInputs,
  ],
  create(gl, size) {
    const listen = createDensity(), move = jawsMotion()
    const grains = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    return {
      draw(f, v, _src, s) {
        if (!grains || gl.isContextLost()) return
        const pose = move(listen(f, v), frameMusic(f, s), f.sync.bpm, v, f.dt)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.DEPTH_TEST)
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(grains.program)
          setUniforms(grains, { ...pose, uRes: [f.width, f.height], uTile: !!size })
          gl.drawArrays(gl.POINTS, 0, size ? 26500 : 212000)
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
