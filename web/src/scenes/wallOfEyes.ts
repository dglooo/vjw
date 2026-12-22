// СТЕНА ГЛАЗ · VeeJay Wizard. The artist's A01 relief supplies the marble,
// sclera and iris fibres. The camera contributes point coordinates only.
import { createTexture } from 'twgl.js'
import { cam, camPts, pts } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { eyesBind, wall, wallOfEyesMotion } from './wallOfEyesMotion'
import artURL from './wallOfEyes.png'
import fs from './wallOfEyes.frag?raw'

let image: HTMLImageElement | undefined

export const wallOfEyes: NativeDef = {
  id: 'native/wall-of-eyes', name: 'СТЕНА ГЛАЗ', kind: 'generator', category: 'geometry',
  tags: ['eyes', 'gaze', 'camera', 'face', 'silver', '3d'], credit: 'VeeJay Wizard',
  bind: eyesBind, flash: ['drop'],
  inputs: [
    { name: 'follow', label: 'Следить за лицом', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'gaze', label: 'Размах взгляда', type: 'float', min: 0, max: 1.6, default: 1 },
    { name: 'tears', label: 'Чёрные слёзы', type: 'float', min: 0, max: 1.6, default: 1 },
    { name: 'rate', label: 'Скорость движения', type: 'float', min: .25, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    { name: 'reveal', label: 'Общий взгляд вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'bass', label: 'Бас', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'kick', label: 'Бочка', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'hats', label: 'Хэты', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'drop', label: 'Дроп', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = artURL
    }
    const art = image, draw = fullscreenProgram(fs), move = wallOfEyesMotion()
    const release = users.usePoints(size ? 0 : users.FACE)
    let texture: WebGLTexture | undefined
    return {
      hidden: () => !art.complete || !art.naturalWidth,
      draw(f, v, _src, s) {
        if (!art.complete || !art.naturalWidth) return
        texture ??= createTexture(gl, { src: art, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        const track = !size && cam.live && cam.video && cam.w && cam.h && !camPts.error && (users.need() & users.FACE)
        const m = move(frameMusic(f, s), f.dt, f.sync.bpm, +v.drop, +v.hold, +v.reveal, +v.rate,
          +v.gaze, +v.bass, +v.kick, +v.hats,
          track ? { face: pts.face, xf: cam.xf, now: performance.now() / 1000, follow: +v.follow } : undefined)
        draw({
          ...wall, uRes: [f.width, f.height], uArt: texture, uPose: m.pose,
          uTime: m.time, uAge: m.age, uOpen: m.open, uTears: v.tears,
          uTarget: [m.targetX, m.targetY],
        })
      },
      dispose() {
        release()
        if (texture) gl.deleteTexture(texture)
      },
    }
  },
}
