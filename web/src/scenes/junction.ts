// РАЗВЯЗКА · original VeeJay Wizard ribbon interchange.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityBind, densityInputs } from './density'
import { junctionMotion } from './junctionMotion'
import vertex from './junction.vert?raw'
import fragment from './junction.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

export const junction: NativeDef = {
  id: 'native/junction', name: 'РАЗВЯЗКА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['рельсы', 'развязка', 'зелёный', 'junction', 'dnb', 'techno'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .4, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    ...densityInputs,
  ],
  bind: densityBind,
  create(gl, size) {
    const rails = program(vertex, fragment), listen = createDensity(), move = junctionMotion()
    return {
      draw(f, v) {
        if (!rails || gl.isContextLost()) return
        const pose = move(listen(f, v), f.dt, +v.rate, +v.intensity)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(rails.program)
          setUniforms(rails, { ...pose, uRes: [f.width, f.height] })
          const route = (uPart: number, uLanes: number, segments: number) => {
            const uSteps = segments * (size ? 28 : 96)
            setUniforms(rails, { uPart, uLanes, uSteps })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (uSteps + 1), uLanes)
          }
          route(0, 10, 4) // hairpin
          route(1, 6, 1)  // high exit
          route(2, 10, 3) // overpass
          if (pose.uFork > .002) route(3, 5, 2)
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
