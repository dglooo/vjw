import { afterEach, expect, test, vi } from 'vitest'
import { createAdtof } from './adtof'
import type { AdtofRequest } from './adtofEvents'

const maxBytes = 128 * 1024 * 1024
const tick = () => vi.advanceTimersByTimeAsync(50)
const file = (size = 100) => ({ name: 'same.flac', size, arrayBuffer: vi.fn(async () => new ArrayBuffer(1)) })
const events = [{ frame: 0, drum: 'kick' }]

function setup(seconds = 1) {
  vi.useFakeTimers()
  const player = Object.assign(new EventTarget(), {
    src: 'blob:one', currentSrc: 'blob:one', readyState: 1, duration: seconds, error: false,
  })
  const audio = {
    duration: seconds, length: seconds * 44100, numberOfChannels: 1, sampleRate: 44100,
    getChannelData: (i: number) => new Float32Array(audio.length).fill(i === 0 ? 1 : -0.5),
  }
  const decode = vi.fn(async () => audio)
  vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = decode })
  const workers: FakeWorker[] = []
  class FakeWorker {
    constructor() { workers.push(this) }
    onmessage!: (e: { data: unknown }) => void
    onerror!: () => void
    terminate = vi.fn()
    postMessage = vi.fn<(request: AdtofRequest, transfer: Transferable[]) => void>()
    reply(data: object) { this.onmessage({ data: { job: jobs.get().job, ...data } }) }
  }
  vi.stubGlobal('Worker', FakeWorker)
  const jobs = createAdtof(player as unknown as HTMLAudioElement)
  jobs.configure(true, 'ours')
  const select = (f = file()) => jobs.select(f as unknown as File)
  return { player, audio, jobs, select, workers, decode }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('preparation is opt-in, Ours only, and ready persists across unrelated updates', async () => {
  const { jobs, select, workers, decode } = setup()
  expect(jobs.get().status).toBe('needs-file')
  jobs.configure(false, 'ours')
  select()
  expect(jobs.get().status).toBe('off')
  jobs.configure(true, 'donor')
  expect(jobs.get().status).toBe('needs-ours')
  expect(decode).not.toHaveBeenCalled()
  jobs.configure(true, 'ours')
  const preparing = jobs.get()
  jobs.configure(true, 'ours')
  expect(jobs.get()).toBe(preparing)
  await tick()
  const sub = vi.fn()
  const off = jobs.onChange(sub)
  workers[0].reply({ events })
  jobs.configure(true, 'ours')
  expect(jobs.get()).toEqual({ job: preparing.job, status: 'ready', table: events })
  expect(workers[0].terminate).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
  off()
  jobs.configure(true, 'vs3')
  expect(jobs.get().table).toBeNull()
  jobs.select(null)
  jobs.configure(true, 'ours')
  expect(jobs.get().status).toBe('needs-file')
  expect(sub).toHaveBeenCalledOnce()
})

test.each([0, -1, NaN, Infinity, 600.01])('rejects %s s metadata before reading bytes', duration => {
  const { jobs, select } = setup(duration)
  const f = file()
  select(f)
  expect(jobs.get().status).toBe('fallback')
  expect(f.arrayBuffer).not.toHaveBeenCalled()
})

test('checks size first and requires the selected blob URL even for the same name', async () => {
  const { jobs, player, select, workers } = setup(600)
  const huge = file(maxBytes + 1)
  select(huge)
  expect(huge.arrayBuffer).not.toHaveBeenCalled()
  expect(jobs.get().status).toBe('fallback')
  player.src = 'blob:two'
  const f = file(maxBytes)
  select(f)
  player.dispatchEvent(new Event('loadedmetadata'))
  expect(f.arrayBuffer).not.toHaveBeenCalled()
  player.currentSrc = player.src
  player.dispatchEvent(new Event('loadedmetadata'))
  await tick()
  expect(workers[0].postMessage).toHaveBeenCalledOnce()
  jobs.dispose()
})

