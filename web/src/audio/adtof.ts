import { adtofWindow, SAMPLES_PER_FRAME, type AdtofEvent, type AdtofReply, type AdtofRequest } from './adtofEvents'
import { DRUMS } from './features'
import type { AudioSettings } from './settings'

type Status = 'off' | 'needs-file' | 'needs-ours' | 'preparing' | 'ready' | 'fallback'
type Snapshot = { job: number; status: Status; reason?: string; table: readonly AdtofEvent[] | null }
const fits = (duration: number) => duration > 0 && duration <= 600

/** One player, one unabortable decode slot. Source changes never wait on this analysis. */
export function createAdtof(player: HTMLAudioElement) {
  const subs = new Set<() => void>()
  let state: Snapshot = { job: 0, status: 'off', table: null }
  let enabled = false
  let mode: AudioSettings['analyser'] = 'ours'
  let source: { file: File; url: string } | null = null
  let disposed = false
  let decoding = false
  let pending = false
  let worker: Worker | undefined
  let idle: ReturnType<typeof setTimeout>
  let total: ReturnType<typeof setTimeout>

  function publish(next: Snapshot) {
    state = next
    subs.forEach(cb => cb())
  }

  function stop() {
    clearTimeout(idle)
    clearTimeout(total)
    pending = false
    player.removeEventListener('loadedmetadata', metadata)
    if (worker) {
      worker.onmessage = worker.onerror = worker.onmessageerror = null
      worker.terminate()
      worker = undefined
    }
  }

  function fail(job: number, reason: string) {
    if (job !== state.job || state.status !== 'preparing') return
    stop()
    publish({ job: job + 1, status: 'fallback', reason, table: null })
  }

  function progress(job: number) {
    clearTimeout(idle)
    idle = setTimeout(() => fail(job, 'No progress for 30 s'), 30_000)
  }

  function analyse(job: number, audio: AudioBuffer) {
    const totalFrames = Math.ceil(audio.length / SAMPLES_PER_FRAME)
    const a = audio.getChannelData(0)
    const b = audio.numberOfChannels === 2 ? audio.getChannelData(1) : null
    const w = new Worker(new URL('./adtof.worker.ts', import.meta.url), { type: 'module' })
    worker = w
    const broken = () => fail(job, 'Model or worker unavailable')
    w.onerror = w.onmessageerror = broken

    async function send(startFrame: number) {
      try {
        const { left, end, right } = adtofWindow(startFrame, totalFrames)
        const start = left * SAMPLES_PER_FRAME
        const pcm = new Float32Array(Math.min(audio.length, right * SAMPLES_PER_FRAME) - start)
        const slice = 131072
        for (let i = 0; i < pcm.length; i += slice) {
          if (i) await new Promise(resolve => setTimeout(resolve, 0))
          if (worker !== w) return
          const to = Math.min(i + slice, pcm.length)
          if (b) {
            for (let j = i; j < to; j++) pcm[j] = (a[start + j] + b[start + j]) * 0.5
          } else pcm.set(a.subarray(start + i, start + to), i)
        }
        const final = end === totalFrames
        w.onmessage = ({ data }: MessageEvent<AdtofReply>) => {
          if (worker !== w || data?.job !== job) return
          if (!final && 'nextFrame' in data && data.nextFrame === end) {
            w.onmessage = null
            progress(job)
            void send(end)
          } else if (final && 'events' in data && Array.isArray(data.events)
            && data.events.every((e, i, list) => Number.isInteger(e?.frame) && e.frame >= 0 && e.frame < totalFrames
              && DRUMS.includes(e.drum) && (!i || list[i - 1].frame <= e.frame))) {
            stop()
            publish({ job, status: 'ready', table: data.events })
          } else broken()
        }
        w.postMessage({ job, startFrame, totalFrames, pcm, final } satisfies AdtofRequest, [pcm.buffer])
      } catch {
        broken()
      }
    }
    void send(0)
  }

  async function decode(job: number) {
    if (!source) return
    if (decoding) {
      pending = true
      return
    }
    decoding = true
    try {
      const bytes = await source.file.arrayBuffer()
      if (job !== state.job) return
      progress(job)
      const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes)
      if (job !== state.job) return
      if (!fits(audio.duration) || audio.sampleRate !== 44100 || audio.length < 1 || audio.length > 600 * 44100
        || (audio.numberOfChannels !== 1 && audio.numberOfChannels !== 2)) {
        fail(job, 'Unsupported decoded audio')
        return
      }
      progress(job)
      try {
        analyse(job, audio)
      } catch {
        fail(job, 'Worker unavailable')
      }
    } catch {
      fail(job, 'Could not read or decode audio')
    } finally {
      decoding = false
      if (pending) {
        pending = false
        void decode(state.job)
      }
    }
  }

  function metadata() {
    if (!source || player.currentSrc !== source.url || player.src !== source.url || player.readyState < 1) return
    player.removeEventListener('loadedmetadata', metadata)
    const { job } = state
    if (!fits(player.duration)) return fail(job, 'Invalid duration or over 10 min')
    progress(job)
    void decode(job)
  }

  function mediaError() {
    if (source && player.error && player.src === source.url && player.currentSrc === source.url
      && (state.status === 'preparing' || state.status === 'ready')) {
      stop()
      publish({ job: state.job + 1, status: 'fallback', reason: 'Unsupported or damaged file', table: null })
    }
  }
  player.addEventListener('error', mediaError)

  function restart() {
    stop()
    const job = state.job + 1
    const status = !enabled ? 'off' : mode !== 'ours' ? 'needs-ours' : !source ? 'needs-file' : 'preparing'
    publish({ job, status, table: null })
    if (!source || status !== 'preparing' || job !== state.job) return
    if (source.file.size > 128 * 1024 * 1024) return fail(job, 'File exceeds 128 MiB')
    total = setTimeout(() => fail(job, 'Preparation exceeded 120 s'), 120_000)
    progress(job)
    player.addEventListener('loadedmetadata', metadata)
    mediaError()
    if (job === state.job) metadata() // enabling on an already loaded file
  }

  return {
    get: () => state,
    onChange(cb: () => void) {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    configure(on: boolean, analyser: AudioSettings['analyser']) {
      if (disposed || (enabled === on && mode === analyser)) return
      enabled = on
      mode = analyser
      restart()
    },
    select(file: File | null) {
      if (disposed) return
      source = file ? { file, url: player.src } : null
      restart()
    },
    dispose() {
      if (disposed) return
      disposed = true
      player.removeEventListener('error', mediaError)
      enabled = false
      source = null
      restart()
      subs.clear()
    },
  }
}
