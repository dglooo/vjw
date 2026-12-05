// builtin:emerald-drift (GPU engine 3.5): the points built-in, one inline toy on #include <points> + the scene's finish.
import { expect, test } from 'vitest'
import { parseScene } from '../doc'
import { splitToy } from '../fx/toy'
import { BUILTIN } from './builtin'

// catalog.ts's `lib` (the catalog imports the natives, which need the page's WebGL)
const LIB = new Map(Object.entries(import.meta.glob('../fx/lib/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([p, s]) => [p.slice('../fx/lib/'.length, -'.glsl'.length), s]))

test('T-BI1 the points built-in parses, its code splits with 0 issues; unstarred, with the finish, after Cosmic Portal HDR', () => {
  const at = (id: string) => BUILTIN.findIndex((x) => x.id === id)
  const d = BUILTIN[at('builtin:emerald-drift')]
  expect(parseScene(JSON.parse(JSON.stringify(d)))).toStrictEqual(d)
  expect([d.name, d.star, d.layers.length, d.post?.ref, at(d.id)]).toEqual(['Emerald Drift', false, 1, 'native/finish', at('builtin:cosmic-portal-hdr') + 1])
  const { passes, issues, warnings } = splitToy(d.layers[0].gen.code!, LIB)
  expect({ issues, warnings }).toEqual({ issues: [], warnings: [] })
  expect(passes.map((p) => [p.kind, p.name, p.size ?? p.count])).toEqual([['buffer', 'A', [64, 1]], ['points', 'points', 262144]])
  const bind = { ...d.layers[0].gen.bind, ...d.layers[0].bind }
  expect(Object.keys(bind)).toEqual(['swell', 'twist', 'scatter', 'speed']) // motion only: a toy has no ⚡ input (I-FL1)
  for (const [k, b] of Object.entries(bind)) expect(Math.min(b.attack, b.release), k).toBeGreaterThan(0) // smoothed: nothing steps
})
