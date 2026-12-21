// Shadow · VeeJay Wizard. Original ink shaders and generated dancer/panther atlas.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, setUniforms, type FramebufferInfo } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { copy, fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { alterTurn } from './alterEgoMotion'
import { irisCoreBind, irisDischarge } from './irisCoreMotion'
import { shadowTrace } from './shadowMotion'
import fs from './shadow.frag?raw'
import sprayVS from './shadowSpray.vert?raw'
import atlasURL from './shadow.png'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'unit4.TEXTURE_2D', 'BLEND', 'VERTEX_ARRAY_BINDING']
const target = ['VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

const sprayFS = `#version 300 es
precision highp float;
in float opacity;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - .5);
  color = vec4(.029,.025,.034,opacity*(1.-smoothstep(.36,.5,d)));
}`

export const shadow: NativeDef = {
  id: 'native/shadow', name: 'Shadow', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['camera', 'ink', 'panther', 'silhouette'],
  inputs: [
    { name: 'rate', label: 'leap speed', type: 'float', min: .5, max: 2, default: 1 },
    weakHold,
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'ink', label: 'ink spray', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'camera', label: 'live performer', type: 'bool', bindable: false, default: true },
    { name: 'delay', label: 'shadow delay (s)', type: 'float', min: 0, max: .4, default: .22 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = atlasURL
    }
    const photo = image
    const draw = fullscreenProgram(fs), spray = program(sprayVS, sprayFS)
    const turn = alterTurn(), trace = shadowTrace(), hit = irisDischarge()
    const history: FramebufferInfo[] = []
    const release = users.use(!size)
    let seed = 207, travel = 0
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const initial = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    restore(gl, initial)
    let atlas: WebGLTexture | undefined
    return {
      draw(f, v, _src, s) {
        const time = f.layerTime ?? f.time
        const reveal = turn(time, f.sync.bpm, +v.drop, .63 * +v.rate, +v.hold, +v.reveal, frameMusic(f, s))
        const pulse = hit(f.maskDt ?? f.dt, +v.kick, +v.snare)
        travel += f.dt * (.56 + .48 * +v.bass + .85 * +v.hats)
        const live = !size && v.camera && cam.live && cam.video && !cam.error && cam.w && cam.h
        const aspect = live ? cam.w / cam.h * (cam.xf[0] < 0 ? -1 : 1) : 0
        const pose = trace(time, cam.stats, aspect, live ? clipStatus().generation : -1, +v.delay)
        const keep = glState(gl, state)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        gl.activeTexture(gl.TEXTURE0)
        if (!atlas && photo.complete && photo.naturalWidth) {
          const tile = size && new OffscreenCanvas(512, 256)
          tile?.getContext('2d')?.drawImage(photo, 0, 0, 512, 256)
          atlas = createTexture(gl, { src: tile ?? photo, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        if (pose?.write !== undefined) {
          const out = glState(gl, target)
          const frame = history[pose.write] ??= createFramebufferInfo(gl, [{ internalFormat: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE }], 448, 320)
          bindFramebufferInfo(gl, frame)
          copy({ uSrc: cam.mask, uRes: [448, 320] })
          restore(gl, out)
        }
        const motion = {
          uRes: [f.width, f.height], uTravel: travel, uReveal: reveal, uHats: v.hats, uInk: v.ink,
          uBass: v.bass, uRecoil: pulse.recoil,
        }
        draw({
          ...motion, uTime: f.time, uDelay: v.delay, uFlare: pulse.flare,
          uNoise: noise, uAtlas: atlas ?? noise, uReady: !!atlas, uLive: !!pose,
          uCamera: pose ? cam.tex : noise, uMask: pose ? cam.mask : noise,
          uPast: pose && +v.delay ? history[pose.echo.slot].attachments[0] : pose ? cam.mask : noise,
          uFit: pose?.xf ?? [0, 0, 0, 0], uThen: (+v.delay ? pose?.echo.xf : pose?.xf) ?? [0, 0, 0, 0],
        })
        if (+v.ink > 0) {
          gl.useProgram(spray.program)
          setUniforms(spray, motion)
          gl.enable(gl.BLEND)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.drawArrays(gl.POINTS, 0, size ? 320 : 1400)
        }
        restore(gl, keep)
      },
      dispose() {
        release()
        gl.deleteTexture(noise)
        if (atlas) gl.deleteTexture(atlas)
        for (const frame of history) {
          gl.deleteTexture(frame.attachments[0])
          gl.deleteFramebuffer(frame.framebuffer)
        }
      },
    }
  },
}
