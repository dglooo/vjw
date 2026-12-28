// КОПИР · original VeeJay Wizard two-plate xerography.
import { createTexture, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { copierMotion } from './copierMotion'
import { createDensity, densityBind, densityInputs } from './density'
import { noiseBytes } from './echo'
import fragment from './copier.frag?raw'
import spray from './copierSpray.vert?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

const fleck = `#version 300 es
precision highp float;
in vec4 vInk;
out vec4 color;
void main() {
  float edge = length(gl_PointCoord - .5);
  color = vec4(vInk.rgb, vInk.a * (1. - smoothstep(.34, .5, edge)));
}`

export const copier: NativeDef = {
  id: 'native/copier', name: 'КОПИР', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['копир', 'растр', 'чернила', 'кобальт', 'copier', 'xerox', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .4, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    ...densityInputs,
  ],
  bind: densityBind,
  create(gl, size) {
    const print = fullscreenProgram(fragment), dust = program(spray, fleck)
    const listen = createDensity(), move = copierMotion()
    const initial = glState(gl, ['unit0.TEXTURE_2D', 'ACTIVE_TEXTURE', 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH',
      'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    restore(gl, initial)
    return {
      draw(f, v) {
        if (!dust || gl.isContextLost()) return
        const pose = move(listen(f, v), f.dt, +v.rate, +v.intensity)
        const uniforms = { ...pose, uRes: [f.width, f.height], uNoise: noise }
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.disable(gl.BLEND)
          print(uniforms)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(dust.program)
          setUniforms(dust, uniforms)
          gl.drawArrays(gl.POINTS, 0, size ? 4096 : 24576)
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { gl.deleteTexture(noise) },
    }
  },
}
