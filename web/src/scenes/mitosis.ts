// МИТОЗ · original VeeJay Wizard dark-field micrograph.
import { createTexture, setUniforms } from 'twgl.js'
import { draw, program, VS } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityBind, densityInputs } from './density'
import { noiseBytes } from './echo'
import { mitosisMotion } from './mitosisMotion'
import membranes from './mitosis.frag?raw'
import grains from './mitosis.vert?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']
const dust = `#version 300 es
precision highp float;
in vec3 vTint;
out vec4 color;
void main() {
  vec2 q = 2. * gl_PointCoord - 1.;
  float r = dot(q,q);
  color = vec4(vTint * (1.-smoothstep(.08,1.,r)) * (.43+.57*exp2(-6.*r)), 0.);
}`

export const mitosis: NativeDef = {
  id: 'native/mitosis', name: 'МИТОЗ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['клетки', 'митоз', 'пена', 'бирюза', 'mitosis', 'dnb', 'techno'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .4, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    ...densityInputs,
  ],
  bind: densityBind,
  create(gl, size) {
    const glass = program(VS, membranes), specks = program(grains, dust)
    const listen = createDensity(), move = mitosisMotion()
    const initial = glState(gl, ['unit0.TEXTURE_2D', 'ACTIVE_TEXTURE', 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH',
      'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    restore(gl, initial)
    return {
      draw(f, v) {
        if (!glass || !specks || gl.isContextLost()) return
        const pose = { ...move(listen(f, v), f.dt, +v.rate, +v.intensity), uRes: [f.width, f.height], uNoise: noise }
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.disable(gl.BLEND)
          draw(glass, pose)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
          gl.useProgram(specks.program)
          setUniforms(specks, pose)
          gl.drawArrays(gl.POINTS, 0, size ? 1400 : 12400)
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { gl.deleteTexture(noise) },
    }
  },
}
