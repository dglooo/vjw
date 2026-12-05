import { expect, test } from 'vitest'
import { BUFFER_BYTES_MAX, bufferBytes, splitToy } from './toy'

const transitions = import.meta.glob('./transitions/*.glsl', { query: '?raw', import: 'default', eager: true })
const shaders = import.meta.glob('../editor/shaders/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
// catalog.ts's `lib` (the catalog imports the natives, which need the page's WebGL)
const LIB = new Map(Object.entries(import.meta.glob('./lib/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([p, s]) => [p.slice('./lib/'.length, -'.glsl'.length), s]))
const NO_LIB = new Map<string, string>()
const MAIN = 'void mainImage(out vec4 o, in vec2 p) { o = vec4(1.0); }'
const DEFAULT = ['audio', 'noise', 'noise', 'noise']
const split = (lines: string[], lib = NO_LIB) => splitToy(lines.join('\n'), lib)

test('T-C7 only a complete directive is one: the 12 gl-transitions // @ lines are comments; a near-miss warns', () => {
  const marks = Object.values(transitions).flatMap((src) => src.split('\n').filter((s) => s.startsWith('// @')))
  expect(marks).toHaveLength(12)
  expect(marks.every((s) => /^\/\/ @(color|param|range)\b/.test(s))).toBe(true)
  const code = [...marks, MAIN].join('\n')
  expect(splitToy(code, NO_LIB)).toEqual({ passes: [{ kind: 'image', name: 'image', code, line: 1, channels: DEFAULT }], issues: [], warnings: [] })
  const typos = split(['// @bufer A', '// @buffer E', MAIN])
  expect(typos.passes.map((p) => p.name)).toEqual(['image'])
  expect(typos.issues).toEqual([])
  expect(typos.warnings).toEqual([
    { line: 1, msg: '"// @bufer A" is a comment: the form is "// @buffer A-D [WxH]"' },
    { line: 2, msg: '"// @buffer E" is a comment: the form is "// @buffer A-D [WxH]"' },
  ])
})

test('T-C3d two 4096x4096 buffers are 536 870 912 bytes, above BUFFER_BYTES_MAX; an unsized buffer counts at the size given', () => {
  const big = split(['// @buffer A 4096x4096', MAIN, '// @buffer B 4096x4096', MAIN, '// @image', MAIN])
  expect(big.issues).toEqual([])
  expect(BUFFER_BYTES_MAX).toBe(268_435_456)
  expect(bufferBytes(big.passes, [1920, 1080])).toBe(536_870_912)
  expect(bufferBytes(big.passes, [1920, 1080])).toBeGreaterThan(BUFFER_BYTES_MAX)
  expect(bufferBytes(split(['// @buffer A', MAIN, '// @image', MAIN]).passes, [1920, 1080])).toBe(2 * 8 * 1920 * 1080)
})

test('T-TOY1 a code without a directive is one image pass: the code as given, line 1, the default channels', () => {
  const code = `uniform float speed; // = 1.5\n${MAIN}\n`
  expect(splitToy(code, NO_LIB)).toEqual({ passes: [{ kind: 'image', name: 'image', code, line: 1, channels: DEFAULT }], issues: [], warnings: [] })
  expect(splitToy('', NO_LIB).passes).toEqual([{ kind: 'image', name: 'image', code: '', line: 1, channels: DEFAULT }])
})

test('T-TOY2 passes in the order written, each from its section line; text before the first section line is the image pass', () => {
  const r = split(['// a header', '// @buffer B', 'B();', '// @buffer A 256x128', 'A();', '// @image', 'I();'])
  expect(r.issues).toEqual([])
  expect(r.passes.map((p) => [p.name, p.line, p.size])).toEqual([['B', 2, undefined], ['A', 4, [256, 128]], ['image', 6, undefined]])
  expect(r.passes.map((p) => p.code)).toEqual(['#line 2\n// @buffer B\nB();', '#line 4\n// @buffer A 256x128\nA();', '#line 6\n// @image\nI();'])
  const added = split([MAIN, '// @buffer A', MAIN]) // a section added under a single-pass toy
  expect(added.issues).toEqual([])
  expect(added.passes.map((p) => [p.kind, p.line, p.code])).toEqual([['image', 1, `#line 1\n${MAIN}`], ['buffer', 2, `#line 2\n// @buffer A\n${MAIN}`]])
  expect(splitToy('// @buffer A 64x32\r\nA();\r\n// @image\r\nI();', NO_LIB).passes.map((p) => [p.name, p.line, p.size])).toEqual([['A', 1, [64, 32]], ['image', 3, undefined]]) // a Windows file
})

test('T-TOY3 // @common text goes before every pass, wherever it stands', () => {
  const r = split(['// @buffer A', 'A();', '// @common', 'float k = 1.0;', '// @image', 'I();'])
  expect(r.issues).toEqual([])
  expect(r.warnings).toEqual([])
  expect(r.passes.map((p) => p.code)).toEqual([
    '#line 3\n// @common\nfloat k = 1.0;\n#line 1\n// @buffer A\nA();',
    '#line 3\n// @common\nfloat k = 1.0;\n#line 5\n// @image\nI();',
  ])
})

test('T-TOY4 channels: 0 audio, 1-3 noise; a // @channelN line sets its own pass; another source or one in @common warns', () => {
  const r = split(['// @common', '// @channel1 A', '// @buffer A', '// @channel0 A', '// @channel3 audio', 'A();', '// @image', '// @channel2 A', '// @channel1 below', 'I();'])
  expect(r.issues).toEqual([])
  expect(r.passes.map((p) => p.channels)).toEqual([['A', 'noise', 'noise', 'audio'], ['audio', 'noise', 'A', 'noise']])
  expect(r.warnings.map((w) => w.line)).toEqual([2, 9])
  expect(r.warnings[1].msg).toBe('"// @channel1 below" is a comment: the form is "// @channel0-3 audio|noise|A-D"')
  expect(split(['// @channel1 noise', MAIN]).passes).toEqual([{ kind: 'image', name: 'image', code: `// @channel1 noise\n${MAIN}`, line: 1, channels: DEFAULT }])
})

test('T-TOY5 #include <name>: the library text once per pass, then #line; an unknown name is an issue with its line', () => {
  const lib = new Map([['noise', 'float noise(vec2 p) { return 0.0; }']])
  const r = split(['// @common', '#include <noise>', '// @image', '#include <noise>', 'I();'], lib)
  expect(r.issues).toEqual([])
  expect(r.passes.map((p) => p.code)).toEqual(['#line 1\n// @common\nfloat noise(vec2 p) { return 0.0; }\n#line 3\n#line 3\n// @image\n\n#line 5\nI();'])
  expect(split(['#include <noise>', MAIN], lib).passes[0].code).toBe(`#line 1\nfloat noise(vec2 p) { return 0.0; }\n#line 2\n${MAIN}`)
  expect(split(['// @image', '#include <nope>', MAIN], lib).issues).toEqual([{ pass: 'image', line: 2, msg: 'unknown include <nope>' }])
})

test('T-TOY6 issues: a buffer named twice, a second image pass, a channel that reads a buffer the code does not have', () => {
  expect(split([MAIN, '// @buffer A', MAIN, '// @buffer A', MAIN, '// @image', '// @channel1 C', MAIN]).issues).toEqual([
    { pass: 'A', line: 4, msg: 'buffer A is named twice; the first is at line 2' },
    { pass: 'image', line: 6, msg: 'a second image pass; the first is at line 1' },
    { pass: 'image', line: 7, msg: 'channel1 reads buffer C, which this code does not have' },
  ])
  expect(split(['// @common', 'float k;']).issues).toEqual([{ msg: 'no pass: the code holds only // @common text' }])
})

test('T-TOY7 // @points 100 is a warning in this build, and no pass', () => {
  const r = split(['// @points 100', MAIN])
  expect(r.passes.map((p) => p.name)).toEqual(['image'])
  expect(r.issues).toEqual([])
  expect(r.warnings).toEqual([{ line: 1, msg: '"// @points 100" is a comment: "// @points" is not available in this build' }])
})

test('T-LIB1 every fx/lib/*.glsl opens with a licence or credit comment', () => {
  expect([...LIB.keys()]).toEqual(expect.arrayContaining(['line', 'noise', 'raymarch', 'rot', 'sdf', 'tone']))
  for (const [name, src] of LIB) expect(/^(\/\/.*\n)+/.exec(src)?.[0], name).toMatch(/Credit:|Licen[cs]e/)
})

test('T-EX1 the two multipass examples split with no issue and no warning, into their passes', () => {
  for (const [file, names] of [['feedback-trails', ['A', 'image']], ['reaction-diffusion', ['A', 'B', 'C', 'D', 'image']]] as const) {
    const r = splitToy(shaders[`../editor/shaders/${file}.glsl`], LIB)
    expect({ issues: r.issues, warnings: r.warnings, passes: r.passes.map((p) => p.name) }, file).toEqual({ issues: [], warnings: [], passes: names })
  }
})
