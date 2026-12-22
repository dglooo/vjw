// НАТЯГ · original VeeJay Wizard steel, illumination and ballistic trails.
import { bindFramebufferInfo, createFramebufferInfo, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind, tensionMotion } from './tensionMotion'
import rig from './tension.glsl?raw'
import chainVS from './tension.vert?raw'
import chainFS from './tension.frag?raw'
import sparkVS from './tensionSparks.vert?raw'
import sparkFS from './tensionSparks.frag?raw'

// The alpha channel holds the circle of confusion. Keep the rupture sharp.
const finishFS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
out vec4 pixel;
void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec4 c = texture(uSrc,uv);
  vec3 rgb = c.rgb;
  vec2 d = (.33+c.a*uRes.y*.003)/uRes;
  rgb += texture(uSrc,uv+d*vec2(-.71,.36)).rgb;
  rgb += texture(uSrc,uv+d*vec2(.46,.72)).rgb;
  rgb += texture(uSrc,uv+d*vec2(.68,-.45)).rgb;
  rgb += texture(uSrc,uv+d*vec2(-.43,-.65)).rgb;
  vec2 p = uv-.5;
  pixel = vec4(rgb*.2*(1.07-.58*dot(p,p)),1.);
}`

const state = [
  ...PASS_LIST, 'BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'DEPTH_FUNC', 'DEPTH_CLEAR_VALUE',
  'blendEquation', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT',
  'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
]

export const tension: NativeDef = {
  id: 'native/tension', name: 'НАТЯГ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['steel', 'chain', '3d', 'rave', 'цепь', 'искры'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'intensity', label: 'Сила рывка', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'particles', label: 'Искры и окалина', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'reveal', label: 'Разрыв вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата' },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop', 'snare'],
  create(gl, size) {
    const motion = tensionMotion()
    const chain = program(rig + chainVS, chainFS)
    const sparks = program(rig + HASH + sparkVS, sparkFS)
    const finish = fullscreenProgram(finishFS)
    const saved = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA, type: gl.UNSIGNED_BYTE }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    const grain = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, grain)
    const bytes = new Uint8Array(256 * 256 * 4)
    let seed = 23
    for (let i = 0; i < bytes.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      bytes[i] = seed >>> 24
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
    restore(gl, saved)

    return {
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        gl.activeTexture(gl.TEXTURE0)
        if (w !== scene.width || h !== scene.height) resizeFramebufferInfo(gl, scene, attachments, w, h)
        bindFramebufferInfo(gl, scene)
        gl.bindVertexArray(vao)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        gl.depthMask(true)
        gl.clearDepth(1)
        gl.clearColor(.003, .004, .007, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

        gl.useProgram(chain.program)
        setUniforms(chain, { ...pose, uRes, uGrain: grain })
        const links = (uHero: boolean, rows: number, cols: number, caps: number) => {
          setUniforms(chain, { uHero, uGrid: [rows, cols, caps] })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (rows + 1 + 2 * caps), cols * (uHero ? 2 : 10))
        }
        links(true, size ? 44 : 116, size ? 22 : 72, pose.uOpen > 0 ? (size ? 4 : 12) : 0)
        links(false, size ? 22 : 48, size ? 16 : 36, 0)

        gl.enable(gl.BLEND)
        gl.blendEquation(gl.FUNC_ADD)
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
        gl.depthMask(false)
        gl.useProgram(sparks.program)
        setUniforms(sparks, { ...pose, uRes, uPass: 0 })
        if (+v.particles > 0) {
          gl.drawArrays(gl.POINTS, 0, Math.round((size ? 256 : 4096) * +v.particles))
          if (pose.uOpen > 0 || pose.uSnares.some(age => age < 1.1)) {
            setUniforms(sparks, { uPass: 1 })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, Math.round((size ? 384 : 6144) * +v.particles))
          }
        }
        gl.disable(gl.DEPTH_TEST)
        if (pose.uOpen > 0) {
          setUniforms(sparks, { uPass: 2 })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 4)
        }
        gl.disable(gl.BLEND)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        gl.viewport(0, 0, w, h)
        finish({ uRes, uSrc: scene.attachments[0] })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteTexture(grain)
        gl.deleteVertexArray(vao)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
        gl.deleteFramebuffer(scene.framebuffer)
      },
    }
  },
}
