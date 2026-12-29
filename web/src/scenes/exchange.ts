// РОКИРОВКА · VeeJay Wizard. The engine owns the cached point program.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityInputs } from './density'
import { exchangeBind, exchangeMotion } from './exchangeMotion'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import vertex from './exchange.vert?raw'
import fragment from './counterflow.frag?raw'

const state = ['BLEND', 'blendEquation', 'blendFunc', 'COLOR_CLEAR_VALUE', 'CURRENT_PROGRAM',
  'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const exchange: NativeDef = {
  id: 'native/exchange', name: 'РОКИРОВКА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['частицы', 'пирамиды', 'серебро', 'алый', 'exchange', 'dnb'],
  bind: exchangeBind, flash: ['drop'],
  inputs: [
    { name: 'travel', label: 'Размах', type: 'float', min: .4, max: 1.4, default: 1 },
    { name: 'tail', label: 'Шлейф', type: 'float', min: .4, max: 1.5, default: 1 },
    { name: 'rate', label: 'Скорость', type: 'float', min: .45, max: 1.8, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'drop', label: 'Рокировка', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    ...densityInputs,
  ],
  create(gl, size) {
    const listen = createDensity(), move = exchangeMotion()
    const grains = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    return {
      draw(f, v, _src, s) {
        if (!grains || gl.isContextLost()) return
        const pose = move(frameMusic(f, s), listen(f, v), f.dt, f.sync.bpm, v)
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
          gl.drawArrays(gl.POINTS, 0, size ? 32768 : 262144)
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
