// ФАСЕТЫ · VeeJay Wizard. Both portrait plates are existing in-house artwork.
import { createTexture } from 'twgl.js'
import { cam, camPts, clipStatus, pts } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram } from '../gl/engine'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { facePose } from './echoSkinMotion'
import { trackedFace } from './faceKit'
import { facetCrop, facetsBind } from './facetsMotion'
import faceURL from './blackBox.png'
import eyeURL from './slitGazeMan.png'
import fs from './facets.frag?raw'

let images: HTMLImageElement[] | undefined

export const facets: NativeDef = {
  id: 'native/facets', name: 'ФАСЕТЫ', kind: 'generator', category: 'geometry',
  tags: ['camera', 'portrait', 'lenses', 'laser'], credit: 'VeeJay Wizard',
  bind: facetsBind, flash: ['hats'],
  inputs: [
    { name: 'speed', label: 'Скорость волны', type: 'float', min: .2, max: 2, default: 1 },
    { name: 'intensity', label: 'Сила преломления', type: 'float', min: 0, max: 1.6, default: 1 },
    { name: 'eyeX', label: 'Камера · центр глаз', type: 'float', min: 0, max: 1, default: .5 },
    { name: 'eyeY', label: 'Камера · высота глаз', type: 'float', min: 0, max: 1, default: .35 },
    { name: 'span', label: 'Камера · расстояние между глазами', type: 'float', min: .05, max: .65, default: .22 },
    ...Object.entries({ kick: 'Бочка', sub: 'Саб', subBody: 'Низкий бас', hats: 'Хэты' }).map(([name, label]) =>
      ({ name, type: 'float' as const, label, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  create(gl, size) {
    const draw = fullscreenProgram(fs), crop = facetCrop()
    const photos = images ??= [faceURL, eyeURL].map(src => {
      const image = new Image()
      image.src = src
      return image
    })
    const plates: WebGLTexture[] = []
    let release: (() => void) | undefined
    let time = 0, pressure = 0, pulse = 0, glint = 0
    return {
      draw(f, v) {
        const status = !size && cam.w && cam.h ? clipStatus() : null
        const live = !!status?.videoReady
        const dt = Math.min(.08, f.maskDt ?? f.dt)
        const aspect = live ? cam.w / cam.h : 1, mirror = cam.xf[0] < 0
        if (live) release ??= users.usePoints(users.FACE)
        else {
          release?.()
          release = undefined
          if (plates.length === 0) {
            if (photos.some(p => !p.complete || !p.naturalWidth)) {
              gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1])
              return
            }
            for (const src of photos) plates.push(createTexture(gl,
              { src, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR }))
          }
        }
        const lock = live && !camPts.error && (users.need() & users.FACE) && trackedFace(pts.face, performance.now() / 1000)
        const eyes = lock ? facePose(pts.face.pts, aspect, mirror, 0).crop : undefined
        const manual = [mirror ? 1 - +v.eyeX : +v.eyeX, +v.eyeY, +v.span / aspect, 0]
        time += Math.min(.08, f.dt) * +v.speed
        pulse = Math.max(+v.kick, pulse * Math.exp(-10 * dt))
        pressure += (pulse - pressure) * (1 - Math.exp(-28 * dt))
        glint = heatStep(glint, +v.hats, dt)
        draw({
          uFace: live ? cam.tex : plates[0], uEyes: live ? cam.tex : plates[1], uRef: cam.ref,
          uLive: live, uCrop: crop(live ? status.generation : -1, dt, manual, eyes),
          uAspect: aspect, uMirror: mirror ? -1 : 1, uRes: [f.width, f.height],
          uTime: time, uForce: v.intensity, uKick: pressure, uLow: Math.max(+v.sub, +v.subBody), uGlint: glint,
        })
      },
      dispose() {
        release?.()
        for (const plate of plates) gl.deleteTexture(plate)
      },
    }
  },
}
