import { expect, test } from 'vitest'
import { splitToy } from '../fx/toy'
import { addSection, replaceSection, sections, setChannel } from './sections'

const shaders = import.meta.glob('./shaders/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
// catalog.ts's `lib` (as fx/toy.test.ts reads it: the catalog imports the natives, which need the page's WebGL)
const LIB = new Map(Object.entries(import.meta.glob('../fx/lib/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([p, s]) => [p.slice('../fx/lib/'.length, -'.glsl'.length), s]))
const TRAILS = shaders['./shaders/feedback-trails.glsl']
const RD = shaders['./shaders/reaction-diffusion.glsl']
const ONE = shaders['./shaders/new.glsl']
const MULTI = shaders['./shaders/template-multipass.glsl']
const MAIN = 'void mainImage(out vec4 o, in vec2 p) { o = vec4(1.0); }'

test('T-TAB1 replacing one section leaves every other byte equal', () => {
  expect(sections(TRAILS).map((t) => [t.name, t.line])).toEqual([['common', 1], ['A', 12], ['image', 37]]) // the header joins the first tab
  expect(sections(RD).map((t) => [t.name, t.line])).toEqual([['common', 1], ['A', 22], ['B', 35], ['C', 38], ['D', 41], ['image', 45]])
  for (const code of [TRAILS, RD]) {
    const tabs = sections(code)
    expect(tabs.map((t) => t.text).join('\n')).toBe(code) // the tabs tile the code
    tabs.forEach((t, i) => {
      const at = tabs.slice(0, i).reduce((n, u) => n + u.text.length + 1, 0) // t's first byte
      for (const text of ['', 'x', 'a\n\nb\n']) expect(replaceSection(code, t, text)).toBe(code.slice(0, at) + text + code.slice(at + t.text.length))
    })
  }
  // code before the first section line is the image pass, its own tab; a Windows file keeps its \r
  expect(sections(`${MAIN}\n// @buffer A\nA();`)).toEqual([{ name: 'image', line: 1, text: MAIN }, { name: 'A', line: 2, text: '// @buffer A\nA();' }])
  expect(sections('// @buffer A 64x32\r\nA();\r\n// @image\r\nI();').map((t) => [t.name, t.text])).toEqual([['A', '// @buffer A 64x32\r\nA();\r'], ['image', '// @image\r\nI();']])
})

test('T-TAB2 addSection appends a valid directive: splitToy on the result has 0 issues', () => {
  const cases: [string, string[]][] = [[ONE, ['common', 'A', 'points', 'lines']], [TRAILS, ['B', 'points', 'lines']], [`// @buffer A\n${MAIN}`, ['image']]]
  for (const [code, names] of cases)
    for (const name of names) {
      const out = addSection(code, name)
      expect(out.startsWith(code)).toBe(true)
      expect(sections(out).at(-1)?.name).toBe(name)
      expect(splitToy(out, LIB)).toMatchObject({ issues: [], warnings: [] })
    }
  const all = ['common', 'A', 'B', 'C', 'D', 'points', 'lines'].reduce(addSection, ONE)
  expect(sections(all).map((t) => t.name)).toEqual(['image', 'common', 'A', 'B', 'C', 'D', 'points', 'lines'])
  expect(splitToy(all, LIB)).toMatchObject({ issues: [], warnings: [] })
})

test('T-TAB3 a single-pass code is one tab, the whole code, and round-trips byte-equal', () => {
  for (const code of [ONE, '', `${MAIN}\r\n`, '// a header only\n// @bufer A\n']) {
    const tabs = sections(code)
    expect(tabs).toEqual([{ name: 'image', line: 1, text: code }])
    expect(replaceSection(code, tabs[0], tabs[0].text)).toBe(code)
  }
  for (const code of Object.values(shaders)) expect(sections(code).reduce((c, t) => replaceSection(c, t, t.text), code)).toBe(code)
})

test('T-CH1 setChannel sets, replaces and removes a // @channelN line; every other byte stays equal', () => {
  const tab = (code: string, name: string) => sections(code).find((t) => t.name === name)!
  const set = setChannel(MULTI, tab(MULTI, 'A'), 0, 'A') // a new line after the tab's last directive line
  expect(set).toBe(MULTI.replace('// @buffer A\n// @channel1 A\n', '// @buffer A\n// @channel1 A\n// @channel0 A\n'))
  const re = setChannel(set, tab(set, 'A'), 0, 'layer:arch') // in place
  expect(re).toBe(set.replace('// @channel0 A\n#include', '// @channel0 layer:arch\n#include'))
  expect(splitToy(re, LIB).passes.map((p) => p.channels)).toEqual([['layer:arch', 'A', 'noise', 'noise'], ['A', 'noise', 'noise', 'noise']])
  expect(setChannel(re, tab(re, 'A'), 0, 'audio')).toBe(MULTI) // the default removes it
  expect(setChannel(MULTI, tab(MULTI, 'image'), 0, 'audio')).toBe(MULTI.replace('// @image\n// @channel0 A\n', '// @image\n'))
  // a tab without a directive line (one pass): at its top; a tab that ends on its section line: after it
  expect(setChannel(ONE, sections(ONE)[0], 3, 'below')).toBe(`// @channel3 below\n${ONE}`)
  expect(setChannel(`${MAIN}\n// @buffer A`, sections(`${MAIN}\n// @buffer A`)[1], 2, 'A')).toBe(`${MAIN}\n// @buffer A\n// @channel2 A`)
  // two lines for one channel (the last one counts) fold into one, at the last one's place
  const two = `// @image\n// @channel0 A\n${MAIN}\n// @channel0 B`
  expect(setChannel(two, sections(two)[0], 0, 'noise')).toBe(`// @image\n${MAIN}\n// @channel0 noise`)
  // every pass tab of every example and template, every channel: C, then back to what it read, is the code again
  for (const code of Object.values(shaders))
    for (const t of sections(code).filter((u) => u.name !== 'common'))
      for (const n of [0, 1, 2, 3]) {
        const read = (c: string) => splitToy(c, LIB).passes.find((p) => p.name === t.name)!.channels[n]
        const out = setChannel(code, t, n, 'C')
        expect(read(out), `${t.name} ${n}`).toBe('C')
        expect(setChannel(out, sections(out).find((u) => u.line === t.line)!, n, read(code))).toBe(code)
      }
})

test('T-TPL1 the New modes (Classic fragment, Multipass, GPU particle scene): 0 issues, 0 warnings', () => {
  for (const [file, passes] of [['new', ['image']], ['template-multipass', ['A', 'image']], ['template-points', ['points']]] as const) {
    const r = splitToy(shaders[`./shaders/${file}.glsl`], LIB)
    expect({ issues: r.issues, warnings: r.warnings, passes: r.passes.map((p) => p.name) }, file).toEqual({ issues: [], warnings: [], passes })
  }
  expect(shaders['./shaders/template-points.glsl']).toMatch(/^#include <points>$/m)
})
