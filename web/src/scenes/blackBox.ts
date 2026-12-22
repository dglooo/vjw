// Black Box · original VeeJay Wizard sculpture and generated portrait diptych.
import { createTexture } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import { coverFit } from '../camera/xf'
import { fullscreenProgram } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { alterEgoBind, alterTurn } from './alterEgoMotion'
import { faceDelay, frames, indexFaces } from './blackBoxMotion'
import { cutStroke, redCutWidth, tesseractPose } from './blackBoxTesseract'
import { ring } from './history'
import fs from './blackBox.frag?raw'
import photoURL from './blackBox.png'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
  'unit2.TEXTURE_2D', 'unit0.TEXTURE_2D_ARRAY', 'unit1.TEXTURE_2D_ARRAY', 'unit2.TEXTURE_2D_ARRAY']

function graphiteNoise(gl: WebGL2RenderingContext) {
  let seed = 1733
  const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
  const keep = glState(gl, PASS_LIST)
  gl.activeTexture(gl.TEXTURE0)
  const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
  restore(gl, keep)
  return noise
}

function sculpture() {
  const body = new Float32Array(20), spin = new Float32Array(20)
  function box(i: number, x: number, y: number, z: number, height: number, yaw: number, roll: number) {
    body.set([x, y, z, height], 4 * i)
    spin.set([Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)], 4 * i)
  }
  return (t: number, open: number, bass: number, turn: number, orbit: number) => {
    const float = .022 * Math.sin(1.3 * t), sway = orbit * Math.sin(.52 * t)
    const yaw = Math.PI / 4 + .23 * sway * (1 - .8 * open)
    const lift = (1 - open) * float, push = open * bass
    // Four contiguous cuts at .57, .08 and -.42. Opposing cuts slide past the lens.
    box(0, .12 * open, .785 + lift + .15 * open + .055 * push, -.69 * open, .215, yaw + .04 * open, .038 * open)
    box(1, -1.99 * open - .095 * push, .325 + lift - .18 * open, .9 * open + .09 * push, .245, yaw - .2 * open, -.156 * open)
    box(2, 2.68 * open + .09 * push, -.17 + lift + .51 * open, .38 * open, .25, yaw - .15 * open, .23 * open)
    box(3, .06 * open, -.71 + lift - .343 * open - .036 * push, 1.14 * open + .08 * push, .29, yaw - .47 * open, .32 * open)
    box(4, .018, .46 * float, .022 * push, .545, Math.PI / 4 + .155 * sway + turn, .032 * Math.sin(.72 * t))
    const pitch = .131 + .115 * open + .021 * Math.sin(.43 * t)
    return { uBody: body, uSpin: spin, uView: [5.3 - 1.35 * open, 1.705 + .415 * open, Math.sin(pitch), Math.cos(pitch)] }
  }
}

