// АТЛЕТИКА ЗВУКА · Табло. Original VeeJay Wizard plate and mechanical rig.
import { createTexture, setUniforms } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import { coverFit } from '../camera/xf'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { headline } from './negativeLettering'
import { splitFlapBind, splitFlapMotion } from './splitFlapMotion'
import { bounds, printFlaps } from './splitFlapPrint'
import artURL from './splitFlap.png'
import faceURL from './atletikaRedFace.png'
import vs from './splitFlap.vert?raw'
import fs from './splitFlap.frag?raw'

const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']
let photos: HTMLImageElement[] | undefined

export const splitFlap: NativeDef = {
  id: 'native/split-flap', name: 'ТАБЛО', kind: 'generator', category: 'geometry',
  tags: ['type', 'camera', 'portrait', 'yellow', 'split-flap'], credit: 'VeeJay Wizard',
  bind: splitFlapBind, flash: ['drop'],
  inputs: [
    { name: 'text', label: 'Надпись · 8 + 5 знаков', type: 'text', default: headline, bindable: false },
    { name: 'rate', label: 'Скорость перебора', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    { name: 'reveal', label: 'Раскрытие вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'camera', label: 'Камера за створками', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'cameraCenter', label: 'Камера · центр взгляда', type: 'point2D', min: [.1, .15], max: [.9, .85], default: [.5, 1/3], bindable: false },
    { name: 'intensity', label: 'Размах створок', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'air', label: 'Ветер · верхний ряд', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'drop', label: 'Дроп', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'bass', label: 'Бас', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'kick', label: 'Бочка', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'hats', label: 'Хэты', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  create(gl, size) {
    const images = photos ??= [artURL, faceURL].map(src => {
      const image = new Image()
      image.src = src
      return image
    })
    const scene = program(vs, fs), move = splitFlapMotion()
    const hidden = () => images.some(image => !image.complete || !image.naturalWidth)
    const texture = (image: HTMLImageElement | OffscreenCanvas) => {
      const preview = size && new OffscreenCanvas(512, Math.round(512 * image.height / image.width))
      preview?.getContext('2d')?.drawImage(image, 0, 0, preview.width, preview.height)
      return createTexture(gl, { src: preview ?? image, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
    }
    let plate: WebGLTexture | undefined, face: WebGLTexture | undefined, title: string | undefined
    return {
      hidden,
      draw(f, v, _src, s) {
        if (!scene || hidden() || gl.isContextLost()) return
        const live = !size && +v.camera > 0 && clipStatus().videoReady && cam.w > 0 && cam.h > 0
        const pose = move(frameMusic(f, s), f.dt, f.sync.bpm, v, live ? +v.camera : 0)
        const keep = glState(gl, state)
        try {
          const text = String(v.text ?? headline)
          if (!plate || title !== text) {
            gl.activeTexture(gl.TEXTURE0)
            if (plate) gl.deleteTexture(plate)
            plate = texture(printFlaps(images[0], text))
            face ??= texture(images[1])
            title = text
          }
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.disable(gl.BLEND)
          gl.useProgram(scene.program)
          // Keep the crop fixed for an entire gesture, including staggered starts.
          const beat = +v.reveal ? 0 : pose.uPhase % 16
          setUniforms(scene, {
            ...pose, uArt: plate, uFace: face, uVideo: live ? cam.tex : face, uAir: v.air,
            uCameraCenter: v.cameraCenter, uSlots: beat < 4 ? 3 : beat < 8 || (beat >= 12 && beat < 14) ? 1 : 2,
            uBounds: bounds, uRes: [f.width, f.height], uPressure: +v.bass * .6 + +v.kick * .4,
            uXf: live ? coverFit(f.width, f.height, cam.w, cam.h, cam.xf[0] < 0) : [1, 1, 0, 0],
          })
          for (let uPart = 0; uPart <= 3; uPart++) {
            setUniforms(scene, { uPart })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 13)
          }
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        if (plate) gl.deleteTexture(plate)
        if (face) gl.deleteTexture(face)
      },
    }
  },
}
