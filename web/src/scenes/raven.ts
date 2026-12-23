// ВОРОН · original VeeJay Wizard geometry. The ImageGen crop supplies only
// surface detail on the skull, bill and breast, never a screen-space layer.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { ravenMotion } from './ravenMotion'
import { ravenRig } from './ravenRig'
import { rootsBind } from './rootsMotion'
import plumageUrl from './ravenPlumage.webp'
import frame from './raven.glsl?raw'
import meshVS from './raven.vert?raw'
import meshFS from './raven.frag?raw'
import skyFS from './ravenSky.frag?raw'
import airVS from './ravenAir.vert?raw'
import airFS from './ravenAir.frag?raw'

const state = [
  ...PASS_LIST, 'BLEND', 'blendEquation', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'DEPTH_FUNC',
  'DEPTH_CLEAR_VALUE', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING',
  'READ_FRAMEBUFFER_BINDING', 'UNPACK_ALIGNMENT', 'UNPACK_FLIP_Y_WEBGL', 'UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT',
  'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES',
]
let image: HTMLImageElement | undefined

export const raven: NativeDef = {
  id: 'native/raven', name: 'ВОРОН', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['ворон', 'солнце', 'птица', 'перья', 'raven', 'dnb', '3D'],
  inputs: [
    { name: 'stroke', label: 'Размах крыльев', type: 'float', min: 0, max: 1.4, default: 1 },
    { name: 'particles', label: 'Перья и пепел', type: 'float', min: 0, max: 1.6, default: 1, bindable: false },
    { name: 'smoke', label: 'Красная дымка', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'reveal', label: 'Раскрытие крыльев', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = plumageUrl
    }
    const sheet = image
    const motion = ravenMotion()
    const bird = program(frame + meshVS, frame + meshFS)
    const air = program(frame + HASH + '\n' + airVS, frame + airFS)
    const finish = fullscreenProgram(frame + skyFS)
    const saved = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT })
    const vao = gl.createVertexArray(), screen = gl.createVertexArray()
    const mesh = gl.createBuffer(), elements = gl.createBuffer()
    const { vertices, indices } = ravenRig(!!size)
    const count = indices.length
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, 16*i)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    restore(gl, saved)
    let atlas: WebGLTexture | undefined

    return {
      hidden: () => !sheet.complete,
      draw(f, v, _src, s) {
        if (!bird || !air || !sheet.naturalWidth) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        gl.activeTexture(gl.TEXTURE0)
        atlas ??= createTexture(gl, { src: sheet, flipY: 0, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.CLAMP_TO_EDGE })
        if (w !== target.width || h !== target.height) resizeFramebufferInfo(gl, target, attachments, w, h)
        bindFramebufferInfo(gl, target)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        gl.depthMask(true)
        gl.clearDepth(1)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        gl.useProgram(bird.program)
        setUniforms(bird, { ...pose, uRes, uPlumage: atlas, uNoise: noise })
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)

        gl.disable(gl.DEPTH_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        gl.bindVertexArray(screen)
        const sky = { ...pose, uRes, uBird: target.attachments[0] }
        finish({ ...sky, uNoise: noise, uSmoke: +v.smoke })
        if (+v.particles > 0) {
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(air.program)
          setUniforms(air, sky)
          const drift = (uAir: number, n: number) => {
            setUniforms(air, { uAir })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n * +v.particles))
          }
          drift(0, size ? 360 : 3300)
          drift(1, size ? 72 : 526)
          if (pose.uSurge < 2.1) drift(2, size ? 52 : 440)
        }
        restore(gl, keep)
      },
      dispose() {
        if (atlas) gl.deleteTexture(atlas)
        gl.deleteTexture(noise)
        gl.deleteVertexArray(vao)
        gl.deleteVertexArray(screen)
        gl.deleteBuffer(mesh)
        gl.deleteBuffer(elements)
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
