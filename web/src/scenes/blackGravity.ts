// ЧЁРНАЯ ГРАВИТАЦИЯ · VeeJay Wizard. Original oil portrait.
// The hanging threads are separate surfaces, including in the camera mode.
import { createTexture, setUniforms } from 'twgl.js'
import { cam, camGate, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { membraneBind } from './membraneMotion'
import { frameMusic, weakHold } from './musicTail'
import { gravityMotion, gravityCamera, lips } from './blackGravityMotion'
import artURL from './blackGravity.png'
import vs from './blackGravity.vert?raw'
import fs from './blackGravity.frag?raw'
import cordVS from './gravityCord.vert?raw'
import cordFS from './gravityCord.frag?raw'

const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']
let image: HTMLImageElement | undefined

export const blackGravity: NativeDef = {
  id: 'native/black-gravity', name: 'ЧЁРНАЯ ГРАВИТАЦИЯ', kind: 'generator', category: 'geometry',
  tags: ['gravity', 'oil', 'camera', 'mono', '3d'], credit: 'VeeJay Wizard',
  bind: membraneBind, flash: ['drop'],
  inputs: [
    { name: 'camera', label: 'Фигура с камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'threads', label: 'Толщина нитей', type: 'float', min: 0, max: 1.6, default: 1 },
    { name: 'rate', label: 'Скорость течения', type: 'float', min: .25, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    { name: 'reveal', label: 'Натяжение вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'bass', label: 'Бас', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'kick', label: 'Бочка', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'drop', label: 'Дроп', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = artURL
    }
    const art = image
    const count = lips.length / 4
    const cast = program(vs, fs), cord = program(cordVS.replace('__COUNT__', String(count)), cordFS)
    const move = gravityMotion(), camera = gravityCamera()
    const mesh = size ? [96, 54] : [304, 170]
    let texture: WebGLTexture | undefined, release: (() => void) | undefined
    return {
      hidden: () => !art.complete || !art.naturalWidth,
      draw(f, v, _src, s) {
        if (!cast || !cord || !art.complete || !art.naturalWidth) return
        const music = frameMusic(f, s)
        const bass = +v.bass, kick = +v.kick
        const { time, open, flow, drops } = move(music, f.dt, f.sync.bpm,
          +v.drop, +v.hold, +v.reveal, +v.rate, bass)
        const enabled = !size && +v.camera > 0 && cam.live && cam.video
        if (enabled) release ??= users.use(true)
        else if (release) {
          release()
          release = undefined
        }
        // Raw stats arrive before the gated matte has enough coverage to replace the portrait.
        const ready = enabled && !cam.error && camGate.area >= .5 * cam.stats.area && clipStatus().videoReady
        const aspect = ready && cam.w && cam.h ? cam.w / cam.h * (cam.xf[0] < 0 ? -1 : 1) : 0
        const live = camera(cam.stats, aspect, +v.camera, music.dt)
        const keep = glState(gl, state)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        if (!texture) {
          gl.activeTexture(gl.TEXTURE0)
          texture = createTexture(gl, { src: art, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        const uniforms = {
          uView: Math.max(1320, 941 * f.width / f.height), uTime: time, uBass: bass, uKick: kick,
          uOpen: open, uFlow: flow, uThreads: v.threads, uLive: live?.mix ?? 0,
          uFit: live?.fit ?? [0, 0, 0, 0], uMask: live ? cam.mask : texture,
          uOffset: [(13 - 7 * open) * Math.sin(.85 * time), 6 * Math.sin(.91 * time) + 13 * bass - 9 * kick + 23 * open],
        }
        // Full live uses the matte for relief.
        const grid = live?.mix === 1 ? [1, 1] : mesh
        gl.useProgram(cast.program)
        setUniforms(cast, { ...uniforms, uGrid: grid, uArt: texture, uCamera: live ? cam.tex : texture })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (grid[0] + 1), grid[1])
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.useProgram(cord.program)
        setUniforms(cord, { ...uniforms, uSpan: live?.span ?? 0, uLip: lips, uDrop: drops })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, live ? 2 * count : count)
        restore(gl, keep)
      },
      dispose() {
        release?.()
        if (texture) gl.deleteTexture(texture)
      },
    }
  },
}
