// GPU loss ends this runtime. Save quarantine before attempting any unsaved edits (World3D C1).
import { parseScene, type SceneDoc, type SceneId } from './doc'
import { isBuiltin } from './library'
import { countLoss } from './shaderfile'

const LOST = 'vjw.lost'
const SNAPSHOT = 'vjw.lost.draft'
const SAFE = 'vjw-safe'
export interface Lost { stage: SceneId[]; flight?: SceneId; safe?: boolean; draft?: SceneDoc; missingDraft?: boolean }

export function recordLoss(stage: SceneId[], flight?: SceneId, draft?: SceneDoc) {
  try {
    const token = draft && crypto.randomUUID()
    let marker = JSON.stringify({ stage: stage.slice(0, 2), flight, token })
    if (new TextEncoder().encode(marker).length > 4096) marker = JSON.stringify({ stage: [], safe: true, token })
    try {
      localStorage.setItem(LOST, marker)
    } catch {
      try {
        sessionStorage.setItem(LOST, marker)
      } catch {
        const url = new URL(location.href)
        url.searchParams.set(SAFE, draft ? 'draft' : '1')
        history.replaceState(history.state, '', url)
        return
      }
    }
    if (draft) {
      try {
        // parseScene projects known fields, including World digests, before JSON touches the document.
        sessionStorage.setItem(SNAPSHOT, JSON.stringify({ token, draft: parseScene(draft) }))
      } catch { /* the token tells the next boot to report the missing draft */ }
    }
  } finally {
    try { countLoss(localStorage) } catch { /* best effort, independent of the marker */ }
    location.reload()
  }
}

function remove(storage: Storage, key: string) {
  try { storage.removeItem(key) } catch { /* read-only storage */ }
}

export function readLoss(): Lost | null {
  const url = new URL(location.href)
  const flag = url.searchParams.get(SAFE)
  if (flag !== null) {
    url.searchParams.delete(SAFE)
    try { history.replaceState(history.state, '', url) } catch { /* stay in safe mode */ }
    return { stage: [], safe: true, missingDraft: flag === 'draft' }
  }
  let blocked = false
  for (const key of ['sessionStorage', 'localStorage'] as const) {
    try {
      const storage = globalThis[key]
      const raw = storage.getItem(LOST)
      if (raw === null) continue
      remove(storage, LOST)
      const m = JSON.parse(raw)
      if (!Array.isArray(m?.stage) || !m.stage.every((id: unknown) => typeof id === 'string')) continue
      const loss: Lost = { stage: m.stage }
      if (typeof m.flight === 'string') loss.flight = m.flight
      if (m.safe === true) loss.safe = true
      try {
        if (typeof m.token === 'string') {
          const snapshot = JSON.parse(sessionStorage.getItem(SNAPSHOT) ?? 'null')
          if (snapshot?.token !== m.token) return { ...loss, missingDraft: true }
          loss.draft = parseScene(snapshot.draft)
          remove(sessionStorage, SNAPSHOT)
        } else if (m.draft) loss.draft = parseScene(m.draft) // legacy inline draft
      } catch { loss.missingDraft = true }
      return loss
    } catch { blocked = true }
  }
  return blocked ? { stage: [], safe: true } : null
}

/** The `rework` marks to set, the draft for `parked` (aidb.ts), the list's view (Rework would rotate the marked
 *  scenes), and the notice that names them. */
export interface Plan { marks: SceneId[]; park?: SceneDoc; view: 'all'; notice: string }

/** The suspects are the scenes on stage plus at most one user scene in flight; a built-in that was only being warmed
 *  never is. Only a stored scene takes a mark (`lib`: the loaded library); an unsaved draft is parked instead. */
export function restorePlan(lost: Lost, lib: { get(id: SceneId): SceneDoc | undefined }): Plan {
  const flight = lost.flight !== undefined && !isBuiltin(lost.flight) ? [lost.flight] : []
  const marks = [...new Set([...lost.stage, ...flight])].filter((id) => lib.get(id))
  const notice = [
    'Графика перезапустилась после сбоя видеокарты.',
    lost.safe ? 'Безопасный запуск. Выберите сцену вручную.' : '',
    lost.missingDraft ? 'Не удалось восстановить черновик.' : '',
    marks.length ? `На доработку: ${marks.map((id) => lib.get(id)!.name).join(', ')}.` : '',
    lost.draft ? `Черновик отложен: ${lost.draft.name}.` : '',
  ]
  return { marks, park: lost.draft, view: 'all', notice: notice.filter(Boolean).join(' ') }
}

/** One context, one synchronous owner. Async work re-enters after each await.
 *  Loss can precede the DOM event, so freeze the owner before another scene gets a turn. */
export function gpuOwner(contextLost: () => boolean) {
  const controller = new AbortController()
  let flight: SceneId | undefined
  function end() {
    controller.abort()
  }
  function ended() {
    if (!controller.signal.aborted && contextLost()) end()
    return controller.signal.aborted
  }
  return {
    signal: controller.signal,
    end,
    ended,
    get flight() { return flight },
    run<T>(id: SceneId, work: () => T): T {
      if (ended()) throw controller.signal.reason
      const prior = flight
      if (prior !== undefined && prior !== id) throw Error('Another scene owns the GPU')
      flight = id
      try { return work() }
      finally { if (!ended()) flight = prior }
    },
  }
}
