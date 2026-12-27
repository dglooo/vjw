// УЗЛЫ · VeeJay Wizard. A standing field of brass grains on a black membrane.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { createBloom2 } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { filingsMotion } from './filingsMotion'
import { goldNodesModes } from './goldNodesModes'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind } from './tensionMotion'
import vertex from './goldNodes.vert?raw'
import fragment from './goldNodes.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'DEPTH_TEST', 'CULL_FACE', 'VERTEX_ARRAY_BINDING',
  'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VIEWPORT']
const finishFS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGrains, uGlow;
out vec4 pixel;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 d = vec2(.16, .16) / uRes;
  vec3 c = .25 * (texture(uGrains, uv+d).rgb + texture(uGrains, uv-d).rgb
                 + texture(uGrains, uv+vec2(d.x,-d.y)).rgb + texture(uGrains, uv-vec2(d.x,-d.y)).rgb);
  vec3 g = texture(uGlow, uv).rgb;
  float rim = dot(uv-.5, uv-.5);
  c += g * vec3(.50, .43, .35) + vec3(.019, .012, .006);
  pixel = vec4(c * (1.04 - .58 * rim), 1.);
}`

export const goldNodes: NativeDef = {
  id: 'native/gold-nodes', name: 'УЗЛЫ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['Хладни', 'золото', 'частицы', 'волны', 'chladni', 'cymatics'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'resonance', label: 'Резонанс', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'lift', label: 'Разлёт зёрен', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Вторая фигура', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const motion = filingsMotion(), modes = goldNodesModes()
    const grains = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    const finish = fullscreenProgram(finishFS)
    const saved = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const layer = renderTarget(), bloom = createBloom2(gl)
    restore(gl, saved)
    return {
      draw(f, v, _src, s) {
        if (!grains) return
        const music = frameMusic(f, s)
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, music, v)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        gl.activeTexture(gl.TEXTURE0)
        layer.fit(w, h)
        bindFramebufferInfo(gl, layer)
        gl.bindVertexArray(null)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.CULL_FACE)
        gl.enable(gl.BLEND)
        gl.blendEquation(gl.FUNC_ADD)
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(grains.program)
        setUniforms(grains, {
          ...pose, uRes, uModes: modes(s, music.dt, music.silent), uResonance: v.resonance, uLift: v.lift,
          uTile: !!size,
        })
        gl.drawArrays(gl.POINTS, 0, size ? 19200 : 153600)
        gl.disable(gl.BLEND)
        const uGrains = layer.attachments[0], uGlow = bloom.apply(uGrains, w, h)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
        finish({ uRes, uGrains, uGlow })
        restore(gl, keep)
      },
      dispose() {
        bloom.dispose()
        gl.deleteTexture(layer.attachments[0])
        gl.deleteFramebuffer(layer.framebuffer)
      },
    }
  },
}
