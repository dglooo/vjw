// Negative Type · original VeeJay Wizard poster, shader and generated portrait.
import { createTexture } from 'twgl.js'
import { cam } from '../camera/camera'
import { fullscreenProgram } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { store } from '../store'
import { advisoryFlip } from './advisoryMotion'
import { alterEgoBind, alterTurn } from './alterEgoMotion'
import { frameMusic, weakHold } from './musicTail'
import { headline, printPoster, scarletPulse, swayDepth } from './negativeLettering'
import fs from './negativeType.frag?raw'
import photoURL from './negativeType.png'
import noirURL from './negativeNoir.png'
import gazeURL from './slitGaze.png'
import redFaceURL from './atletikaRedFace.png'

let images: HTMLImageElement[] | undefined
const state = [...PASS_LIST, 'unit2.TEXTURE_2D']

export const negativeType: NativeDef = {
  id: 'native/negative-type', name: 'Negative Type', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['text', 'camera', 'portrait', 'type'],
  inputs: [
    { name: 'text', type: 'text', default: headline, bindable: false },
    { name: 'style', type: 'long', values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], labels: ['Portrait', 'Strings', 'Shutters', 'Advisory', 'Advisory 180°', 'Rose', 'Табличка', 'Красная', 'Взгляд', 'Пульс', 'Кач'], default: 0, bindable: false },
    { name: 'portrait', type: 'long', values: [0, 1], labels: ['Silver', 'Noir'], default: 0, bindable: false },
    { name: 'redline', label: 'red lower type', type: 'bool', default: false, bindable: false },
    { name: 'rate', label: 'swap speed', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'weak beats / 180° cooldown (8–16, default 12)' },
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    // Keep the stored key and range for existing Кач presets.
    { name: 'tremor', label: 'Кач · Размах движения букв', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    ...Object.keys(alterEgoBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: alterEgoBind, flash: ['snare'],
  create(gl, size) {
    const photos = images ??= [photoURL, noirURL, gazeURL].map(src => {
      const image = new Image()
      image.src = src
      return image
    })
    const plates: WebGLTexture[] = []
    const draw = fullscreenProgram(fs), swap = alterTurn(), flip = advisoryFlip(), swing = advisoryFlip()
    const sway = swayDepth()
    const width = size ? Math.max(64, Math.min(1024, size[0] * 2)) : 2364
    const canvas = new OffscreenCanvas(width, Math.ceil(width * .47))
    const ink = gl.createTexture()
    let seed = 9311, spark = 0, clock = 0
    let poster = { rows: 1, pulse: false }
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    let printed: string | undefined, printedStyle = 0
    return {
      draw(f, v, _src, s) {
        const time = f.layerTime ?? f.time
        const music = frameMusic(f, s)
        // 180° shares the editor input but retains its one-bar out-and-back and original cooldown.
        const reveal = v.style === 4
          ? flip(time, f.sync.bpm, +v.drop, +v.rate, +v.hold === weakHold.default ? 12 : Math.max(8, +v.hold), +v.reveal, f.manualDrop)
          : swap(time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, music)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)
        const graphic = !!v.style
        const kinetic = v.style === 10
        const kick = kinetic ? music.kick : v.style === 9 ? music.kick * reveal : 0
        if (!kinetic || !music.silent) {
          clock += f.dt * (.55 + .65 * +v.bass + .95 * +v.hats + .7 * kick) * (graphic ? +v.rate : 1)
        }
        const live = !graphic && !size && cam.live && cam.video && !cam.error && cam.w > 0 && cam.h > 0
        const keep = glState(gl, state)
        if (printed !== String(v.text ?? '') || +v.style !== printedStyle) {
          printed = String(v.text ?? '')
          printedStyle = +v.style
          poster = printPoster(canvas, printed, printedStyle)
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, ink)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          // Filter within mip levels for the wire displacement and the rotating label.
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, printedStyle === 1 || printedStyle >= 3 ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_LINEAR)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
          gl.generateMipmap(gl.TEXTURE_2D)
        }
        const portrait = +v.style >= 7 ? 3 : v.style === 5 ? 2 : v.portrait === 1 ? 1 : 0
        if (portrait === 3 && !photos[portrait]) {
          photos[portrait] = new Image()
          photos[portrait].src = redFaceURL
        }
        const photo = photos[portrait]
        if ((!graphic || portrait >= 2) && !live && !plates[portrait] && photo.complete && photo.naturalWidth) {
          gl.activeTexture(gl.TEXTURE0)
          plates[portrait] = createTexture(gl, { src: photo, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        const plate = plates[portrait]
        draw({
          uSwing: v.style === 6 ? swing(time, f.sync.bpm, +v.drop, +v.rate, 0, +v.reveal, f.manualDrop) : 0,
          uRes: [f.width, f.height], uTravel: clock, uSwap: reveal, uBass: v.bass, uSpark: spark,
          uKick: kick, uHeadline: poster.pulse,
          uSway: kinetic ? sway(+v.tremor, !music.silent || +v.reveal > 0, music.dt) : 0,
          uTremor: v.style === 10 && !music.silent ? scarletPulse(+v.hats, +v.tremor, reveal) : 0,
          uPlate: live ? cam.tex : plate ?? noise, uReady: live || !!plate, uLive: live, uXf: cam.xf,
          uNoise: noise, uInk: ink, uRows: poster.rows, uStyle: v.style, uRedline: v.redline,
        })
        restore(gl, keep)
      },
      hidden: () => !store.getSnapshot().text,
      dispose() {
        gl.deleteTexture(ink)
        gl.deleteTexture(noise)
        plates.forEach(plate => gl.deleteTexture(plate))
      },
    }
  },
}