export const blackBox: NativeDef = {
  id: 'native/black-box', name: 'Black Box', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['camera', 'cube', 'portrait', '3D'],
  inputs: [
    { name: 'rate', label: 'speed', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, max: 24 },
    { name: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'orbit', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'dust', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'crop', label: 'camera zoom', type: 'float', min: 1, max: 2, default: 1.15 },
    ...Object.keys(alterEgoBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: alterEgoBind, flash: ['snare'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = photoURL
    }
    const photo = image, draw = fullscreenProgram(fs), pose = sculpture(), swap = alterTurn(), turn = indexFaces()
    let clock = 0, drift = 0, spark = 0
    const noise = graphiteNoise(gl)
    const initial = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    let film = ring(gl, [2, 2], 1), taps = faceDelay(), plate: WebGLTexture | undefined
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        const time = f.layerTime ?? f.time, bpm = f.sync.bpm
        const open = swap(time, bpm, +v.drop, +v.rate, +v.hold, +v.reveal, frameMusic(f, s))
        const dt = f.dt * +v.rate
        clock += dt
        drift += dt * (.65 + 2.4 * +v.hats)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)
        const angle = turn(dt, open, +v.snare)
        const live = !size && cam.live && cam.video && !cam.error && cam.w > 0 && cam.h > 0
        const keep = glState(gl, state)
        gl.activeTexture(gl.TEXTURE0)
        // One sampler-complete texel without a source, at most 15.625 MiB live.
        if (live !== (film.depth > 1)) {
          film.dispose()
          film = live ? ring(gl, [1024, 640], frames) : ring(gl, [2, 2], 1)
          taps = faceDelay()
        }
        let half = 0, full = 0
        if (live) {
          const { generation, visibility } = clipStatus()
          const at = taps(time, bpm, generation, visibility, film.head)
          half = at.half
          full = at.full
          if (at.push) {
            film.push(cam.tex)
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
            gl.viewport(0, 0, f.width, f.height)
          }
        } else if (!plate && photo.complete && photo.naturalWidth) {
          plate = createTexture(gl, { src: photo, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        draw({
          ...pose(clock, open, +v.bass, angle, +v.orbit),
          uRes: [f.width, f.height], uOpen: open, uDrift: drift, uSpark: spark, uDust: v.dust,
          uPlate: live ? cam.tex : plate ?? noise, uLive: live, uCrop: v.crop, uNoise: noise,
          uXf: live ? coverFit(1, 1, cam.w, cam.h, cam.xf[0] < 0) : [1, 1, 0, 0],
          uFilm: film.tex, uTaps: [half, full],
        })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteTexture(noise)
        if (plate) gl.deleteTexture(plate)
        film.dispose()
      },
    }
  },
}

// The Tesseract build of the same material omits both the diptych sampler
// path and the delayed image ring. Even its first draw is live or glass.
function tesseract(split: boolean) {
  const source = fs.replace('#version 300 es', '#version 300 es\n#define TESSERACT ' + (split ? 16 : 12))
  return { split, draw: fullscreenProgram(source), pose: tesseractPose(split), cutWidth: redCutWidth(), cut: cutStroke() }
}
export const blackBoxTesseract: NativeDef = {
  ...blackBox,
  id: 'native/black-box-tesseract', name: 'Black Box · Tesseract',
  inputs: [
    ...blackBox.inputs,
    { name: 'mono', label: 'monochrome', type: 'bool', bindable: false, default: false },
    { name: 'split', label: 'split lids', type: 'bool', bindable: false, default: false },
  ],
  create(gl, size) {
    const move = alterTurn()
    let shell: ReturnType<typeof tesseract> | undefined
    const noise = graphiteNoise(gl)
    let clock = 0, drift = 0, spark = 0
    return {
      draw(f, v, _src, s) {
        const split = !!v.split
        if (shell?.split !== split) shell = tesseract(split)
        const { draw, pose, cutWidth } = shell
        const music = frameMusic(f, s)
        const open = move(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, music)
        const stroke = split ? shell.cut(open, music) : 0
        const dt = f.dt * +v.rate
        clock += dt
        drift += dt * (.65 + 2.4 * +v.hats)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)
        const live = !size && !cam.error && cam.w > 0 && cam.h > 0 && clipStatus().videoReady
        const keep = glState(gl, PASS_LIST)
        draw({
          ...pose(clock, open, +v.bass, +v.orbit, f.width / f.height, !!v.mono, stroke, +v.hats),
          uStroke: stroke,
          uMono: !!v.mono, uCutWidth: split ? cutWidth(+v.bass, f.maskDt ?? f.dt) : 1,
          uRes: [f.width, f.height], uOpen: open, uDrift: drift, uSpark: spark, uDust: .34 * +v.dust,
          uPlate: live ? cam.tex : noise, uLive: live, uCrop: v.crop, uNoise: noise,
          uXf: live ? coverFit(1, 1, cam.w, cam.h, cam.xf[0] < 0) : [1, 1, 0, 0],
        })
        restore(gl, keep)
      },
      dispose() { gl.deleteTexture(noise) },
    }
  },
}
