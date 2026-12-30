// ПОБЕГ · orthographic conifers and two independent sources of shadow.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { cam, clipStatus, paired } from '../camera/camera'
import { tonedPair } from '../camera/sceneTone'
import * as users from '../camera/users'
import type { Input } from '../fx/types'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { ridgeCrop } from './ridgelineMotion'
import { createDensity, densityBind, densityInputs } from './density'
import { firAtlas } from './escapeFir'
import { runner, stepBeat } from './escapeStride'
import firVS from './escapeTrees.vert?raw'
import needleVS from './escapeNeedles.vert?raw'
import finishFS from './escape.frag?raw'

const firFS = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 uv;
flat in float light;
out vec4 color;
void main() {
  vec4 v = texture(uAtlas,uv);
  color = vec4(v.r*light, v.gba);
}`

const needleFS = `#version 300 es
precision highp float;
in vec2 uv;
flat in float heat;
out vec4 color;
void main() {
  float falloff = max(0.,1.-dot(uv,uv));
  color = vec4(vec3(1.,.26,.13)*falloff*heat,0.);
}`

// Track the last positions of the performer, storing only the mask. Advect
// the red afterimage with the trees. A lost source discards the old history.
const residueFS = `#version 300 es
precision highp float;
uniform sampler2D uOld, uMask, uNoise;
uniform vec2 uSize;
uniform vec4 uFit;
uniform float uDt, uTime, uSpeed, uKeep;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy/uSize;
  vec2 p = vec2((uv.x-.5)*uSize.x/uSize.y,1.-uv.y);
  vec2 q = p*uFit.xy+uFit.zw;
  vec2 b = min(q,1.-q);
  float m = smoothstep(.32,.64,texture(uMask,q).r)*smoothstep(0.,.024,min(b.x,b.y));
  vec2 drift = texture(uNoise,(p*14.+uTime)/256.).rg-.5;
  vec2 v = (vec2(.21*uSpeed,-.047)+.26*drift)*uDt;
  float old = texture(uOld,uv+v).r;
  color = vec4(max(m,old*uKeep),0.,0.,1.);
}`

const portrait: Input[] = [
  { name: 'fill', label: 'Заливка', type: 'long', bindable: false, default: 0, values: [0,1], labels: ['Ч/б · вживую','Солнечная плазма'] },
  { name: 'zoom', label: 'Масштаб силуэта', type: 'float', bindable: false, min: .7, max: 1.6, default: 1 },
]
const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'unit4.TEXTURE_2D',
  'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
  'UNPACK_FLIP_Y_WEBGL', 'UNPACK_PREMULTIPLY_ALPHA_WEBGL']

let bank: ReturnType<typeof firAtlas> | undefined
function preset(live: boolean): NativeDef {
  return {
    id: live ? 'native/escape-cam' : 'native/escape',
    name: live ? 'ПОБЕГ · КАМЕРА' : 'ПОБЕГ',
    kind: 'generator', credit: 'VeeJay Wizard', category: 'geometry',
    tags: ['лес', 'тень', 'побег', 'forest', 'runner', ...(live ? ['camera', 'камера'] : [])],
    inputs: [
      ...(live ? portrait : []),
      { name: 'speed', label: 'Скорость полёта', type: 'float', min: .2, max: 2, default: 1 },
      { name: 'pressure', label: 'Сила волны', type: 'float', min: 0, max: 1.7, default: 1 },
      ...densityInputs,
    ],
    bind: densityBind, flash: ['kick'],
    create(gl, size) {
      const trees = program(firVS,firFS), finish = fullscreenProgram(finishFS)
      const needles = program(needleVS,needleFS)
      const pose = live ? null : runner()
      const fit = live && !size ? ridgeCrop() : null
      const density = createDensity()
      const before = glState(gl,state)
      gl.activeTexture(gl.TEXTURE0)
      const { src, noise } = bank ??= firAtlas()
      const atlas = createTexture(gl, { width: 512, height: 512, src, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.CLAMP_TO_EDGE })
      const random = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src: noise, wrap: gl.REPEAT, minMag: gl.LINEAR })
      const trail = fit ? [renderTarget(),renderTarget()] : null
      const residue = fit ? fullscreenProgram(residueFS) : null
      const shade = pose && createTexture(gl, { width: 900, height: 500, minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, auto: false })
      const target = renderTarget(), vao = gl.createVertexArray()
      restore(gl,before)
      const release = users.use(!!fit)
      let beat = .62, clock = 0, travel = 0, wave = 1, previous = 0
      let origin = [0,0], generation = -1
      return {
        draw(f,v) {
          if (gl.isContextLost()) return
          const d = density(f,v)
          const w = f.width, h = f.height
          const dt = Math.min(.08, f.dt)
          const status = fit && cam.live && cam.video && !cam.error ? clipStatus() : null
          const xf = fit?.(cam.stats, status?.videoReady ? cam.w/cam.h : 0, cam.xf[0]<0,
            f.maskDt ?? f.dt,status?.generation ?? -1,1.56 * +v.zoom,f.flashBudget?.time ?? f.time)
          // Keep a waist crop open through the lower frame edge, even when
          // stray components widen the mask and the portrait fit backs away.
          if (xf && xf[1]+xf[3]>.957) {
            xf[0] *= (.957-xf[3])/xf[1]
            xf[1] = .957-xf[3]
          }
          const scale = Math.min(1,w/h/1.54)
          const bend = Math.max(d.sub, d.reese)
          const speed = +v.speed
          beat = stepBeat(beat,dt,f.sync)
          clock += dt
          travel += dt*speed*(.224+.064*d.density+.065*bend)
          const shadow = pose?.(beat,d.kick)
          const toe = shadow ? [shadow.toe[0]*scale,shadow.toe[1]] : [0,.91]
          if (d.kick>.48 && d.kick>previous+.16) {
            origin = [travel+toe[0],toe[1]]
            wave = 0
          } else wave = Math.min(1,wave+dt*1.95)
          previous = d.kick
          const common = {
            uRes: [w,h], uTravel: travel, uTime: clock, uScale: live ? 1 : scale,
            uNoise: random, uBend: bend, uKick: d.kick, uMask: xf ? cam.mask : shade ?? random,
            uOrigin: [origin[0]-travel,origin[1]], uWave: wave, uForce: +v.pressure,
            uFit: live ? xf ?? [0,0,0,0] : [1/(scale*1.8),1,.5,0],
          }
          const keep = glState(gl,state)
          try {
            gl.activeTexture(gl.TEXTURE0)
            if (shadow && shade) {
              gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
              gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
              gl.bindTexture(gl.TEXTURE_2D,shade)
              gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,shadow.canvas)
            }
            gl.bindVertexArray(vao)
            gl.disable(gl.BLEND)
            if (xf && status && trail && residue) {
              const width = Math.round(288*w/h)
              trail[1].fit(width,288)
              bindFramebufferInfo(gl,trail[1])
              residue({ ...common, uSize: [width,288], uDt: dt, uSpeed: speed,
                uOld: trail[0].attachments[0], uKeep: generation===status.generation ? Math.exp(-dt/.19) : 0 })
              trail.reverse()
              generation = status.generation
            } else generation = -1
            target.fit(w,h)
            bindFramebufferInfo(gl,target)
            gl.clearBufferfv(gl.COLOR,0,[0,0,0,0])
            gl.enable(gl.BLEND)
            gl.blendEquation(gl.FUNC_ADD)
            gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
            gl.useProgram(trees.program)
            const cols = Math.ceil((w/h+.3)/.034)
            setUniforms(trees,{ ...common, uAtlas: atlas, uCols: cols })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cols*55)
            gl.disable(gl.BLEND)
            gl.bindFramebuffer(gl.FRAMEBUFFER,keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
            gl.viewport(...(keep.get('VIEWPORT') as [number,number,number,number]))
            finish({ ...common, uLive: live, uPlasma: +v.fill===1,
              uPhase: beat%1, uTree: target.attachments[0], uResidue: trail?.[0].attachments[0] ?? random,
              uCam: xf ? (status?.maskReady ? tonedPair ?? paired.tex : cam.tex) : random })
            gl.useProgram(needles.program)
            gl.enable(gl.BLEND)
            gl.blendFunc(gl.ONE,gl.ONE)
            setUniforms(needles,{ ...common, uHats: d.hats })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,size ? 512 : 2048)
          } finally {
            restore(gl,keep)
          }
        },
        dispose() {
          release()
          gl.deleteVertexArray(vao)
          for (const t of [atlas, random, shade]) gl.deleteTexture(t)
          for (const t of [target,...(trail ?? [])]) {
            gl.deleteTexture(t.attachments[0])
            gl.deleteFramebuffer(t.framebuffer)
          }
        },
      }
    },
  }
}

export const escape = preset(false)
export const escapeCam = preset(true)
