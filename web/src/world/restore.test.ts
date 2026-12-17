import { afterEach, expect, test, vi } from 'vitest'
import type { SceneDoc } from '../doc'
import { gpuOwner, readLoss, recordLoss, restorePlan } from '../restore'

const digest = 'a'.repeat(64)
const shot = { target: [0, 1, 0] as [number, number, number], yaw: 20, pitch: 10, radius: 7, fov: 48 }
const base = { fx: [], blend: 'normal' as const, opacity: .7, speed: 1, res: 1 }
const draft: SceneDoc = {
  v: 1, id: 'off', name: 'Studio', star: false, layers: [
    { ...base, gen: { ref: 'native/world' }, world: {
      v: 1, assets: [digest], trigger: 'phrase', shots: [shot, { ...shot, yaw: 90 }],
      instances: [{ id: 'cat', digest, translation: [1, 2, 3], rotation: [-5, 6, 7], scale: .5, visible: false, clip: 2 }],
      lights: { fill: { color: '#687688', intensity: .9 }, key: { color: '#ffb56d', intensity: 8, direction: [-4, 3, 1] } },
    } },
    { ...base, gen: { ref: 'toy/image', code: 'edited' } },
  ],
}
const blocked = (): never => { throw Error('blocked') }
function browser() {
  const writes: string[] = []
  function storage(name: string) {
    const entries = new Map<string, string>()
    const store = {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes.push(name + ':' + key)
        entries.set(key, value)
      },
      removeItem: (key: string) => { entries.delete(key) },
    }
    vi.stubGlobal(name + 'Storage', store)
    return store
  }
  const page = { href: 'http://localhost/?debug=1#test', reload: vi.fn() }
  vi.stubGlobal('location', page)
  vi.stubGlobal('history', { replaceState: (_: unknown, __: string, url: URL) => { page.href = url.href } })
  return { local: storage('local'), session: storage('session'), writes, page }
}
afterEach(() => { vi.unstubAllGlobals() })

test('T6 bounded marker first, projected dirty World in the tab only, then counter and reload', () => {
  const { local, session, writes, page } = browser()
  const asset = vi.fn(() => 'sentinel'.repeat(1024 * 1024))
  const doc = { ...structuredClone(draft), get worldAssets() { return asset() } }
  Object.defineProperty(doc.layers[0].world!, 'bytes', { get: asset, enumerable: true, configurable: true })
  recordLoss(['a', 'b', 'c'], 'off', doc)
  expect(asset).not.toHaveBeenCalled()
  expect(writes).toEqual(['local:vjw.lost', 'session:vjw.lost.draft', 'local:vjw.losses'])
  expect(JSON.parse(local.getItem('vjw.lost')!)).toEqual({ stage: ['a', 'b'], flight: 'off', token: expect.any(String) })
  expect(session.getItem('vjw.lost.draft')).not.toContain('sentinel')
  expect(page.reload).toHaveBeenCalledOnce()
  expect(readLoss()).toEqual({ stage: ['a', 'b'], flight: 'off', draft })
  expect(readLoss()).toBeNull()
  expect(session.getItem('vjw.lost.draft')).toBeNull()
})

test('T6 UTF-8 marker cap selects safe mode and retains the matching draft', () => {
  const { local } = browser()
  recordLoss(['я'.repeat(2048)], 'off', draft)
  expect(new TextEncoder().encode(local.getItem('vjw.lost')!).length).toBeLessThanOrEqual(4096)
  expect(readLoss()).toEqual({ stage: [], safe: true, draft })
})

test('T6 session fallback survives local read/write failures, failed counter and failed cleanup', () => {
  const { local, session, page } = browser()
  local.setItem = local.getItem = session.removeItem = blocked
  recordLoss(['a'], 'off', draft)
  expect(page.reload).toHaveBeenCalledOnce()
  expect(readLoss()).toEqual({ stage: ['a'], flight: 'off', draft })
})

test.each(['write', 'read', 'token'])('T6 draft %s failure leaves quarantine intact with an explicit notice', failure => {
  const { session, page, local } = browser()
  if (failure === 'write') session.setItem = blocked
  recordLoss(['a'], 'off', draft)
  if (failure === 'read') session.getItem = blocked
  if (failure === 'token') session.setItem('vjw.lost.draft', JSON.stringify({ token: 'old', draft }))
  expect(page.reload).toHaveBeenCalledOnce()
  expect(local.getItem('vjw.losses')).toBe('1')
  const loss = readLoss()!
  expect(loss).toEqual({ stage: ['a'], flight: 'off', missingDraft: true })
  expect(restorePlan(loss, { get: () => undefined }).notice).toContain('Не удалось восстановить черновик')
  if (failure === 'token') expect(session.getItem('vjw.lost.draft')).toContain('old')
})

test('T6 both stores blocked, only a one-use safe flag crosses the reload', () => {
  const { local, session, page } = browser()
  local.setItem = session.setItem = blocked
  recordLoss(['a'], 'off', draft)
  expect(page.href).toBe('http://localhost/?debug=1&vjw-safe=draft#test')
  expect(page.reload).toHaveBeenCalledOnce()
  expect(readLoss()).toEqual({ stage: [], safe: true, missingDraft: true })
  expect(page.href).toBe('http://localhost/?debug=1#test')
  expect(readLoss()).toBeNull()
})

test('T6 legacy inline shader draft survives cleanup failure', () => {
  const { local } = browser()
  const legacy = { stage: ['off'], draft: { ...draft, layers: draft.layers.slice(1) } }
  local.setItem('vjw.lost', JSON.stringify(legacy))
  local.removeItem = blocked
  expect(readLoss()).toEqual(legacy)
})

test('T6 inaccessible markers select safe boot even if there was no URL flag', () => {
  const { local, session } = browser()
  local.getItem = session.getItem = blocked
  expect(readLoss()).toEqual({ stage: [], safe: true })
})

test('T6 no dirty draft needs no token or snapshot', () => {
  const { writes } = browser()
  recordLoss(['a'])
  expect(writes).toEqual(['local:vjw.lost', 'local:vjw.losses'])
  expect(readLoss()).toEqual({ stage: ['a'] })
})

test('T6 nested GPU calls cannot change the owner and a failed entry releases it', () => {
  const gpu = gpuOwner(() => false)
  expect(() => gpu.run('preview', () => {
    expect(gpu.run('preview', () => gpu.flight)).toBe('preview')
    expect(() => gpu.run('live', () => {})).toThrow('Another scene')
    expect(gpu.flight).toBe('preview')
    throw Error('draw failed')
  })).toThrow('draw failed')
  expect(gpu.flight).toBeUndefined()
  expect(gpu.run('next', () => gpu.flight)).toBe('next')
})

test.each(['event', 'before-event'])('T6 loss %s freezes the delayed owner and aborts late GPU work', async mode => {
  let lost = false
  const gpu = gpuOwner(() => lost)
  const cancelled = vi.fn(), upload = vi.fn()
  gpu.signal.addEventListener('abort', cancelled)
  const pending = Promise.resolve().then(() => gpu.run('late', upload))
  gpu.run('offstage', () => {
    if (mode === 'event') gpu.end()
    else lost = true
  })
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  gpu.end()
  expect(gpu.flight).toBe('offstage')
  expect(upload).not.toHaveBeenCalled()
  expect(cancelled).toHaveBeenCalledOnce()
})
