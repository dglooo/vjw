import type { createProgram } from './program'
import type { UiSnapshot } from './store'
import { clampSeek } from './studioTrack'

type LiveStore = {
  getSnapshot(): Pick<UiSnapshot, 'armedSet' | 'recording' | 'rehearsal'> & { source?: unknown }
  subscribe(cb: () => void): () => void
}
export interface TrackStatus {
  phase: 'loading' | 'paused' | 'pending' | 'playing' | 'ended' | 'error'
  linked: boolean
  duration: number
  time: number // last settled position, use currentTime() for the moving playhead
  seeking: boolean
  reason: string
}

export interface TrackLink {
  ctx: AudioContext
  program: Pick<ReturnType<typeof createProgram>, 'reserveTrack' | 'releaseTrack' | 'ownsTrack' | 'trackConflict' | 'trackReserved'>
  route(node?: AudioNode | null): void // Studio, silence (null), regular input (omitted)
}

export interface TrackFollow {
  check(): string // current draft and grid, empty when valid
  frame(owner: symbol, seconds: number, origin: number | null): void
  after?(owner: symbol): void
  select?(key: number): void
}

const silent = 'Включите звук трека и увеличьте громкость.'
const unavailable = 'Звук недоступен. Запустите звук и повторите.'
const moved = 'Трек или вход изменился. Запустите репетицию заново.'

