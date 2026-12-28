// ЗАТМЕНИЕ · Original VeeJay Wizard magnesium corona. Blades and their ejecta share emission sites.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { createBloom2 } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { eclipseMotion } from './eclipseMotion'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind } from './tensionMotion'
import vertex from './eclipse.vert?raw'
import finish from './eclipse.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'CULL_FACE', 'DEPTH_TEST', 'VERTEX_ARRAY_BINDING',
  'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']
const fragment = `#version 300 es
precision highp float;
in vec2 vUv, vLight;
out vec4 color;
void main() {
  float core = 1. - smoothstep(.08, 1., abs(vUv.x));
  float tail = smoothstep(0., .14, vUv.y) * (1. - smoothstep(.66, 1., vUv.y));
  color = vec4(vLight * core * tail, 0., 1.);
}`

export const eclipse: NativeDef = {
  id: 'native/eclipse', name: 'ЗАТМЕНИЕ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['затмение', 'искры', 'корона', 'кольцо', 'eclipse', 'sparks', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'intensity', label: 'Давление баса', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Выброс', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const motion = eclipseMotion(), resolve = fullscreenProgram(finish)
    const sparks = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    const keep = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const field = renderTarget(), bloom = size ? undefined : createBloom2(gl)
    restore(gl, keep)
    let build = 0
    return {
      draw(f, v, _src, s) {
        if (!sparks || gl.isContextLost()) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        build += ((s?.build ?? 0) - build) * (1 - Math.exp(-8 * f.dt))
        const { uOpen, uBass, uClock, uPunch } = pose
        const uRadius = (214 - 74 * build) * (1 - uOpen) + uOpen * (122 + 46 * Math.sin(2.45 * uClock) + 34 * uPunch)
          + 32 * uBass + 12 * uPunch + 8 * Math.sin(2.1 * uClock)
        const uRes = [f.width, f.height]
        const saved = glState(gl, state)
        try {
          gl.activeTexture(gl.TEXTURE0)
          gl.bindVertexArray(null)
          gl.disable(gl.DEPTH_TEST)
          gl.disable(gl.CULL_FACE)
          field.fit(f.width, f.height)
          bindFramebufferInfo(gl, field)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFunc(gl.ONE, gl.ONE)
          gl.useProgram(sparks.program)
          setUniforms(sparks, { ...pose, uRes, uRadius })
          const strips = (uPart: number, uSteps: number, count: number) => {
            setUniforms(sparks, { uPart, uSteps })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (uSteps + 1), count)
          }
          strips(0, size ? 16 : 72, 384)
          strips(1, 1, 384 * (size ? 6 : 78))
          if (uOpen > 0) strips(2, size ? 18 : 64, 16 * (size ? 4 : 22))
          strips(3, 1, size ? 20 : 186)
          gl.disable(gl.BLEND)
          const uField = field.attachments[0]
          const uGlow = bloom?.apply(uField, f.width, f.height, 1.35) ?? uField
          gl.bindFramebuffer(gl.FRAMEBUFFER, saved.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(saved.get('VIEWPORT') as [number, number, number, number]))
          resolve({ uField, uGlow, uRes, uRadius, uOpen })
        } finally {
          restore(gl, saved)
        }
      },
      dispose() {
        bloom?.dispose()
        gl.deleteTexture(field.attachments[0])
        gl.deleteFramebuffer(field.framebuffer)
      },
    }
  },
}
