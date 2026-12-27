// ПРЕЛОМЛЕНИЕ · original pleated glass, refracted light and a spreading spectral fan.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { createBloom2 } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { phaseShiftBind, phaseShiftMotion } from './phaseShiftMotion'
import vertex from './prismFold.vert?raw'
import fragment from './prismFold.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST',
  'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

const resolve = `#version 300 es
precision highp float;
uniform sampler2D uLight, uGlow;
uniform vec2 uRes;
uniform float uBloom;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec3 light = texture(uLight,uv).rgb + uBloom*texture(uGlow,uv).rgb;
  float peak = max(max(light.r,light.g),light.b);
  color = vec4(1.-exp2(-light*(.91+.58*smoothstep(.2,1.1,peak))),1.);
}`

export const prismFold: NativeDef = {
  id: 'native/prism-fold', name: 'ПРЕЛОМЛЕНИЕ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['призма', 'стекло', 'спектр', 'prism', 'glass', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'twist', label: 'Скручивание', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'detail', label: 'Колебания граней', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Раскрытие веера', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(phaseShiftBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: phaseShiftBind, flash: ['drop'],
  create(gl, size) {
    const motion = phaseShiftMotion(), glass = program(vertex, fragment), finish = fullscreenProgram(resolve)
    const keep = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const light = renderTarget(true), bloom = size ? undefined : createBloom2(gl)
    restore(gl, keep)
    return {
      draw(f, v, _src, s) {
        if (!glass || gl.isContextLost()) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, s)
        const saved = glState(gl, state)
        const uRes = [f.width, f.height]
        try {
          gl.activeTexture(gl.TEXTURE0)
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          light.fit(f.width, f.height)
          bindFramebufferInfo(gl, light)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.useProgram(glass.program)
          setUniforms(glass, { ...pose, uRes, uTwist: v.twist, uDetail: v.detail })
          const strip = (uPart: number, uSteps: number, count: number) => {
            setUniforms(glass, { uPart, uSteps })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (uSteps + 1) * 2, count)
          }
          strip(0, size ? 48 : 144, 6) // unpleated tail
          strip(1, size ? 4 : 10, 160) // far side of the glass
          strip(2, size ? 6 : 18, 160)
          strip(3, 1, 1) // incident ray
          strip(4, size ? 12 : 40, 13) // outgoing caustics
          gl.disable(gl.BLEND)
          const uLight = light.attachments[0]
          const uGlow = bloom?.apply(uLight, f.width, f.height, 1.5) ?? uLight
          gl.bindFramebuffer(gl.FRAMEBUFFER, saved.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(saved.get('VIEWPORT') as [number, number, number, number]))
          finish({ uRes, uLight, uGlow, uBloom: bloom ? .15 : 0 })
        } finally {
          restore(gl, saved)
        }
      },
      dispose() {
        bloom?.dispose()
        gl.deleteFramebuffer(light.framebuffer)
        gl.deleteTexture(light.attachments[0])
      },
    }
  },
}
