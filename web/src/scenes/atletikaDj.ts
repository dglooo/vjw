// АТЛЕТИКА ЗВУКА · DJ / Плазма. Original VeeJay Wizard camera and type rig.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { alterTurn } from './alterEgoMotion'
import { djArcs } from './atletikaArcs'
import { djCrop, djMantle, djType } from './atletikaMotion'
import { irisCoreBind, irisDischarge } from './irisCoreMotion'
import { frameMusic, weakHold } from './musicTail'
import { headline, printPoster } from './negativeLettering'
import { stormPrograms, teslaField } from './teslaField'
import { contour, HITS, LAMPS, teslaStorm } from './teslaStorm'
import fs from './atletikaDj.frag?raw'

const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'unit4.TEXTURE_2D',
  'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

const arcVS = `#version 300 es
precision highp float;
layout(location=0) in vec4 ends;
layout(location=1) in vec2 current;
uniform vec2 res;
out vec2 p;
flat out vec3 rod;
flat out highp int channel;
void main() {
  vec2 a = ends.xy * res, axis = ends.zw * res - a;
  float len = length(axis);
  vec2 d = len > .001 ? axis / len : vec2(1.,0.);
  channel = int(current.y);
  float r = max(.34, res.y * (channel > 1 ? .00135 : .00352) * current.x * current.x);
  if (channel == 4) r = max(.40, res.y * (.00016 + .00311 * current.x * current.x));
  if (channel == 5) r = max(1., res.y * .078 * current.x);
  if (channel == 6) r = max(.46, res.y * (.00026 + .00087 * current.x));
  rod = vec3(len, r, current.x);
  p = vec2((gl_VertexID & 1)==0 ? -r-1. : len+r+1., (gl_VertexID & 2)==0 ? -r-1. : r+1.);
  vec2 pos = a + mat2(d, vec2(-d.y, d.x)) * p;
  gl_Position = vec4(pos * 2. / res - 1., 0., 1.);
}`

const arcFS = `#version 300 es
precision highp float;
in vec2 p;
flat in vec3 rod;
flat in highp int channel;
uniform bool uCrossing;
out vec4 color;
void main() {
  float dist = length(p - vec2(clamp(p.x, 0., rod.x), 0.));
  float c = clamp(rod.y + .67 - dist, 0., 1.) * rod.z;
  if (channel == 4) {
    // Independent ionised channel and hairline core under the MAX blend.
    float hot = clamp(.66 + min(.68,rod.y*.21) - dist, 0., 1.);
    color = vec4(c, hot*rod.z, 0., 0.);
    return;
  }
  if (channel == 5) {
    float d = dist/rod.y;
    color = vec4(0., 0., clamp(.69+.046*rod.y-dist,0.,1.), rod.z*max(0.,1.-d)/(1.+19.*d*d));
    if (uCrossing) color = vec4(.68*color.a, color.a, color.b, 0.);
    return;
  }
  if (channel == 6) {
    color = vec4(0., 0., 2.16*c, 0.);
    return;
  }
  if (channel < 2) c *= 1. + .42 * (1. - smoothstep(.1, .72, rod.z));
  if (channel == 1) c *= 1. - .43 * smoothstep(.12, 1., dist/max(1.,rod.y));
  if (uCrossing) {
    // Keep the blue ionisation field in R. Cyan leaders use G, white B and red sparks A.
    float core = clamp(.64 + min(.78,rod.y*.24) - dist,0.,1.)*rod.z;
    float white = channel == 0 ? .29*c+.88*core : channel == 1 ? .46*core : 0.;
    color = vec4(.23*c, channel == 1 ? c : 0., white, channel >= 2 ? c : 0.);
    return;
  }
  color = vec4(channel == 0 ? c : 0., channel == 1 ? c : 0.,
               channel == 2 ? c : 0., channel == 3 ? c : 0.);
}`

const rhythm = { drop: 'Дроп', snare: 'Малый барабан', kick: 'Бочка', bass: 'Бас', hats: 'Хэты', build: 'Нарастание' }

