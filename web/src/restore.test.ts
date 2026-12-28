import { expect, test } from 'vitest'
import { createAiDb, type Parked } from './aidb'
import type { SceneDoc } from './doc'
import { createLibrary, OPENER } from './library'
import { restorePlan } from './restore'
import { BUILTIN } from './scenes/builtin'

const scene = (id: string, star = false): SceneDoc => ({
  v: 1, id, name: `${id} name`, star, layers: [{ gen: { ref: 'native/tunnel' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
})
/** An in-memory `parked` store: auto-increment keys, rows in key order. */
function parkedStore(): Parked {
  const rows = new Map<number, unknown>()
  let n = 0
  return { all: async () => [...rows.values()], keys: async () => [...rows.keys()], add: async (d) => rows.set(++n, structuredClone(d)), del: async (k) => rows.delete(k as number) }
}
function lib() {
  const kv = new Map<string, string>()
  return createLibrary({ all: async () => [], put: async () => {}, del: async () => {} }, { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, v) }, () => {})
}

test('T-C3a a loss record with a draft, a user scene and a built-in: no suspect starts or rotates, the view is All, the draft is parked', async () => {
  const l = lib()
  await l.load()
  const mine = scene('mine', true) // starred: in All's rotation
  await l.put(mine)
  l.setView('rework')
  expect(l.playlist()[0]).toBe(OPENER) // viewing Rework keeps the explicit All source
  const draft = scene('draft')
  const plan = restorePlan({ stage: [OPENER, draft.id], flight: mine.id, draft }, l)
  expect(plan.marks.sort()).toEqual([OPENER, mine.id].sort()) // the unsaved draft has nothing to mark: it is parked
  const ai = createAiDb(parkedStore())
  for (const id of plan.marks) l.mark('rework', id, true)
  l.setView(plan.view)
  await ai.park(plan.park!)
  expect(l.view()).toBe('all')
  const p = l.playlist()
  expect(p.length).toBeGreaterThan(0)
  expect(p.filter((id) => [OPENER, mine.id, draft.id].includes(id))).toEqual([])
  expect(await ai.parked()).toEqual([draft])
  expect(plan.notice).toBe(`Графика перезапустилась после сбоя видеокарты. На доработку: ${l.get(OPENER)!.name}, mine name. Черновик отложен: draft name.`)
})

test('T-C3a a record written during warm() marks at most the stage scenes plus one user scene, never a warmed built-in', async () => {
  const l = lib()
  const [a, b] = BUILTIN
  await l.put(scene('mine'))
  const stage = [a.id]
  expect(restorePlan({ stage, flight: 'mine' }, l).marks).toEqual([a.id, 'mine'])
  expect(restorePlan({ stage, flight: b.id }, l).marks).toEqual([a.id])
  expect(restorePlan({ stage, flight: a.id }, l).marks).toEqual([a.id])
  expect(restorePlan({ stage: [] }, l)).toEqual({ marks: [], park: undefined, view: 'all', notice: 'Графика перезапустилась после сбоя видеокарты.' })
})

test('T-PARK1 a 6th parked draft drops the oldest', async () => {
  const ai = createAiDb(parkedStore())
  for (const i of [1, 2, 3, 4, 5, 6]) await ai.park(scene(`d${i}`))
  expect((await ai.parked()).map((d) => d.id)).toEqual(['d6', 'd5', 'd4', 'd3', 'd2'])
})

test('T6 stage and flight stay quarantined in Rework, after clearing marks and when the pool is empty', async () => {
  const l = lib()
  await l.load()
  const suspects = [OPENER, 'mine', BUILTIN.find(d => d.star && d.id !== OPENER)!.id]
  await l.put(scene('mine', true))
  for (const id of suspects) {
    l.quarantine.add(id)
    l.mark('rework', id, true)
  }
  l.setView('rework')
  const checked = () => {
    expect(l.playlist().length).toBeGreaterThan(0)
    expect(l.playlist().filter(id => suspects.includes(id))).toEqual([])
  }
  checked()
  for (const id of suspects) l.mark('rework', id, false)
  checked()
  for (const d of l.listed('all', 'all')) l.mark('trash', d.id, true)
  expect(l.playlist()).toEqual([])
})
