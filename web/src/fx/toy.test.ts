import { expect, test } from 'vitest'
import { count, FACE, HANDS, use } from '../camera/users'
import { addLayer, moveLayer, newScene } from '../edit'
import { BUFFER_BYTES_MAX, bufferBytes, POINTS_MAX, readsCamera, readsPoints, resolveLink, splitToy } from './toy'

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
    { line: 1, msg: '"// @bufer A" is a comment: the form is "// @buffer A-D [WxH [f32]]"' },
    { line: 2, msg: '"// @buffer E" is a comment: the form is "// @buffer A-D [WxH [f32]]"' },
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
  const r = split(['// @common', '// @channel1 A', '// @buffer A', '// @channel0 A', '// @channel3 audio', 'A();', '// @image', '// @channel2 A', '// @channel1 video', 'I();'])
  expect(r.issues).toEqual([])
  expect(r.passes.map((p) => p.channels)).toEqual([['A', 'noise', 'noise', 'audio'], ['audio', 'noise', 'A', 'noise']])
  expect(r.warnings.map((w) => w.line)).toEqual([2, 9])
  expect(r.warnings[1].msg).toBe('"// @channel1 video" is a comment: the form is "// @channel0-3 audio|noise|A-D|below|input|camera|mask|hands|face|layer:<a-z0-9_-, 1-32>"')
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