/** One selection. Its signal also invalidates work owned by the Studio lane. */
export function openTrack(file: File, store: LiveStore, player: EventTarget & { paused: boolean; ended: boolean },
  changed: (state: TrackStatus) => void, host?: TrackLink) {
  const audio = new Audio()
  const url = URL.createObjectURL(file)
  const lifetime = new AbortController()
  const { signal } = lifetime
  let visible = true
  let intent: symbol | null = null
  let node: MediaElementAudioSourceNode | undefined
  let link: { owner: symbol; follow: TrackFollow; source: unknown; confirmed: boolean; origin: number | null } | null = null
  let state: TrackStatus = { phase: 'loading', linked: false, duration: 0, time: 0, seeking: false, reason: '' }

  function update(patch: Partial<TrackStatus>) {
    state = { ...state, ...patch, linked: !!link }
    changed(state)
  }

  function conflict() {
    const live = store.getSnapshot()
    if (!visible || document.hidden) return 'Прослушивание скрыто'
    if (live.recording) return 'Идёт запись'
    if (live.rehearsal && !link) return 'Идёт репетиция'
    if (live.armedSet !== null) return 'Сет запущен'
    if (!player.paused && !player.ended) return 'Играет файл в эфире'
    if (host && link) {
      if (live.source !== link.source || audio.duration !== state.duration) return moved
      if (host.ctx.state === 'closed' || (link.confirmed && node && host.ctx.state !== 'running')) return unavailable
      return host.program.trackConflict(link.owner, live.rehearsal) || link.follow.check()
    }
    return ''
  }

  function release() {
    const old = link
    link = null
    intent = null
    audio.pause()
    if (!old || !host) return
    if (host.program.ownsTrack(old.owner) || !host.program.trackReserved()) host.route()
    host.program.releaseTrack(old.owner)
  }

  function stop(reason = '') {
    if (!link) return
    release()
    if (!link && !intent) update({ phase: 'paused', time: state.seeking ? state.time : audio.currentTime, reason })
  }

  function pause(reason = '') {
    if (signal.aborted) return
    if (link && !link.confirmed) return stop(reason)
    intent = null
    audio.pause()
    if (link) host!.route(null)
    update({ phase: state.duration ? 'paused' : 'loading', time: state.seeking ? state.time : audio.currentTime, reason })
  }

  // The global store can arm and stop a Set within the same React render, even while paused.
  function guard() {
    if (signal.aborted) return false
    if (link || intent) {
      const reason = conflict()
      if (reason) {
        if (link) stop(reason)
        else pause(reason)
        return false
      }
      if (link && intent && (audio.muted || audio.volume === 0)) {
        pause(silent)
        return false
      }
    }
    if (!intent && !audio.paused) audio.pause()
    return true
  }

  async function start() {
    const request = Symbol()
    intent = request
    update({ phase: 'pending', reason: '' })
    const current = () => intent === request && guard() && intent === request
    if (!current()) return
    try {
      if (host && (link || node)) {
        if (host.ctx.state !== 'running') await host.ctx.resume()
        if (!current()) return
        if (host.ctx.state !== 'running') throw Error(unavailable)
        if (!node) {
          node = host.ctx.createMediaElementSource(audio)
          node.connect(host.ctx.destination)
        }
      }
      await audio.play()
      if (!current()) return
      if (audio.paused || (node && host?.ctx.state !== 'running')) throw Error(unavailable)
      if (link) {
        link.confirmed = true
        if (!state.seeking && !audio.seeking) host!.route(node!)
      }
      if (current()) update({ phase: 'playing' })
    } catch {
      if (intent !== request) return
      if (link) stop(unavailable)
      else pause('Не удалось начать прослушивание')
    }
  }

  async function play() {
    if (signal.aborted || link || intent || !state.duration) return
    const reason = conflict()
    if (reason) return pause(reason)
    await start()
  }

  // Only a confirmed player can take a row. A seek seeds one exact entrance, even on a delayed frame.
  function frame() {
    const active = link
    if (!active || !guard() || !active.confirmed || state.phase === 'pending' || state.seeking || audio.seeking || audio.ended) return
    const time = audio.currentTime
    if (!Number.isFinite(time)) {
      stop(moved)
      return
    }
    const origin = active.origin
    active.origin = null
    active.follow.frame(active.owner, time, origin)
    if (link === active && active.follow.after) return () => {
      if (link === active && !state.seeking && guard()) active.follow.after!(active.owner)
    }
  }

  async function linkTrack(follow: TrackFollow, preview?: number) {
    if (!host || signal.aborted || link || state.phase === 'pending') return
    const owner = Symbol()
    const paused = preview !== undefined && audio.paused
    const unsettled = preview === undefined && (audio.seeking || state.seeking)
    const reason = conflict() || (!state.duration || audio.duration !== state.duration ||
      unsettled || !Number.isFinite(audio.currentTime) ? 'Дождитесь загрузки и конца перемотки.' : '') ||
      (!paused && (audio.muted || audio.volume === 0) ? silent : '') || follow.check() || host.program.reserveTrack(owner, frame)
    if (reason) return update({ reason })
    link = { owner, follow, source: store.getSnapshot().source, confirmed: paused, origin: audio.currentTime }
    // A waveform preview takes the stage without touching play or allocating an audio source.
    if (preview !== undefined) {
      if (!seek(preview)) return stop('Перемотка недоступна')
    } else if (audio.ended) {
      if (!seek(0)) return stop('Перемотка недоступна')
    } else host.route(null)
    if (link?.owner === owner && !paused) await start()
  }

  async function resume() {
    if (!link || intent || !guard()) return
    if (audio.muted || audio.volume === 0) return update({ reason: silent })
    await start()
  }

  function seek(seconds: number) {
    if (signal.aborted || !state.duration || !Number.isFinite(seconds)) return false
    const position = clampSeek(seconds, state.duration)
    try {
      audio.currentTime = position
    } catch {
      update({ reason: 'Перемотка недоступна' })
      return false
    }
    if (link) {
      link.origin = position
      host!.route(null)
    }
    update({ seeking: true, reason: '', phase: state.phase === 'ended' ? 'paused' : state.phase })
    return true
  }

  const unsubscribe = store.subscribe(guard)
  const starts = ['play', 'playing']
  function leaving() {
    const reason = 'Пауза при уходе со страницы'
    if (link) stop(reason)
    else if (intent) pause(reason)
  }
  function dispose() {
    if (signal.aborted) return
    lifetime.abort()
    unsubscribe()
    if (host) {
      document.removeEventListener('freeze', leaving)
      window.removeEventListener('pagehide', leaving)
      host.ctx.removeEventListener('statechange', guard)
    }
    for (const event of starts) player.removeEventListener(event, guard)
    release()
    if (node) node.disconnect(host!.ctx.destination)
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
    if (duration === state.duration) return
    stop(moved)
    update({ duration, phase: state.phase === 'loading' ? 'paused' : state.phase })
  }

  for (const event of starts) {
    player.addEventListener(event, guard)
    audio.addEventListener(event, guard, { signal })
  }
  document.addEventListener('visibilitychange', guard, { signal })
  if (host) {
    document.addEventListener('freeze', leaving)
    window.addEventListener('pagehide', leaving)
    host.ctx.addEventListener('statechange', guard)
    audio.addEventListener('volumechange', guard, { signal })
  }
  audio.addEventListener('error', fail, { signal })
  audio.addEventListener('loadedmetadata', metadata, { signal })
  audio.addEventListener('durationchange', () => {
    if (state.duration) metadata()
  }, { signal })
  audio.addEventListener('seeked', () => {
    if (audio.seeking || !state.seeking || !guard()) return
    if (link && state.phase === 'playing' && !audio.paused) host!.route(node!)
    update({ time: audio.currentTime, seeking: false })
  }, { signal })
  audio.addEventListener('pause', () => {
    if (intent && audio.paused && !audio.ended) pause()
  }, { signal })
  audio.addEventListener('ended', () => {
    if (!audio.ended) return
    release()
    update({ phase: 'ended', time: audio.currentTime })
  }, { signal })
  audio.preload = 'metadata'
  audio.src = url

  return {
    signal, play, link: linkTrack, pause, resume, stop, seek, dispose,
    status: () => state,
    select: (key: number) => link?.follow.select?.(key),
    explain(reason: string) {
      if (!signal.aborted && state.reason !== reason) update({ reason })
    },
    currentTime: () => audio.currentTime,
    setVisible(show: boolean) {
      visible = show
      if (!show) guard()
    },
  }
}
