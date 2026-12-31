import { afterEach, expect, test, vi } from 'vitest'
import { matchesDuration, MAX_BINS, peakRate, type PeakPacket } from './studioPeaks'
import { extractPeaks } from './studioPeaks.worker'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function extract(file: Blob, duration: number) {
  const packets: PeakPacket[] = []
  await extractPeaks(file, duration, async packet => { packets.push(packet) })
  return packets
}

const text = (s: string) => new TextEncoder().encode(s)

function wav(bits = 16, channels = 2, float = false, frames = 960) {
  const stride = channels * bits / 8
  const data = frames * stride
  const bytes = new Uint8Array(54 + data + data % 2)
  const view = new DataView(bytes.buffer)
  bytes.set(text('RIFF'))
  view.setUint32(4, bytes.length - 8, true)
  bytes.set(text('WAVEJUNK'), 8)
  view.setUint32(16, 1, true)
  bytes.set(text('fmt '), 22)
  view.setUint32(26, 16, true)
  view.setUint16(30, float ? 3 : 1, true)
  view.setUint16(32, channels, true)
  view.setUint32(34, 48000, true)
  view.setUint32(38, 48000 * stride, true)
  view.setUint16(42, stride, true)
  view.setUint16(44, bits, true)
  bytes.set(text('data'), 46)
  view.setUint32(50, data, true)
  for (const [sample, value] of [[0, -0.25], [1, 0.25], [480 * channels, 0.5]]) {
    if (float) view.setFloat32(54 + 4 * sample, value, true)
    else view.setInt16(54 + (sample + 1) * bits / 8 - 2, value * 32768, true)
  }
  return bytes
}

test.each([1, 2])('ST31-04 · padded WAV in each sample format, %i channel(s), signed spikes', async channels => {
  for (const bits of [16, 24, 32, 'float'] as const) {
    const bytes = wav(bits === 'float' ? 32 : bits, channels, bits === 'float')
    expect(await extract(new Blob([bytes]), 0.02)).toEqual([{
      kind: 'wav', rate: 100, duration: 0.02, firstBin: 0, complete: true,
      pairs: new Int16Array([-8192, 8192, 0, 16384]),
    }])
  }
})

test('ST31-04 · reject malformed RIFF, partial frames, invalid floats and unreliable clocks', async () => {
  const bad = wav(32, 2, true)
  new DataView(bad.buffer).setFloat32(54, NaN, true)
  for (const bytes of [bad, wav().slice(0, -1), wav(16, 3), wav(8),
    ...[16, 26, 30, 38, 42, 50].map(i => { const b = wav(); b[i] = 255; return b })])
    expect(await extract(new Blob([bytes]), 0.02)).toEqual([{ reason: expect.any(String) }])
  for (const duration of [0, -1, Infinity, NaN, Number.MAX_VALUE, 20]) {
    expect(await extract(new Blob([wav()]), duration)).toEqual([{ reason: expect.any(String) }])
  }
  expect(peakRate(7200)).toBe(100)
  expect(peakRate(15000) * 15000).toBeLessThanOrEqual(MAX_BINS)
  expect(matchesDuration({ kind: 'cbr', duration: 2 }, 2.09)).toBe(true)
  expect(matchesDuration({ kind: 'cbr', duration: 2 }, 2.11)).toBe(false)
  expect(matchesDuration({ kind: 'wav', duration: 2 }, 2.02)).toBe(false)
})

function reads() {
  const stats = { active: 0, maxActive: 0, maxSize: 0 }
  const read = Blob.prototype.arrayBuffer
  vi.spyOn(Blob.prototype, 'arrayBuffer').mockImplementation(async function (this: Blob) {
    stats.maxSize = Math.max(this.size, stats.maxSize)
    stats.maxActive = Math.max(++stats.active, stats.maxActive)
    try { return await read.call(this) }
    finally { stats.active-- }
  })
  return stats
}

test('ST31-04 · sequential bounded reads, disjoint finished ranges and delayed acknowledgements', async () => {
  const stats = reads()
  let clock = 0, bins = 0, outstanding = 0, maxPending = 0
  vi.spyOn(performance, 'now').mockImplementation(() => clock += 130)
  const times: number[] = []
  const frames = 1440000
  const bytes = wav(24, 2, false, frames)
  bytes[54 + 1048572 + 2] = 0x40
  let peak = 0
  await extractPeaks(new Blob([bytes]), frames / 48000, async packet => {
    maxPending = Math.max(maxPending, ++outstanding)
    times.push(clock)
    if ('reason' in packet) throw Error(packet.reason)
    expect(packet.firstBin).toBe(bins)
    const offset = Math.floor(1048572 / 6 / 480) - bins
    peak ||= packet.pairs[2 * offset + 1]
    bins += packet.pairs.length / 2
    expect(packet.complete).toBe(bins === 3000)
    await Promise.resolve()
    outstanding--
  })
  expect(stats.maxSize).toBeLessThanOrEqual(1048576)
  expect(stats.maxActive).toBe(1)
  expect(maxPending).toBe(1)
  expect(peak).toBe(16384)
  expect(bins).toBe(3000)
  expect(times.length).toBeGreaterThan(1)
  for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(250)
})

