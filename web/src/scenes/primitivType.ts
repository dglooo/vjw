// Inspired by Meebs' PRIMITIV_logik (VS2). Original lettering, sequencing and single-pass dispersion.
// As in native/text, the global text toggle hides the layer. Kick moves ink via the shared ⚡ gate.
import { TEXT_MAX } from '../doc'
import { fullscreenProgram } from '../gl/engine'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { store } from '../store'
import { Pattern } from './liveMotion'
import { masks } from './stageMask'
import { raster } from './primitivGlyphs'

export function pagesFor(text: string, mode: number) {
  const phrase = text.slice(0, TEXT_MAX).trim().replace(/\s+/g, ' ').toUpperCase()
  // Compose Ё and Й first. A stray combining mark must never get a beat of its own.
  if (mode === 3) return phrase.normalize('NFC').match(/[^\s\p{M}]/gu) ?? ['']
  const words = phrase.split(' ')
  if (words.length === 1 || mode === 2) return [phrase]
  return mode === 1 ? words : [phrase, ...words]
}

// Start each edit on its first page. Reacquiring sync and backward PLL corrections cannot double-step.
export function sequence() {
  let index = 0
  let last = NaN
  let next = 0
  let changed = 0
  let locked = false
  return (time: number, beat: number, bpm: number, beats: number, count: number, fallbackTime = time) => {
    const grid = bpm > 0
    const now = grid ? beat : fallbackTime * 2
    if (grid !== locked || !Number.isFinite(last) || now < last - 0.5) {
      next = Math.floor(now + 0.5) + beats
      locked = grid
      changed = time
    }
    last = now
    if (now >= next && time - changed >= 0.4) {
      next = Math.floor(now) + beats
      changed = time
      index = (index + 1) % count
    }
    return index
  }
}

const FS = `#version 300 es
precision highp float;
uniform sampler2D uMask;
uniform vec2 uRes, uBox, uAxis;
uniform float uTime, uHot, uUnit, uSplit, uPremul;
out vec4 outColor;

vec3 grain(vec2 xy) {
  vec3 p = fract(vec3(xy.xyx) * vec3(.1031, .1030, .0973) + fract(uTime * .731));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

void main() {
  vec2 p = gl_FragCoord.xy - .5 * uRes;
  vec2 ink = (p - uAxis.yx * uHot * .021 * uRes.y) * vec2(1., -1.);
  vec2 q = .5 + ink/uBox;
  vec2 dx = vec2(1./uBox.x, 0.);
  vec2 dy = vec2(0., 1./uBox.y);
  if (any(greaterThan(abs(q-.5), vec2(.5)))) { outColor = vec4(0.); return; }
  vec3 n = grain(gl_FragCoord.xy);
  vec2 axis = uAxis + .45 * (ink/uBox);
  vec2 d = axis * uUnit * uSplit * (1. + .38*uHot) / uBox;
  // A dense white filament through a moving fan of wavelengths, with rare, larger flecks.
  vec2 spray = (n.xy - .5) * (1.2 + 9. * pow(n.z, 3.)) * uUnit / uBox;
  q += spray;
  float core = textureGrad(uMask, q, dx, dy).a;
  vec3 rgb = vec3(.68 * core);
  for (int i = -4; i <= 4; i++) {
    float t = (float(i) + .65 * (n.y-.5)) * .25;
    vec3 weight = max(vec3(0.), 1. - abs(t - vec3(-.63,0.,.63)) * 1.36);
    rgb += .54 * weight * textureGrad(uMask, q + d*t, dx, dy).a;
  }
  rgb = min(vec3(1.), rgb * (.88 + .36*n.x));
  float a = max(max(rgb.r, rgb.g), rgb.b);
  outColor = vec4(uPremul > .5 ? rgb : rgb/max(a, .001), a);
}`

export const primitivType: NativeDef = {
  id: 'native/primitiv-type', name: 'PRIMITIV TYPE', kind: 'generator', credit: 'VeeJay Wizard · inspired by Meebs',
  inputs: [
    { name: 'text', type: 'text', default: 'АТЛЕТИКА ЗВУКА', bindable: false },
    { name: 'mode', type: 'long', values: [0, 1, 2, 3], labels: ['phrase + words', 'words', 'phrase', 'letters'], default: 3, bindable: false },
    { name: 'beats', type: 'long', values: [2, 4, 8], labels: ['2 beats', '4 beats', '8 beats'], default: 2, bindable: false },
    { name: 'split', type: 'float', min: 0, max: 9, default: 5.5 },
    { name: 'hit', type: 'float', min: 0, max: 1, default: 0 },
  ],
  alpha: 'straight', flash: ['hit'],
  create(gl, size) {
    const pattern = new Pattern('Страница текста')
    const draw = fullscreenProgram(FS)
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const canvas = new OffscreenCanvas(1, 1)
    let [text, mode, beats] = ['', -1, -1]
    let pages: string[] = []
    let step = sequence()
    let angle = 0, hot = 0, aspect = 0
    let drawn = ''
    let mask = { width: 1, height: 1, scale: 1 }
    return {
      draw(f, v, _src, _s, blend) {
        if (text !== v.text || mode !== v.mode || beats !== v.beats) {
          text = String(v.text ?? '')
          mode = v.mode as number
          beats = v.beats as number
          pages = pagesFor(text, mode)
          step = sequence()
        }
        const moving = pattern.step(f.maskDt ?? f.dt, f.sync.beat, size ? 1 : masks.duration, !!size || pages.length < 2)
        const page = moving ? pages[step(f.layerTime ?? f.time, pattern.beat, f.sync.bpm, beats, pages.length, pattern.time)] : drawn
        const ratio = Math.round(10 * f.width / f.height) / 10
        if (drawn !== page || ratio !== aspect) {
          drawn = page
          aspect = ratio
          mask = raster(canvas, page, aspect)
          gl.bindTexture(gl.TEXTURE_2D, tex)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
          gl.generateMipmap(gl.TEXTURE_2D)
        }
        hot = heatStep(hot, v.hit as number, f.maskDt ?? f.dt)
        angle += f.dt * (.65 + 1.7 * f.energy.att.bass)
        const k = Math.min(.85 * f.width / mask.width, .65 * f.height / mask.height)
        const unit = k * (1 + .034 * hot)
        const stretch = Math.min(1.28, .70 * f.height / (mask.height * k))
        draw({
          uMask: tex, uRes: [f.width, f.height], uAxis: [Math.cos(angle), Math.sin(angle)],
          uBox: [canvas.width * unit / mask.scale, canvas.height * unit * stretch / mask.scale],
          uTime: f.time, uHot: hot, uUnit: unit, uSplit: v.split, uPremul: blend && blend !== 'normal' ? 1 : 0,
        })
      },
      hidden: () => !store.getSnapshot().text,
      dispose() { gl.deleteTexture(tex) },
    }
  },
}
