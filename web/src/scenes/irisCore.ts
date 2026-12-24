// Iris Core · VeeJay Wizard. Original shader and generated close-up.
import { createTexture } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { alterTurn } from './alterEgoMotion'
import { irisCharge, irisCoreBind, irisDischarge, irisPortrait } from './irisCoreMotion'
import fs from './irisCore.frag?raw'
import photoURL from './irisCore.png'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'unit2.TEXTURE_2D']

export const irisCore: NativeDef = {
  id: 'native/iris-core', name: 'Iris Core', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['eye', 'DJ', 'reactor', 'camera'],
  inputs: [
    { name: 'rate', label: 'dive speed', type: 'float', min: .5, max: 2, default: 1 },
    weakHold,
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'bolts', label: 'bolt power', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'shake', label: 'reactor shake', type: 'float', min: 0, max: 1.5, default: 1 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = photoURL
    }
    const photo = image
    const draw = fullscreenProgram(fs), dive = alterTurn(), portrait = irisPortrait(), discharge = irisDischarge()
    const release = users.use(!size)
    let seed = 741, spark = 0, engaged = 0
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    let plate: WebGLTexture | undefined
    return {
      draw(f, v, _src, s) {
        const dt = f.maskDt ?? f.dt
        const reveal = dive(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, frameMusic(f, s))
        engaged = irisCharge(engaged, reveal)
        const pulse = discharge(dt, +v.kick, +v.snare)
        spark = heatStep(spark, +v.snare, dt)
        const live = !size && cam.live && cam.video && !cam.error && cam.w && cam.h
        const xf = portrait(cam.stats, live ? cam.w / cam.h : 0, cam.xf[0] < 0, dt, f.width / f.height, live ? clipStatus().generation : 0)
        const keep = glState(gl, state)
        // Upload only during draw. A late decode cannot resurrect a disposed scene.
        if (!plate && photo.complete && photo.naturalWidth) {
          gl.activeTexture(gl.TEXTURE0)
          plate = createTexture(gl, { src: photo, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        draw({
          uRes: [f.width, f.height], uTime: f.time, uDive: reveal, uBass: v.bass, uSpark: spark, uHats: v.hats,
          uPower: engaged * +v.bolts, uShake: engaged * +v.shake, uPhase: pulse.phase,
          uRecoil: pulse.recoil, uSnap: pulse.snap, uFlare: pulse.flare,
          uPlate: plate ?? noise, uReady: !!plate, uNoise: noise, uMask: xf ? cam.mask : noise, uXf: xf ?? [0, 0, 0, 0],
        })
        restore(gl, keep)
      },
      dispose() {
        release()
        gl.deleteTexture(noise)
        if (plate) gl.deleteTexture(plate)
      },
    }
  },
}
