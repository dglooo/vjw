// The AI guides as public pages of a build (user 2026-11-21): web/public/ai/*.md, served at <base>ai/, no token. They
// are copies of docs/, the source the relay and the dev server read. After an edit there: cp ../docs/ai-shader-guide.md
// public/ai/shader-guide.md && cp ../docs/ai-chatgpt.md public/ai/chatgpt.md (cwd = web/).
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from './bind'
import { checkScene } from './check'
import { contract } from './contract'
import { catalog } from './fx/catalog'
import type { Caps } from './gl/caps'
import { finish } from './gl/finish'
import { CALLS } from './shaderfile'

// The natives and gl/finish take the page's canvas + WebGL at import (contract.test.ts's mocks)
vi.mock('./gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} }))
vi.mock('./audio/input', () => ({ analyser: {}, ctx: {} }))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) }))

const fsId = 'node:fs' // the app tsconfig has no node types (presets.test.ts)
const read = async (path: string) => ((await import(/* @vite-ignore */ fsId)) as { readFileSync(p: URL, enc: 'utf8'): string }).readFileSync(new URL(path, import.meta.url), 'utf8')

test('web/public/ai/ holds the docs/ guides as they are', async () => {
  for (const [page, src] of [['shader-guide.md', 'ai-shader-guide.md'], ['chatgpt.md', 'ai-chatgpt.md']])
    expect(await read(`../public/ai/${page}`), `copy docs/${src} to web/public/ai/${page}`).toBe(await read(`../../docs/${src}`))
})

test('the guide § 10 and SKILL.md (plan 10.7): the calls table names exactly CALLS\' scene calls; each example scene passes checkScene', async () => {
  const guide = await read('../../docs/ai-shader-guide.md'), skill = await read('../../deploy/skill/vjw-shader/SKILL.md')
  const table = /### 10\.2 The calls\n\n([\s\S]*?)\n\n/.exec(guide)![1]
  expect([...table.matchAll(/^\| `([\w.]+)` \|/gm)].map((m) => m[1]).slice(1)).toEqual(CALLS.filter((c) => !['push', 'state', 'export'].includes(c)))
  // 10.8: the contract row names each key contract() answers, and a source's keys
  const row = /^\| `contract` \|.*$/m.exec(table)![0], c = contract({ refs: new Map([[finish.id, finish]]), sources: ['bass'], size: [1920, 1080] }, {} as Caps, 'light')
  for (const k of Object.keys(c)) expect(row).toContain(`\`${k}\``)
  expect(row).toContain(`{ ${Object.keys(c.sources[0]).join(', ')} }`)
  const arch = 'uniform float rings; // = 6.0\nuniform float swell; // = 0.0\nvoid mainImage(out vec4 c, in vec2 p) { c = vec4(rings * swell); }' // the sliders the texts name
  for (const json of [/### 10\.1 The scene document\n\n```json\n([\s\S]*?)\n```/.exec(guide)![1], /A minimal `scene\.json`.*\n\n```json\n([\s\S]*?)\n```/.exec(skill)![1]]) {
    const scene: unknown = JSON.parse(json, (k, v: unknown) => (k === 'code' && v === '@file:arch.glsl' ? arch : v))
    expect(checkScene(scene, { refs: new Map([...catalog, [finish.id, finish]]), sources: SOURCE_IDS, size: [1920, 1080] })).toMatchObject({ errors: [], warnings: [] })
  }
})