function frame(pad = 0, marker = '') {
  const data = new Uint8Array(384 + pad)
  data.set([255, 251, 0x94 + 2 * pad, 0])
  data.set(text(marker), 36)
  return data
}

function codec(fault = '') {
  const stats = { peak: 0, outputs: 0, closes: 0, flushed: false, disposed: false, inputs: 0 }
  vi.stubGlobal('EncodedAudioChunk', class {
    constructor(input: EncodedAudioChunkInit) { Object.assign(this, input) }
  })
  vi.stubGlobal('AudioDecoder', class {
    static async isConfigSupported() { return { supported: fault !== 'support' } }
    decodeQueueSize = 0
    ondequeue?: () => void
    init: AudioDecoderInit
    constructor(init: AudioDecoderInit) { this.init = init }
    configure() {}
    decode(chunk: EncodedAudioChunkInit) {
      if (chunk.timestamp !== stats.inputs++ * 24000) throw Error('timestamp')
      stats.peak = Math.max(stats.peak, ++this.decodeQueueSize)
      if (this.decodeQueueSize === 16) queueMicrotask(() => {
        if (fault === 'queue') this.init.error(new DOMException())
        else this.drain()
      })
    }
    drain() {
      while (this.decodeQueueSize) {
        this.decodeQueueSize--
        stats.outputs++
        this.init.output({
          sampleRate: 48000, numberOfChannels: 2, numberOfFrames: 1152,
          copyTo(a: Float32Array, o: AudioDataCopyToOptions) {
            if (fault === 'copy') throw Error('broken plane')
            a[0] = o.planeIndex ? 0.5 : -0.5
          },
          close() { stats.closes++ },
        } as unknown as AudioData)
      }
      this.ondequeue?.()
    }
    async flush() {
      this.drain()
      if (fault === 'flush') throw Error('late failure')
      stats.flushed = true
    }
    close() { stats.disposed = true }
  })
  return stats
}

test.each(['Info', ''])('ST31-04 · CBR %s, ID3 and split headers, no peaks before flush', async marker => {
  const stats = codec()
  const io = reads()
  const prefix = new Uint8Array([73, 68, 51, 4, 0, 0, 0, 0, 0, 1, 0])
  // The header after 2730 frames starts two bytes before the read boundary.
  const parts = Array.from({ length: 2732 }, (_, i) => frame(+(i < 254), i === 0 ? marker : ''))
  const duration = parts.length * 0.024
  const published: PeakPacket[] = []
  await extractPeaks(new Blob([prefix, ...parts]), duration, async packet => {
    expect(stats.flushed).toBe(true)
    published.push(packet)
  })
  expect(published).toMatchObject([{ firstBin: 0, kind: marker ? 'cbr' : 'cbr-raw', complete: true }])
  const packet = published[0]
  if ('reason' in packet) throw Error(packet.reason)
  expect(packet.pairs.slice(0, 4)).toEqual(new Int16Array([-16384, 16384, 0, 0]))
  expect(stats).toMatchObject({ peak: 16, outputs: parts.length, closes: parts.length, disposed: true })
  expect(io).toMatchObject({ maxActive: 1, maxSize: 1048576 })
})

test('ST31-04 · reject Xing, raw variable bitrate, changed rate, corrupt and concatenated MP3', async () => {
  codec()
  const different = frame()
  different[2] = 0x84
  const rate = frame()
  rate[2] = 0x90
  const id3 = new Uint8Array([73, 68, 51, 4, 0, 0, 0, 0, 0, 128])
  for (const bytes of [[frame(0, 'Xing'), frame()], [frame(), different, frame()]])
    expect(await extract(new Blob(bytes), 0.048)).toEqual([{ reason: expect.stringContaining('VBR') }])
  for (const bytes of [[frame(), rate, frame()], [frame(), frame().slice(1)], [id3, frame(), frame()],
    [frame(), frame(0, 'Info')], [frame(), frame(), frame().slice(0, -1)], [frame(), id3, frame()]])
    expect(await extract(new Blob(bytes), 0.048)).toEqual([{ reason: expect.any(String) }])
})

test.each(['support', 'copy', 'queue', 'flush', 'duration'])('ST31-04 · no MP3 after %s failure', async fault => {
  const stats = codec(fault)
  const file = new Blob(Array.from({ length: 19 }, () => frame()))
  expect(await extract(file, fault === 'duration' ? 3 : 19 * 0.024)).toEqual([{ reason: expect.any(String) }])
  expect(stats.outputs).toBe(stats.closes)
  expect(stats.disposed).toBe(fault !== 'support')
})
