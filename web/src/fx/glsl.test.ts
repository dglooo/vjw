import { describe, expect, test, vi } from 'vitest'
import type { NodeDoc } from '../doc'
import engineSrc from '../gl/engine.ts?raw'
import { straight } from '../gl/scene'
import { toyDef } from './catalog'
import { commentParams, toyErrors, wrapToy, wrapTransition } from './glsl'
import { splitToy } from './toy'

// toyDef lives in the catalog, whose natives take the page's WebGL, Butterchurn and the audio input at import
vi.mock('../gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} }))
vi.mock('../audio/input', () => ({ analyser: {}, ctx: {} }))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) }))

const count = (s: string, part: string) => s.split(part).length - 1
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n'
const UNIFORMS = [
  'uniform vec3 iResolution;', 'uniform float iTime;', 'uniform float iTimeDelta;', 'uniform int iFrame;',
  'uniform float iFrameRate;', 'uniform vec4 iMouse;', 'uniform vec4 iDate;', 'uniform float iSampleRate;',
  'uniform float iChannelTime[4];', 'uniform vec3 iChannelResolution[4];', 'uniform sampler2D iChannel0;',
  'uniform sampler2D iChannel1;', 'uniform sampler2D iChannel2;', 'uniform sampler2D iChannel3;',
]
const examples = import.meta.glob('../editor/shaders/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** toyDef before GPU engine 1.2 (catalog.ts at 6bec57f), frozen: the def a code without a directive keeps. */
const today = (n: NodeDoc) => {
  const w = wrapToy(`#define HW_PERFORMANCE 1\n${n.code}`)
  return { id: n.ref, name: 'Shadertoy', kind: 'generator', credit: n.credit ?? '', glsl: 300, passes: [{ persistent: false, float: false }], ...w, prefixLines: w.prefixLines + 1 }
}

describe('toyDef', () => {
  test("T-A1 a code without a directive builds today's def: every one-pass editor example and 2 slider toys", () => {
    const codes = [
      ...Object.values(examples).filter((code) => !/^\s*\/\/\s*@(common|image|buffer|points|lines)\b/m.test(code)), // the multipass and geometry ones: T-EX1
      'uniform float gain; // = 0.5\nuniform vec3 tint; // = vec3(1.0, 0.5, 0.25)\nvoid mainImage(out vec4 c, in vec2 p) { c = vec4(tint * gain, 1.0); }',
      'uniform int steps; // = 8\nuniform bool on; // = true\nuniform vec2 at; // = vec2(0.5)\nvoid mainImage(out vec4 c, in vec2 p) { c = vec4(at * float(steps), on ? 1.0 : 0.0, 1.0); }',
    ]
    codes.forEach((code, i) => {
      const n = { ref: `toy/t-a1-${i}`, code, credit: i % 2 ? `credit ${i}` : undefined }
      expect(toyDef(n), code.slice(0, 60)).toEqual(today(n))
    })
  })

  test('T-DEF1 two buffers and an image: 3 passes in the order written, their targets, sizes, channels and programs', () => {
    const main = (body: string) => `void mainImage(out vec4 c, in vec2 p) { c = ${body}; }`
    const def = toyDef({ ref: 'toy/t-def1', code: [
      '// @buffer A 64x32', '// @channel0 A', main('texture(iChannel0, p / iResolution.xy) + 0.1'),
      '// @buffer B', '// @channel1 A', 'uniform float gain; // = 0.5', main('gain * texture(iChannel1, p / iResolution.xy)'),
      '// @image', '// @channel0 B', main('texture(iChannel0, p / iResolution.xy)'),
    ].join('\n') })
    expect(def.passes.map((p) => ({ ...p, fs: undefined }))).toEqual([
      { target: 'A', persistent: true, float: true, width: '64', height: '32', channels: ['A', 'noise', 'noise', 'noise'] },
      { target: 'B', persistent: true, float: true, channels: ['audio', 'A', 'noise', 'noise'] },
      { persistent: false, float: false, channels: ['B', 'noise', 'noise', 'noise'] },
    ])
    const [a, b, image] = def.passes
    expect(image.fs).toBeUndefined() // the image draws with the def's program
    for (const [fs, at] of [[a.fs!, '#line 1\n// @buffer A 64x32\n'], [b.fs!, '#line 4\n// @buffer B\n'], [def.fs, '#line 8\n// @image\n']] as const) {
      expect(fs.startsWith(`${wrapToy('').fs.split('\nvoid main()')[0]}#define HW_PERFORMANCE 1\n${at}`), at).toBe(true) // today's header, then the pass
      expect(count(fs, 'void mainImage'), at).toBe(1)
    }
    expect(def.inputs.map((i) => i.name)).toEqual(['gain']) // B's slider is the node's: every pass that declares it reads it
    expect(def.prefixLines).toBe(0) // #line numbers the log in the code's lines
  })

  test('T-DEF3 #include <line> lands once in each pass: from // @common, from the pass, written twice', () => {
    const def = toyDef({ ref: 'toy/t-def3', code: [
      '// @common', '#include <line>',
      '// @buffer A', '#include <line>', 'void mainImage(out vec4 c, in vec2 p) { c = vec4(lineAA(p, vec2(0.0), iResolution.xy, 2.0)); }',
      '// @image', '#include <line>', '#include <line>', 'void mainImage(out vec4 c, in vec2 p) { c = vec4(lineD(p, vec2(0.0), vec2(9.0))); }',
    ].join('\n') })
    for (const fs of [def.passes[0].fs!, def.fs]) expect(count(fs, 'float lineD(')).toBe(1)
  })

  test('T-PT3 a geometry pass: draw, its own vs and fs, every toy uniform in its vertex stage; yaw and pitch only with one', () => {
    const point = 'void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) { pos = vec3(float(id) / float(count), texture(iChannel0, vec2(0.5)).x, 0.0); size = 2.0; color = vec4(1.0); }'
    const line = 'void mainLine(in int id, in int count, out vec3 pos, out float width, out vec4 color) { pos = vec3(float(id & 1), 0.0, 0.0); width = 1.0; color = vec4(1.0); }'
    const image = 'void mainImage(out vec4 c, in vec2 p) { c = texture(iChannel1, p / iResolution.xy); }'
    const def = toyDef({ ref: 'toy/t-pt3', code: ['// @buffer A 256x256 f32', image, '// @points 1000', '// @channel1 A', point, '// @lines 512', line, '// @image', '// @channel1 A', image].join('\n') })
    expect(def.passes.map((p) => ({ ...p, vs: undefined, fs: undefined }))).toEqual([
      { target: 'A', persistent: true, float: true, width: '256', height: '256', f32: true },
      { persistent: false, float: false, draw: { mode: 'points', count: 1000 }, channels: ['audio', 'A', 'noise', 'noise'] },
      { persistent: false, float: false, draw: { mode: 'lines', count: 512 } },
      { persistent: false, float: false, channels: ['audio', 'A', 'noise', 'noise'] },
    ])
    const [a, points, lines, img] = def.passes
    expect([a.vs, img.vs, img.fs, def.vs]).toEqual([undefined, undefined, undefined, wrapToy('').vs]) // the def's: the image's
    for (const [p, entry, varying] of [[points, 'mainPoint(gl_VertexID, 1000,', 'in float _s;'], [lines, 'mainLine(2 * gl_InstanceID + _e, 512,', 'in float _d, _h;']] as const) {
      expect(p.vs!.startsWith(HEAD), entry).toBe(true)
      for (const u of UNIFORMS) expect(count(p.vs!, u), u).toBe(1) // iChannel0 in the vertex stage too
      expect(count(p.vs!, entry)).toBe(1)
      expect(p.fs).toContain(varying)
    }
    expect(def.inputs).toEqual([{ name: 'yaw', type: 'float', min: -180, max: 180, default: 0 }, { name: 'pitch', type: 'float', min: -80, max: 80, default: 0 }]) // bindable: no `bindable: false`
    expect(toyDef({ ref: 'toy/t-pt3-image', code: image }).inputs).toEqual([])
    expect(toyDef({ ref: 'toy/t-pt3-buffer', code: ['// @buffer A 64x64 f32', image, '// @image', image].join('\n') }).inputs).toEqual([])
    const only = toyDef({ ref: 'toy/t-pt3-only', code: `// @points 64\n${point}` }) // no image: its pass draws with the def's program
    expect(only.passes).toEqual([{ persistent: false, float: false, draw: { mode: 'points', count: 64 } }])
    expect(count(only.vs, 'mainPoint(gl_VertexID, 64,')).toBe(1)
  })

  test("T-ALPHA1 // @image alpha: the image keeps its code's alpha, the def is alpha straight; without it: alpha 1, no alpha", () => {
    const image = 'void mainImage(out vec4 c, in vec2 p) { c = vec4(1.0, 0.5, 0.25, 0.5); }'
    const kept = toyDef({ ref: 'toy/t-alpha1', code: `// @image alpha\n${image}` })
    expect(kept.alpha).toBe('straight')
    expect(straight(kept)).toBe(true) // what live.ts reads: off the direct path, the normal composite premultiplies it
    expect(kept.fs.endsWith('\nvoid main() { mainImage(_o, gl_FragCoord.xy); }\n')).toBe(true)
    for (const code of [image, `// @image\n${image}`, `// @image straight\n${image}`]) {
      const forced = toyDef({ ref: 'toy/t-alpha1-off', code })
      expect('alpha' in forced, code).toBe(false)
      expect(straight(forced), code).toBe(false)
      expect(forced.fs.endsWith('\nvoid main() { mainImage(_o, gl_FragCoord.xy); _o.a = 1.0; }\n'), code).toBe(true)
    }
    expect(splitToy(`// @image straight\n${image}`, new Map()).warnings).toEqual([{ line: 1, msg: '"// @image straight" is a comment: the form is "// @image [alpha]"' }])
  })

  test('T-ALPHA2 a buffer keeps the alpha its code wrote (four channels of state); the image beside it still gets alpha 1', () => {
    const main = 'void mainImage(out vec4 c, in vec2 p) { c = vec4(0.5); }'
    const def = toyDef({ ref: 'toy/t-alpha2', code: ['// @buffer A 8x8 f32', main, '// @image', main].join('\n') })
    expect(def.passes[0].fs!.endsWith('\nvoid main() { mainImage(_o, gl_FragCoord.xy); }\n')).toBe(true)
    expect(def.fs.endsWith('\nvoid main() { mainImage(_o, gl_FragCoord.xy); _o.a = 1.0; }\n')).toBe(true)
    expect('alpha' in def).toBe(false) // the layer's picture stays opaque: not straight
  })
})

describe('commentParams', () => {
  test('a float default, a non-numeric comment and a vec2 default', () => {
    expect(commentParams([
      'uniform float speed; // = 1.5',
      'uniform float mode; // = fast',
      'uniform vec2 center; // = vec2(0.25, -0.5)',
    ].join('\n'))).toEqual([
      { name: 'speed', type: 'float', default: 1.5, min: 0, max: 3 },
      { name: 'center', type: 'point2D', default: [0.25, -0.5] },
    ])
  })

  test('the spellings found in gl-transitions; anything not a plain literal of the right type is skipped', () => {
    expect(commentParams(`
uniform float zero;// = 0
  uniform float back ; //= -1.0 ; // a trailing comment
uniform float five;      // = 5.;
uniform int steps; // = 50
uniform bool on; // = true
uniform bool off; // = false
uniform vec2 splat; // = vec2(.5)
uniform vec3 tint; // = vec3(1.0, 0.5, 0.0)
uniform vec4 shadow; // = vec4(0.,0.,0.,.6);
uniform bool maybe; // = 1
uniform float third; // = 1.0/3.0
uniform float notVec; // = vec2(1.0)
uniform vec3 wrongCtor; // = vec4(1.0)
uniform vec2 three; // = vec2(1.0, 2.0, 3.0)
uniform vec2 expr; // = vec2(1.0 / 3.0, 0.5)
uniform ivec2 grid; // = ivec2(10, 10)
uniform vec3 color /* = vec3(0.9, 0.4, 0.2) */;
uniform sampler2D map;
uniform float nextLine;
// = 2.0
// uniform float commented; // = 1.0
`)).toEqual([
      { name: 'zero', type: 'float', default: 0, min: 0, max: 1 },
      { name: 'back', type: 'float', default: -1, min: -2, max: 2 },
      { name: 'five', type: 'float', default: 5, min: 0, max: 10 },
      { name: 'steps', type: 'long', default: 50, min: 0, max: 100 },
      { name: 'on', type: 'bool', default: true },
      { name: 'off', type: 'bool', default: false },
      { name: 'splat', type: 'point2D', default: [0.5, 0.5] },
      { name: 'tint', type: 'color', default: [1, 0.5, 0] },
      { name: 'shadow', type: 'color', default: [0, 0, 0, 0.6] },
    ])
  })
})

describe('wrapToy', () => {
  const paste = 'void mainImage(out vec4 c, in vec2 p) { c = vec4(p / iResolution.xy, 0.0, 1.0); } // no newline at the end'
  const toy = wrapToy(`// marker\nuniform float gain; // = 2.0\n${paste}`)

  test('the ES 3.00 prefix declares every Shadertoy uniform once, then the paste, then main()', () => {
    expect(toy.fs.startsWith(HEAD)).toBe(true)
    for (const u of [...UNIFORMS, 'out vec4 _o;']) expect(count(toy.fs, u), u).toBe(1)
    // main() sits on its own line, so a trailing // comment in the paste can't swallow it
    expect(toy.fs.endsWith(`${paste}\nvoid main() { mainImage(_o, gl_FragCoord.xy); _o.a = 1.0; }\n`)).toBe(true)
    expect(toy.inputs).toEqual([{ name: 'gain', type: 'float', default: 2, min: 0, max: 4 }])
  })

  test('prefixLines is the number of lines before the paste', () => {
    expect(toy.prefixLines).toBeGreaterThan(0)
    expect(toy.fs.split('\n').indexOf('// marker')).toBe(toy.prefixLines)
  })

  test('vs is the engine triangle VS', () => {
    expect(engineSrc).toContain(toy.vs)
  })
})

describe('toyErrors', () => {
  test('ERROR lines by code line; a WARNING is dropped, a line past the code (main()) has none', () => {
    const log = "ERROR: 0:3: 'x' : undeclared identifier\nWARNING: 0:2: 'y' : unused\nERROR: 0:9: 'mainImage' : no matching overloaded function found\nERROR: 0:-4: before the code"
    expect(toyErrors(log, 5)).toEqual([
      { line: 3, msg: "'x' : undeclared identifier" },
      { line: 0, msg: "'mainImage' : no matching overloaded function found" },
      { line: 0, msg: 'before the code' },
    ])
  })

  test('a log with no ERROR line (a link failure, a length error) is one entry with no line', () => {
    expect(toyErrors('failed to link\n', 5)).toEqual([{ line: 0, msg: 'failed to link' }])
  })

  test('T-DEF2 a multipass log (#line numbers, the pass in the source string slot) gives { pass, line, msg }', () => {
    const log = "ERROR: B:12: 'x' : undeclared identifier\nWARNING: A:3: 'y' : unused\nERROR: image:31: past the code\nERROR: 0:7: a plain toy's"
    expect(toyErrors(log, 30)).toStrictEqual([
      { pass: 'B', line: 12, msg: "'x' : undeclared identifier" },
      { pass: 'image', line: 0, msg: 'past the code' },
      { line: 7, msg: "a plain toy's" },
    ])
  })
})

describe('wrapTransition', () => {
  const body = '// Author: someone\nuniform float amount; // = 0.5\nvec4 transition(vec2 uv) {\n  return mix(getFromColor(uv), getToColor(uv), progress * amount);\n}\n'
  const t = wrapTransition(`#version 300 es\n${body}`)

  test('the documented host around the source: from/to, progress/ratio, getFromColor/getToColor, main()', () => {
    expect(t.fs.startsWith(HEAD)).toBe(true)
    expect(count(t.fs, '#version')).toBe(1) // the source's own line is stripped
    for (const u of [
      'uniform sampler2D from, to;', 'uniform float progress, ratio;', 'uniform vec2 uRes;', 'out vec4 outColor;',
      'vec4 getFromColor(vec2 uv) { return texture(from, uv); }', 'vec4 getToColor(vec2 uv) { return texture(to, uv); }',
    ]) expect(count(t.fs, u), u).toBe(1)
    expect(t.fs.indexOf('vec4 getToColor')).toBeLessThan(t.fs.indexOf(body)) // declared before the body uses them
    expect(t.fs.endsWith(`${body}\nvoid main() { outColor = transition(gl_FragCoord.xy / uRes); }\n`)).toBe(true)
    expect(t.inputs).toEqual([{ name: 'amount', type: 'float', default: 0.5, min: 0, max: 1 }])
    expect(t.vs).toBe(wrapToy('').vs)
  })

  test('a #version after leading comments is stripped too, the rest is kept', () => {
    const fs = wrapTransition(`// header\n#version 300 es\n${body}`).fs
    expect(count(fs, '#version')).toBe(1)
    expect(fs).toContain('// header\n')
    expect(fs).toContain(body)
    expect(wrapTransition(body).fs).toContain(`return texture(to, uv); }\n${body}\nvoid main()`) // no #version: verbatim
  })
})
