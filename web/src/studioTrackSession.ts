import type { UiSnapshot } from './store'
import { clampSeek } from './studioTrack'

type LiveStore = {
  getSnapshot(): Pick<UiSnapshot, 'armedSet' | 'recording' | 'rehearsal'>
  subscribe(cb: () => void): () => void
}
export interface TrackStatus {
  phase: 'loading' | 'paused' | 'pending' | 'playing' | 'ended' | 'error'
  duration: number
  time: number // last settled position, use currentTime() for the moving playhead
  seeking: boolean
  reason: string
}

/** One selection. Its signal also invalidates work owned by the Studio lane. */
export function openTrack(file: File, store: LiveStore, player: EventTarget & { paused: boolean; ended: boolean },
  changed: (state: TrackStatus) => void) {
  const audio = new Audio()
  const url = URL.createObjectURL(file)
  const lifetime = new AbortController()
  const { signal } = lifetime
  let visible = true
  let intent: symbol | null = null
  let state: TrackStatus = { phase: 'loading', duration: 0, time: 0, seeking: false, reason: '' }

  function update(patch: Partial<TrackStatus>) {
    state = { ...state, ...patch }
    changed(state)
  }

  function conflict() {
    const live = store.getSnapshot()
    if (!visible || document.hidden) return 'Прослушивание скрыто'
    if (live.recording) return 'Идёт запись'
    if (live.rehearsal) return 'Идёт репетиция'
    if (live.armedSet !== null) return 'Сет запущен'
    if (!player.paused && !player.ended) return 'Играет файл в эфире'
    return ''
  }

  function pause(reason = '') {
    if (signal.aborted) return
    intent = null
    audio.pause()
    update({ phase: state.duration ? 'paused' : 'loading', time: state.seeking ? state.time : audio.currentTime, reason })
  }

  // The global store can arm and stop a Set within the same React render.
  function guard() {
    if (!intent || signal.aborted) {
      if (!audio.paused) audio.pause()
      return false
    }
    const reason = conflict()
    if (reason) pause(reason)
    return !reason
  }

  async function play() {
    if (signal.aborted || intent || !state.duration) return
    const reason = conflict()
    if (reason) return pause(reason)
    const request = Symbol()
    intent = request
    update({ phase: 'pending', reason: '' })
    if (!guard()) return
    try {
      await audio.play()
    } catch {
      if (intent === request) pause('Не удалось начать прослушивание')
      return
    }
    if (guard() && intent === request) {
      if (audio.paused) pause()
      else update({ phase: 'playing' })
    }
  }

  function seek(seconds: number) {
    if (signal.aborted || !state.duration || !Number.isFinite(seconds)) return false
    try {
      audio.currentTime = clampSeek(seconds, state.duration)
    } catch {
      update({ reason: 'Перемотка недоступна' })
      return false
    }
    update({ seeking: true, reason: '', phase: state.phase === 'ended' ? 'paused' : state.phase })
    return true
  }

  const unsubscribe = store.subscribe(guard)
  const starts = ['play', 'playing']
  function dispose() {
    if (signal.aborted) return
    intent = null
    lifetime.abort()
    unsubscribe()
    for (const event of starts) player.removeEventListener(event, guard)
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    URL.revokeObjectURL(url)
  }

  function fail() {
    dispose()
    update({ phase: 'error', duration: 0, time: 0, seeking: false, reason: 'Не удалось прочитать аудиофайл' })
  }

  function metadata() {
    const duration = audio.duration
    if (!Number.isFinite(duration) || duration <= 0) return fail()
    if (duration !== state.duration) update({ duration, phase: state.phase === 'loading' ? 'paused' : state.phase })
  }

  for (const event of starts) {
    player.addEventListener(event, guard)
    audio.addEventListener(event, guard, { signal })
  }
  document.addEventListener('visibilitychange', guard, { signal })
  audio.addEventListener('error', fail, { signal })
  audio.addEventListener('loadedmetadata', metadata, { signal })
  audio.addEventListener('durationchange', () => {
    if (state.duration) metadata()
  }, { signal })
  audio.addEventListener('seeked', () => {
    if (!audio.seeking && state.seeking) update({ time: audio.currentTime, seeking: false })
  }, { signal })
  audio.addEventListener('pause', () => {
    if (intent && audio.paused && !audio.ended) pause()
  }, { signal })
  audio.addEventListener('ended', () => {
    if (!audio.ended) return
    intent = null
    update({ phase: 'ended', time: audio.currentTime })
  }, { signal })
  audio.preload = 'metadata'
  audio.src = url

  return {
    signal, play, pause, seek, dispose,
    status: () => state,
    currentTime: () => audio.currentTime,
    setVisible(show: boolean) {
      visible = show
      if (!show) guard()
    },
  }
}