type Rig = typeof import('../three/mantle')
let rig: Rig | undefined, loading: Promise<void> | undefined
const load = () => loading ??= import('../three/mantle').then(m => { rig = m }, (e: unknown) => {
  console.error('Мантия 3D: using the Tesla field after a load failure', e)
})

export const atletikaDj: NativeDef = {
  id: 'native/atletika-dj', name: 'АТЛЕТИКА ЗВУКА · DJ', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['camera', 'text', 'DJ', 'lightning', 'плазма'],
  bind: irisCoreBind, flash: ['drop', 'snare'],
  inputs: [
    { name: 'plasma', label: 'Солнечная плазма', type: 'bool', bindable: false, default: false },
    { name: 'brightness', label: 'Яркость плазмы', type: 'float', bindable: false, min: 0, max: 2, default: 1 },
    { name: 'edge', label: 'Толщина контура', type: 'float', bindable: false, min: 0, max: 2, default: 1 },
    { name: 'zoom', label: 'Масштаб DJ', type: 'float', bindable: false, min: .7, max: 1.6, default: 1 },
    { name: 'bolts', label: 'Сила молний', type: 'float', bindable: false, min: 0, max: 2, default: 1 },
    { name: 'speed', label: 'Скорость молний', type: 'float', bindable: false, min: .25, max: 2, default: 1 },
    { name: 'reveal', label: 'Раскрытие вручную', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'rate', label: 'Скорость раскрытия', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до спада', bindable: false },
    ...Object.entries(rhythm).map(([name, label]) => ({ name, label, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
    { name: 'tesla', label: 'Разряд Теслы', type: 'bool', bindable: false, default: false },
    { name: 'crossing', label: 'Встречные молнии', type: 'bool', bindable: false, default: true },
    { name: 'through', label: 'Камера в буквах', type: 'bool', bindable: false, default: true },
    { name: 'mantle', label: 'Мантия на дропе', type: 'bool', bindable: false, default: false },
    { name: 'storm3d', label: 'Гроза 3D · Three.js', type: 'bool', bindable: false, default: false },
    { name: 'volt', label: 'Живые молнии', type: 'bool', bindable: false, default: false },
  ],
  create(gl, size) {
    const draw = fullscreenProgram(fs), arc = program(arcVS, arcFS), lit = fullscreenProgram(fs.replace('\n', `\n#define VOLT ${LAMPS}\n#define HITS ${HITS}\n`)) // another program: the old looks keep theirs to the bit
    stormPrograms()
    const turn = alterTurn(), fit = djCrop(), strikes = djArcs(), drum = irisDischarge(), mantle = djMantle()
    const width = size ? Math.max(128, Math.min(1024, size[0] * 2)) : 2256
    const canvas = new OffscreenCanvas(width, width / 2)
    printPoster(canvas, headline, 1)

    const keep = glState(gl, [...state, 'UNPACK_FLIP_Y_WEBGL', 'UNPACK_PREMULTIPLY_ALPHA_WEBGL'])
    gl.activeTexture(gl.TEXTURE0)
    const field = renderTarget(false, false, { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.CLAMP_TO_EDGE })
    const ink = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, ink)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    gl.generateMipmap(gl.TEXTURE_2D)

    let seed = 4361, clock = 0, voltage = 0
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i ? 2 : 4, gl.FLOAT, false, 24, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    restore(gl, keep)
    const release = users.use(!size)
    let storm: ReturnType<Rig['mantle']> | undefined
    let current: ReturnType<typeof teslaField> | undefined
    let strike: ReturnType<typeof teslaStorm> | undefined
    return {
      draw(f, v, _src, s) {
        if (gl.isContextLost()) return
        const music = frameMusic(f, s)
        const reveal = turn(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, music)
        const snare = v.volt ? Math.max(+v.snare, s?.snare ?? 0) : +v.snare // there it lights nothing: a strike pays for its own light
        const hit = drum(music.dt, +v.kick, snare)
        const layout = djType(reveal, +v.bass, hit.recoil)
        const live = !size && cam.live && cam.video && !cam.error && cam.w && cam.h
        const xf = fit(cam.stats, live ? cam.w / cam.h : 0, cam.xf[0] < 0, music.dt, live ? clipStatus().generation : -1, +v.zoom)
        const front = mantle(reveal, +v.reveal, +v.rate, music)
        const sweep = xf && v.mantle && !v.plasma ? Math.fround(front) : 0
        const w = f.width, h = f.height
        clock += f.dt * (.63 + .68 * +v.bass + .32 * +v.hats)
        voltage += f.dt * +v.speed * (.74 + hit.snap * .64 + .26 * +v.bass)
        const crossing = !!v.tesla && !!v.crossing
        let stormField: WebGLTexture | undefined
        if (v.storm3d && v.tesla && !v.volt && +v.bolts > 0) {
          // Keep the existing Tesla field until Three.js is available.
          if (!rig) void load()
          else {
            storm ??= rig.mantle(gl)
            stormField = storm.render(w, h, voltage, layout, xf, cam.mask, crossing, hit.snap, +v.hats)
          }
        }
        const bolts = v.volt && v.tesla
          ? (strike ??= teslaStorm(!!size))({ dt: f.dt, pace: +v.speed, bpm: f.sync.bpm, kick: +v.kick, snare, hats: +v.hats, bass: +v.bass, build: +v.build, drop: +v.drop, reveal },
            { aspect: w / h, ...layout, person: xf && cam.bits ? contour(cam.bits, xf) : null }, () => !!f.flashBudget?.admit())
          : undefined
        const before = glState(gl, state)
        try {
          if (bolts) {
            stormField = (current ??= teslaField(gl, bolts.trees, !!size)).render(w, h, bolts)
            gl.bindVertexArray(null)
            gl.bindFramebuffer(gl.FRAMEBUFFER, before.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
            gl.viewport(...(before.get('VIEWPORT') as [number, number, number, number]))
          } else if (!stormField) {
            const data = strikes(voltage, w / h, layout, +v.hats, !!xf, !!v.tesla, crossing)
            gl.activeTexture(gl.TEXTURE0)
            field.fit(w, h)
            bindFramebufferInfo(gl, field)
            gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
            gl.enable(gl.BLEND)
            gl.blendEquation(gl.MAX)
            gl.useProgram(arc.program)
            gl.bindVertexArray(vao)
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
            setUniforms(arc, { res: [w, h], uCrossing: crossing })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 6)
            gl.disable(gl.BLEND)
            gl.bindVertexArray(null)
            gl.bindFramebuffer(gl.FRAMEBUFFER, before.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
            gl.viewport(...(before.get('VIEWPORT') as [number, number, number, number]))
            gl.bindTexture(gl.TEXTURE_2D, field.attachments[0])
            gl.generateMipmap(gl.TEXTURE_2D)
          } else {
            gl.disable(gl.BLEND)
            gl.bindVertexArray(null)
          }
          (bolts ? lit : draw)({
            uRes: [w, h], uTime: clock, uReveal: reveal, uBass: v.bass, uHats: v.hats, uFlare: hit.flare,
            uPlasma: v.plasma || sweep === 1, uMantle: sweep, uBrightness: v.brightness, uBolts: v.bolts, uEdge: v.edge,
            uTesla: v.tesla, uVoltage: voltage, uCrossing: crossing, uStorm3d: !bolts && !!stormField, uTouch: bolts?.touch, uCharge: bolts?.charge, uLamp: bolts?.lamps, uHit: bolts?.hit,
            uThrough: xf && v.tesla && v.through ? layout.through : 0, uMonoThrough: v.mantle,
            uRows: layout.rows, uWidths: layout.widths, uInk: ink, uField: stormField ?? field.attachments[0], uNoise: noise,
            uCamera: xf ? cam.tex : noise, uMask: xf ? cam.mask : noise, uFit: xf ?? [0, 0, 0, 0],
          })
        } finally {
          restore(gl, before)
        }
      },
      dispose() {
        release()
        storm?.dispose()
        current?.dispose()
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteTexture(ink)
        gl.deleteTexture(noise)
        gl.deleteTexture(field.attachments[0])
        gl.deleteFramebuffer(field.framebuffer)
      },
    }
  },
}
