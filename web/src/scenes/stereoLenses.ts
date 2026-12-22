// СТЕРЕО · VeeJay Wizard. The original 01 portrait stays under the glass.
import { createTexture } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import { coverFit } from '../camera/xf'
import { fullscreenProgram } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { ring, type Ring } from './history'
import { frameMusic, weakHold } from './musicTail'
import { filmSize, frames, stereoBind, stereoDelay, stereoMotion } from './stereoLensesMotion'
import artURL from './stereoLenses.png'
import fs from './stereoLenses.frag?raw'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
  'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D',
  ...[0, 1, 2, 3].flatMap(i => [`unit${i}.TEXTURE_2D_ARRAY`, `unit${i}.SAMPLER`])]

// Source pixels, Y down. Red follows the inner rims. The green channel is
// the relief of each performer, sampled through a softer mip for parallax.
function glass() {
  const canvas = document.createElement('canvas')
  canvas.width = 1672
  canvas.height = 448
  const ctx = canvas.getContext('2d')!
  ctx.fillRect(0, 0, 1672, 448)
  ctx.translate(0, -176)
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = '#f00'
  ctx.fill(new Path2D(`
    M28 367 C25 249 126 195 275 195 C437 194 593 237 692 286
    C757 319 773 369 742 435 C691 546 544 603 397 603
    C227 603 82 540 42 446 Q27 409 28 367 Z
    M981 374 C981 313 1039 284 1136 249 C1246 210 1346 191 1455 192
    C1598 192 1669 260 1672 362 C1676 493 1534 606 1314 606
    C1167 606 1049 545 1003 454 Q981 408 981 374 Z`))
  ctx.fillStyle = '#0f0'
  ctx.fill(new Path2D(`
    M142 612 Q167 572 177 460 Q212 404 256 404
    C242 282 323 182 402 204 Q530 218 555 444 Q645 487 589 598 Z
    M1078 555 Q1097 458 1228 482 L1279 479
    Q1171 442 1087 367 Q1123 234 1369 229 Q1450 247 1495 348
    L1488 366 Q1513 446 1450 451 L1414 489 Q1554 484 1605 551 L1463 621 L1174 621 Z`))
  // Blue holds the strip lights on the front of the glass.
  ctx.strokeStyle = '#00f'
  ctx.lineWidth = 20
  ctx.lineCap = 'round'
  ctx.stroke(new Path2D(`M69 339 L124 317 M205 254 Q248 238 291 226
    M1118 271 L1185 261 M1552 246 L1615 277`))
  return canvas
}

export const stereoLenses: NativeDef = {
  id: 'native/stereo-lenses', name: 'СТЕРЕО', kind: 'generator', category: 'geometry',
  tags: ['camera', 'glasses', 'delay', 'red', 'portrait'], credit: 'VeeJay Wizard',
  bind: stereoBind, flash: ['drop', 'snare'],
  inputs: [
    { name: 'camera', label: 'Камера в линзах', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'delay', label: 'Задержка справа, доли', type: 'float', min: 0, max: 2, default: 2, bindable: false },
    { name: 'intensity', label: 'Напор', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'rate', label: 'Скорость движения', type: 'float', min: .25, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    { name: 'reveal', label: 'Наезд вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'drop', label: 'Дроп', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'bass', label: 'Бас', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'kick', label: 'Бочка', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'hats', label: 'Хэты', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'snare', label: 'Малый барабан', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = artURL
    }
    const art = image, draw = fullscreenProgram(fs), move = stereoMotion()
    let photo: WebGLTexture | undefined, mask: WebGLTexture | undefined, film: Ring | undefined
    let history = stereoDelay(), time = 0, spark = 0
    return {
      hidden: () => !art.complete || !art.naturalWidth,
      draw(f, v, _src, s) {
        if (!art.complete || !art.naturalWidth || gl.isContextLost()) return
        const music = frameMusic(f, s), bpm = f.sync.bpm
        const pose = move(music, f.dt, bpm, +v.drop, +v.hold, +v.reveal, +v.rate)
        time += f.dt * +v.rate
        spark = heatStep(spark, Math.max(+v.snare, +v.drop), music.dt)
        const src = clipStatus()
        const live = !size && +v.camera > 0 && src.videoReady && cam.w > 0 && cam.h > 0
        const keep = glState(gl, state)
        try {
          gl.activeTexture(gl.TEXTURE0)
          const opts = { flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR }
          photo ??= createTexture(gl, { ...opts, src: art })
          mask ??= createTexture(gl, { ...opts, src: glass() })
          // One complete dummy texel without video, 34.3125 MiB with it.
          if (!film || live !== (film.depth > 1)) {
            film?.dispose()
            film = live ? ring(gl, filmSize, frames) : ring(gl, [2, 2], 1)
            history = stereoDelay()
          }
          let tap = 0
          if (live) {
            const entry = history(src, music.now, bpm, +v.delay, film.head)
            tap = entry.tap
            if (entry.push) {
              film.push(cam.tex)
              gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
              gl.viewport(0, 0, f.width, f.height)
            }
          }
          draw({
            uArt: photo, uGlass: mask, uFilm: film.tex, uCamera: live ? cam.tex : photo,
            uRes: [f.width, f.height], uOpen: pose.open, uPhase: pose.phase, uTime: time,
            uBass: v.bass, uKick: v.kick, uHats: v.hats, uSpark: spark, uIntensity: v.intensity,
            uXf: live ? coverFit(720, 408, cam.w, cam.h, cam.xf[0] < 0) : [1, 1, 0, 0],
            uLive: live ? +v.camera : 0, uTap: tap, uDelay: v.delay,
          })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        film?.dispose()
        if (photo) gl.deleteTexture(photo)
        if (mask) gl.deleteTexture(mask)
      },
    }
  },
}
