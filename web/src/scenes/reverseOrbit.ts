// Обратная орбита · Original VeeJay Wizard city and distant skyline study.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { irisCoreBind } from './irisCoreMotion'
import { frameMusic, weakHold } from './musicTail'
import { reverseOrbitMotion } from './reverseOrbitMotion'
import vs from './reverseOrbit.vert?raw'
import fs from './reverseOrbit.frag?raw'
import air from './reverseOrbitAir.frag?raw'
import skylineUrl from './reverseOrbit.png'

const state = [...PASS_LIST, 'DEPTH_TEST', 'DEPTH_FUNC', 'DEPTH_WRITEMASK', 'DEPTH_CLEAR_VALUE', 'CULL_FACE',
  'CULL_FACE_MODE', 'FRONT_FACE', 'BLEND', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT',
  'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']
let image: HTMLImageElement | undefined

export const reverseOrbit: NativeDef = {
  id: 'native/reverse-orbit', name: 'ОБРАТНАЯ ОРБИТА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['город', '3D', 'орбита', 'techno'],
  inputs: [
    { name: 'rate', label: 'Скорость полёта', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'reveal', label: 'Погружение', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = skylineUrl
    }
    const city = program(vs, fs), finish = fullscreenProgram(air), fly = reverseOrbitMotion()
    const initial = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    let skyline: WebGLTexture | undefined, uHit = 0
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        if (!city) return
        const music = frameMusic(f, s)
        const pose = fly(music, f.layerTime ?? f.time, f.dt, f.sync.bpm, +v.rate, +v.hold,
          +v.reveal, +v.drop, +v.bass, +v.kick, +v.hats)
        uHit = heatStep(uHit, +v.snare, music.dt)
        const uRes = [f.width, f.height]
        const keep = glState(gl, state)
        gl.activeTexture(gl.TEXTURE0)
        if (!skyline && image?.complete && image.naturalWidth) {
          skyline = createTexture(gl, { src: image, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        if (target.width !== f.width || target.height !== f.height) resizeFramebufferInfo(gl, target, attachments, f.width, f.height)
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
        gl.useProgram(city.program)
        setUniforms(city, { ...pose, uRes, uHit, uStreet: true })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 512 * 6, 5)
        gl.enable(gl.CULL_FACE)
        gl.cullFace(gl.BACK)
        gl.frontFace(gl.CW)
        setUniforms(city, { uStreet: false })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36 * (size ? 3 : 7), 64 * (size ? 4 : 8))
        gl.bindVertexArray(null)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        finish({ ...pose, uRes, uHit, uCity: target.attachments[0], uSky: skyline ?? target.attachments[0], uReady: !!skyline })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteVertexArray(vao)
        if (skyline) gl.deleteTexture(skyline)
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