test('T-PT1 // @points N (1..POINTS_MAX) and // @lines N (even) start a pass with its count; any other count warns', () => {
  expect(POINTS_MAX).toBe(1_048_576)
  const r = split([MAIN, '// @points 1', 'P();', '// @lines 1048576', 'L();']) // the T-TOY7 line of 1.1 is a pass now
  expect(r.issues).toEqual([])
  expect(r.warnings).toEqual([])
  expect(r.passes.map((p) => [p.kind, p.name, p.line, p.count])).toEqual([['image', 'image', 1, undefined], ['points', 'points', 2, 1], ['lines', 'lines', 4, 1_048_576]])
  expect(r.passes[1].code).toBe('#line 2\n// @points 1\nP();')
  const bad = split(['// @points 0', '// @points 1048577', '// @points', '// @points 1e3', '// @lines 3', '// @lines 0', '// @lines 1048578', '// @point 100', MAIN])
  expect(bad.passes.map((p) => p.name)).toEqual(['image'])
  expect(bad.issues).toEqual([])
  expect(bad.warnings.map((w) => w.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  expect(bad.warnings[1].msg).toBe('"// @points 1048577" is a comment: the form is "// @points 1-1048576"')
  expect(bad.warnings[4].msg).toBe('"// @lines 3" is a comment: the form is "// @lines 2-1048576, even"')
  expect(split(['// @points 8', 'P();', '// @points 9', 'Q();']).issues).toEqual([{ pass: 'points', line: 3, msg: 'a second points pass; the first is at line 1' }])
})

test('T-PT2 f32 needs a size: "// @buffer A f32" is one warning and no buffer; "// @buffer A 256x256 f32" sets f32', () => {
  const r = split(['// @buffer A f32', MAIN])
  expect(r.passes.map((p) => p.name)).toEqual(['image'])
  expect(r.issues).toEqual([])
  expect(r.warnings).toEqual([{ line: 1, msg: '"// @buffer A f32" is a comment: the form is "// @buffer A-D [WxH [f32]]"' }])
  const ok = split(['// @buffer A 256x256 f32', MAIN, '// @buffer B 64x64', MAIN, '// @image', MAIN])
  expect(ok.warnings).toEqual([])
  expect(ok.passes.map((p) => [p.name, p.size, p.f32])).toEqual([['A', [256, 256], true], ['B', [64, 64], undefined], ['image', undefined, undefined]])
})

test('T-PT4 an f32 buffer is an RGBA32F pair, 2 x 16 bytes a texel; a geometry pass holds none', () => {
  const r = split(['// @buffer A 256x256 f32', MAIN, '// @buffer B 256x256', MAIN, '// @points 1000', 'P();', '// @image', MAIN])
  expect(r.issues).toEqual([])
  expect(bufferBytes(r.passes.slice(0, 1), [1920, 1080])).toBe(2_097_152)
  expect(bufferBytes(r.passes, [1920, 1080])).toBe(2_097_152 + 1_048_576)
})

test('T-LIB1 every fx/lib/*.glsl opens with a licence or credit comment', () => {
  expect([...LIB.keys()]).toEqual(expect.arrayContaining(['camera', 'line', 'noise', 'points', 'raymarch', 'rot', 'sdf', 'tone']))
  for (const [name, src] of LIB) expect(/^(\/\/.*\n)+/.exec(src)?.[0], name).toMatch(/Credit:|Licen[cs]e/)
})

test('T-EX1 the multipass examples split with no issue and no warning, into their passes', () => {
  for (const [file, names] of [['feedback-trails', ['A', 'image']], ['reaction-diffusion', ['A', 'B', 'C', 'D', 'image']], ['points-morph', ['A', 'points', 'lines']], ['reflection', ['image']], ['matte', ['image']], ['camera-displace', ['A', 'image']], ['camera-points', ['points']]] as const) {
    const r = splitToy(shaders[`../editor/shaders/${file}.glsl`], LIB)
    expect({ issues: r.issues, warnings: r.warnings, passes: r.passes.map((p) => p.name) }, file).toEqual({ issues: [], warnings: [], passes: names })
  }
})

test('T-LNK1 below, input and layer:<name> (1-32 of a-z 0-9 _ -) parse; layer: with a bad name is a rule-2 warning', () => {
  const n32 = 'a'.repeat(32)
  const ok = split(['// @channel0 below', '// @channel1 input', `// @channel2 layer:${n32}`, '// @channel3 layer:arch_2-b', MAIN])
  expect({ issues: ok.issues, warnings: ok.warnings }).toEqual({ issues: [], warnings: [] })
  expect(ok.passes[0].channels).toEqual(['below', 'input', `layer:${n32}`, 'layer:arch_2-b'])
  const bad = split(['// @channel0 layer:', '// @channel0 layer:Arch', `// @channel0 layer:${n32}a`, '// @channel0 layer:a b', '// @channel0 layer:é', '// @channel0 layer arch', MAIN])
  expect(bad.issues).toEqual([])
  expect(bad.passes[0].channels).toEqual(DEFAULT) // each line stays a comment
  expect(bad.warnings.map((w) => w.line)).toEqual([1, 2, 3, 4, 5, 6])
  expect(bad.warnings[1].msg).toBe('"// @channel0 layer:Arch" is a comment: the form is "// @channel0-3 audio|noise|A-D|below|input|camera|mask|hands|face|layer:<a-z0-9_-, 1-32>"')
})

test('T-C8b a toy that reads layer:arch resolves to that layer document after addLayer and moveLayer; above the consumer, to none', () => {
  const code = `// @channel0 layer:arch\n${MAIN}`
  const [src] = splitToy(code, NO_LIB).passes[0].channels
  expect(src).toBe('layer:arch')
  const name = src.slice('layer:'.length)
  const d = newScene({ ref: 'native/tunnel' }) // held in edit.ts's docs: the edits below change d itself
  d.layers[0].name = 'arch'
  const arch = d.layers[0]
  const at = () => d.layers.findIndex((l) => l.gen.code === code) // the consumer
  addLayer(d, { ref: 'toy/t-c8b', code }) // arch, toy
  expect(resolveLink(d, at(), name)).toBe(arch)
  addLayer(d, { ref: 'native/spectrum' })
  moveLayer(d, 2, 0) // spectrum, arch, toy
  expect(resolveLink(d, at(), name)).toBe(arch)
  expect(resolveLink(d, at(), 'nope')).toBeUndefined()
  moveLayer(d, 1, 2) // spectrum, toy, arch: above the consumer
  expect(d.layers.map((l) => l.name)).toEqual([undefined, undefined, 'arch'])
  expect(resolveLink(d, at(), name)).toBeUndefined()
  expect(resolveLink(d, 2, name)).toBeUndefined() // not itself
})

test('T-CAM1 camera and mask parse in any pass; a node that reads either holds one camera user, none after its dispose', () => {
  const both = split(['// @buffer A', '// @channel0 camera', '// @channel1 mask', MAIN, '// @image', '// @channel2 mask', '// @channel3 camera', MAIN])
  expect({ issues: both.issues, warnings: both.warnings }).toEqual({ issues: [], warnings: [] })
  expect(both.passes.map((p) => p.channels)).toEqual([['camera', 'mask', 'noise', 'noise'], ['audio', 'noise', 'mask', 'camera']])
  const near = split(['// @channel0 cam', '// @channel1 masks', '// @channel2 Camera', MAIN])
  expect(near.passes[0].channels).toEqual(DEFAULT) // each line stays a comment
  expect(near.warnings.map((w) => w.line)).toEqual([1, 2, 3])
  // gl/live.ts's node(): users.use(readsCamera(passes)) at the build, the release at freeNode (the native/camera rule)
  const codes = [both.passes, split(['// @channel1 mask', MAIN]).passes, split(['// @channel0 below', MAIN]).passes, split([MAIN]).passes]
  expect(codes.map(readsCamera)).toEqual([true, true, false, false])
  const nodes = codes.map((p) => use(readsCamera(p)))
  expect(count()).toBe(2) // one per node, however many of its passes and channels read the camera
  nodes[0]()
  nodes[0]() // freed twice: still one user given back
  expect(count()).toBe(1)
  nodes.forEach((release) => release())
  expect(count()).toBe(0)
})

test('P-CH1 hands and face parse in any pass; readsPoints = the HANDS | FACE bits read, no camera user; #include <points> resolves as <camera>', () => {
  const both = split(['// @buffer A', '// @channel1 hands', MAIN, '// @image', '// @channel2 face', MAIN])
  expect({ issues: both.issues, warnings: both.warnings }).toEqual({ issues: [], warnings: [] })
  expect(both.passes.map((p) => p.channels)).toEqual([['audio', 'hands', 'noise', 'noise'], ['audio', 'noise', 'face', 'noise']])
  const hands = split(['// @channel1 hands', MAIN]).passes, face = split(['// @channel2 face', MAIN]).passes
  expect([hands, face, both.passes, split(['// @channel0 camera', MAIN]).passes].map(readsPoints)).toEqual([1, 2, 3, 0])
  expect([HANDS, FACE]).toEqual([1, 2]) // toy.ts's literal bits are users.ts's
  expect([hands, both.passes].map(readsCamera)).toEqual([false, false]) // no mask user (design _response_h)
  const bad = split(['// @channel1 hand', '// @channel2 faces', MAIN]) // an unknown kind: still a rule-2 warning, a comment
  expect(bad.passes[0].channels).toEqual(DEFAULT)
  expect(bad.warnings.map((w) => w.msg)).toEqual(['"// @channel1 hand"', '"// @channel2 faces"'].map((d) => `${d} is a comment: the form is "// @channel0-3 audio|noise|A-D|below|input|camera|mask|hands|face|layer:<a-z0-9_-, 1-32>"`))
  // fx/toydef.ts's `lib` (check.ts, contract.ts, live.ts): both in one pass, each text once; iCamXf declared under one guard
  const r = split(['// @points 21', '// @channel0 hands', '#include <camera>', '#include <points>', MAIN], LIB)
  expect(r.issues).toEqual([])
  const code = r.passes[0].code
  expect(['vec4 ptHand(sampler2D hands, int side, int i)', 'vec4 ptFace(sampler2D face, int i)', 'ivec2 ptEdge(sampler2D tex, int row, int e)', 'vec2 ptStage(vec2 c)', 'vec2 camUV(sampler2D cam, vec2 uv)'].filter((f) => !code.includes(f))).toEqual([])
  expect(code.match(/#ifndef VJW_CAM_XF\n#define VJW_CAM_XF\nuniform vec4 iCamXf;/g)).toHaveLength(code.match(/uniform vec4 iCamXf/g)!.length)
})
