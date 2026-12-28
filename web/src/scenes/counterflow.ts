// ПРОТИВОТОК · original VeeJay Wizard opposing square particle fountains.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { counterflowMotion } from './counterflowMotion'
import { createDensity, densityBind, densityInputs } from './density'
import { HASH } from './points'
import vertex from './counterflow.vert?raw'
import fragment from './counterflow.frag?raw'

const state = ['BLEND', 'blendEquation', 'blendFunc', 'COLOR_CLEAR_VALUE', 'CURRENT_PROGRAM',
  'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const counterflow: NativeDef = {
  id: 'native/counterflow', name: 'ПРОТИВОТОК', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['пирамиды', 'частицы', 'серебро', 'фиолетовый', 'counterflow', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .4, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    ...densityInputs,
  ],
  bind: densityBind,
  create(gl, size) {
    const listen = createDensity(), move = counterflowMotion()
    const grains = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    return {
      draw(f, v) {
        if (!grains || gl.isContextLost()) return
        const pose = move(listen(f, v), f.dt, +v.rate, +v.intensity)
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
          const draw = (uPart: number, count: number) => {
            setUniforms(grains, { uPart })
            gl.drawArrays(gl.POINTS, 0, Math.floor(size ? count / 8 : count))
          }
          draw(0, 88000) // silver
          draw(1, 76000) // violet
          draw(2, 8400 + 41200 * pose.uPressure)
          draw(3, 24576) // percussion
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
