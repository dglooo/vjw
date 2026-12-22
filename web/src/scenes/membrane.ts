// МЕМБРАНА · VeeJay Wizard. The selected original study supplies the weave
// and its resting reflections. Pose, folds and moving reflections are 3D.
import { createTexture, setUniforms } from 'twgl.js'
import { cam, camPts, pts } from '../camera/camera'
import * as users from '../camera/users'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { membraneBind, membraneMotion } from './membraneMotion'
import clothURL from './membrane.png'
import vs from './membrane.vert?raw'
import fs from './membrane.frag?raw'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

export const membrane: NativeDef = {
  id: 'native/membrane', name: 'МЕМБРАНА', kind: 'generator', category: 'geometry',
  tags: ['membrane', 'face', 'cloth', 'camera', 'bass', '3d'], credit: 'VeeJay Wizard',
  bind: membraneBind, flash: ['drop'],
  inputs: [
    { name: 'follow', label: 'Поворот головы с камеры', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'drive', label: 'Высота волн', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'rate', label: 'Скорость волн', type: 'float', min: .25, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    { name: 'reveal', label: 'Волны вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    ...Object.keys(membraneBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = clothURL
    }
    const cloth = image
    const silk = program(vs, fs), motion = membraneMotion()
    const release = users.usePoints(size ? 0 : users.FACE)
    const grid = size ? [96, 54] : [288, 162]
    let weave: WebGLTexture | undefined
    return {
      hidden: () => !cloth.complete || !cloth.naturalWidth,
      draw(f, v, _src, s) {
        if (!silk || !cloth.complete || !cloth.naturalWidth) return
        const live = !size && cam.live && cam.video && cam.w && cam.h && !camPts.error && (users.need() & users.FACE)
        const pose = motion(frameMusic(f, s), f.dt, f.sync.bpm, +v.drop, +v.hold, +v.reveal, +v.rate,
          +v.bass, performance.now() / 1000,
          live ? { points: pts, aspect: cam.w / cam.h, mirror: cam.xf[0] < 0, follow: +v.follow } : undefined)
        const keep = glState(gl, state)
        if (!weave) {
          gl.activeTexture(gl.TEXTURE0)
          weave = createTexture(gl, { src: cloth, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.useProgram(silk.program)
        setUniforms(silk, {
          uGrid: grid, uAspect: f.width / f.height, uWeave: weave,
          uHead: pose.head, uPhase: pose.phase, uTime: pose.time, uOpen: pose.open,
          uDrive: v.drive, uBass: v.bass, uKick: v.kick,
        })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (grid[0] + 1), grid[1])
        restore(gl, keep)
      },
      dispose() {
        release()
        if (weave) gl.deleteTexture(weave)
      },
    }
  },
}