test('serializes stale decodes even through timeout and only reads the latest selection', async () => {
  const { jobs, select, decode, player, workers } = setup()
  let reject!: () => void
  decode.mockImplementationOnce(() => new Promise((_, no) => { reject = no }))
  select()
  await vi.advanceTimersByTimeAsync(30_000)
  expect(jobs.get().reason).toMatch(/30 s/)
  const middle = file(), latest = file()
  player.src = player.currentSrc = 'blob:two'
  select(middle)
  player.src = player.currentSrc = 'blob:three'
  select(latest)
  await tick()
  expect(latest.arrayBuffer).not.toHaveBeenCalled()
  reject()
  await tick()
  expect(middle.arrayBuffer).not.toHaveBeenCalled()
  expect(latest.arrayBuffer).toHaveBeenCalledOnce()
  expect(workers).toHaveLength(1)
  expect(jobs.get().status).toBe('preparing')
})

test('one transferred downmix per acknowledgement, exact tail and absolute timeout', async () => {
  const { jobs, select, audio, workers } = setup(101)
  audio.numberOfChannels = 2
  select()
  for (let i = 0; i < 6; i++) {
    await tick()
    const w = workers[0]
    expect(w.postMessage).toHaveBeenCalledTimes(i + 1)
    const [{ pcm, startFrame, final }, transfer] = w.postMessage.mock.calls[i]
    expect(transfer[0]).toBe(pcm.buffer)
    expect(pcm[pcm.length - 1]).toBe(0.25)
    expect(pcm.length).toBe([24, 28, 28, 28, 25, 5][i] * 44100)
    expect(startFrame).toBe(2000 * i)
    expect(final).toBe(i === 5)
    await vi.advanceTimersByTimeAsync(20_000)
    if (!final) w.reply({ nextFrame: startFrame + 2000 })
  }
  expect(jobs.get().reason).toMatch(/120 s/)
  expect(workers[0].terminate).toHaveBeenCalledOnce()
})

test.each([{ sampleRate: 48000 }, { numberOfChannels: 3 }, { numberOfChannels: 0 },
  { duration: NaN }, { duration: 601 }])('rejects unsupported decode %j', async bad => {
  const { select, audio, workers, jobs } = setup()
  Object.assign(audio, bad)
  select()
  await tick()
  expect(jobs.get().status).toBe('fallback')
  expect(workers).toHaveLength(0)
})

test('corrupt file, failed decode, blocked worker, worker error and malformed result fall back', async () => {
  const { player, jobs, select, decode, workers } = setup()
  player.error = true
  select()
  expect(jobs.get().status).toBe('fallback')
  player.error = false
  decode.mockRejectedValueOnce(new Error())
  select()
  await tick()
  expect(jobs.get().status).toBe('fallback')
  for (const reply of [{ error: 'model' }, { events: [{ frame: -1, drum: 'kick' }] }, { nextFrame: 2000 }]) {
    select()
    await tick()
    workers.at(-1)!.reply(reply)
    expect(jobs.get().status).toBe('fallback')
  }
  vi.stubGlobal('Worker', undefined)
  select()
  await tick()
  expect(jobs.get().status).toBe('fallback')
})

test('old results and errors cannot publish across replacement or disposal', async () => {
  const { jobs, select, workers } = setup()
  select()
  await tick()
  const { onmessage, onerror } = workers[0]
  const job = jobs.get().job
  select()
  await tick()
  const active = jobs.get()
  onmessage({ data: { job, events } })
  onerror()
  expect(jobs.get()).toBe(active)
  const fail = workers[1].onerror
  jobs.dispose()
  fail()
  expect(jobs.get().status).toBe('off')
  expect(vi.getTimerCount()).toBe(0)
  for (const w of workers) expect(w.terminate).toHaveBeenCalledOnce()
})
