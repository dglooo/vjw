import {
  id3Size, matchesDuration, mp3Header, mp3Info, PeakBins, PeakError, peakRate, tag, variableRate, wavBlock, wavFormat,
  type PeakPacket, type PeakRange,
} from './studioPeaks'

const BLOCK = 1024 * 1024
const mismatch = 'Длительность звука не совпала с проигрывателем'
const badWav = 'Повреждён или не полностью загружен WAV'
const badMp3 = 'Повреждён, склеен или не полностью загружен MP3'
const noCodec = 'Декодер MP3 недоступен в этом браузере'
type Send = (packet: PeakPacket) => Promise<void>

async function read(file: Blob, start: number, size: number) {
  if (size < 1 || size > BLOCK || start + size > file.size) throw new PeakError('Файл обрывается')
  const data = await file.slice(start, start + size).arrayBuffer()
  if (data.byteLength !== size) throw new PeakError('Не удалось прочитать файл полностью')
  return new DataView(data)
}

async function wav(file: Blob, header: DataView, mediaDuration: number, send: Send) {
  if (tag(header, 8) !== 'WAVE' || header.getUint32(4, true) + 8 !== file.size) throw new PeakError(badWav)
  let format, data = 0, size = 0, chunks = 0
  for (let pos = 12; pos < file.size;) {
    if (++chunks > 4096 || pos + 8 > file.size) throw new PeakError(badWav)
    const chunk = await read(file, pos, 8)
    const length = chunk.getUint32(4, true)
    pos += 8
    const next = pos + length + (length & 1)
    if (next > file.size) throw new PeakError(badWav)
    if (tag(chunk) === 'fmt ') {
      if (format || ![16, 18, 40].includes(length)) throw new PeakError(badWav)
      format = wavFormat(await read(file, pos, length))
    } else if (tag(chunk) === 'data') {
      if (!format || data || !length || length % format.stride) throw new PeakError(badWav)
      data = pos
      size = length
    }
    pos = next
  }
  if (!format || !data) throw new PeakError(badWav)
  const duration = size / format.stride / format.hz
  if (!matchesDuration({ kind: 'wav', duration }, mediaDuration)) throw new PeakError(mismatch)
  const bins = new PeakBins(format.hz, duration)
  const step = BLOCK - BLOCK % format.stride
  let firstBin = 0, next = performance.now() + 255
  for (let pos = 0; pos < size; pos += step) {
    const length = Math.min(step, size - pos)
    wavBlock(bins, format, await read(file, data + pos, length))
    const complete = pos + length === size
    if (!complete && (performance.now() < next || bins.count === firstBin)) continue
    if (complete) {
      bins.seal()
      if (firstBin && next > performance.now())
        await new Promise(resolve => setTimeout(resolve, Math.ceil(next - performance.now())))
    }
    const pairs = bins.pairs.slice(firstBin * 2, bins.count * 2)
    next = performance.now() + 255
    await send({ kind: 'wav', duration, rate: bins.rate, firstBin, pairs, complete })
    firstBin = bins.count
  }
}

async function mp3(file: Blob, header: DataView, mediaDuration: number): Promise<PeakRange> {
  const start = id3Size(header)
  let end = file.size
  if (end - start >= 128 && tag(await read(file, end - 128, 4)).startsWith('TAG')) end -= 128
  if (start + 4 > end) throw new PeakError(badMp3)
  const first = mp3Header(await read(file, start, 4), 0)
  const { hz, channels } = first
  const config = { codec: 'mp3', sampleRate: hz, numberOfChannels: channels }
  if (typeof AudioDecoder === 'undefined' || typeof EncodedAudioChunk === 'undefined' ||
    !(await AudioDecoder.isConfigSupported(config)).supported) throw new PeakError(noCodec)

  const bins = new PeakBins(hz, mediaDuration)
  const left = new Float32Array(1152)
  const right = channels === 1 ? left : new Float32Array(1152)
  let failed = false, wake: (() => void) | undefined
  function fail() { failed = true; wake?.() }
  const decoder = new AudioDecoder({
    error: fail,
    output(data) {
      try {
        const frames = data.numberOfFrames
        if (data.sampleRate !== hz || data.numberOfChannels !== channels ||
          !frames || frames > left.length) return fail()
        data.copyTo(left, { planeIndex: 0, format: 'f32-planar' })
        if (channels === 2) data.copyTo(right, { planeIndex: 1, format: 'f32-planar' })
        for (let i = 0; i < frames; i++) bins.add(left[i] * 32768, right[i] * 32768)
      } catch { fail() }
      finally { data.close() }
    },
  })
  decoder.ondequeue = () => wake?.()
  let count = 0, bitrate = 0
  let info: ReturnType<typeof mp3Info> = null
  try {
    decoder.configure(config)
    // Restart each read at the first incomplete frame, including split headers.
    for (let pos = start; pos < end;) {
      const view = await read(file, pos, Math.min(BLOCK, end - pos))
      let i = 0
      while (i + 4 <= view.byteLength) {
        const frame = mp3Header(view, i)
        if (i + frame.length > view.byteLength) break
        if (frame.hz !== hz || frame.channels !== channels) throw new PeakError(badMp3)
        const metadata = mp3Info(view, i, frame)
        if (!count) {
          info = metadata
          if (view.getUint16(i + frame.side) >> 7) throw new PeakError(badMp3)
        } else if (metadata) throw new PeakError(badMp3)
        if (!metadata) {
          if (bitrate && bitrate !== frame.bitrate) throw new PeakError(variableRate)
          bitrate = frame.bitrate
        }
        while (!failed && decoder.decodeQueueSize >= 16)
          await new Promise<void>(resolve => { wake = resolve })
        wake = undefined
        if (failed) throw new PeakError(badMp3)
        decoder.decode(new EncodedAudioChunk({
          type: 'key', timestamp: Math.round(count * 1152 * 1e6 / hz),
          data: new Uint8Array(view.buffer, i, frame.length),
        }))
        count++
        i += frame.length
      }
      if (!i) throw new PeakError(badMp3)
      pos += i
    }
    if (count < 2 || (info?.bytes != null && info.bytes !== end - start) ||
      (info?.count != null && info.count !== count - 1)) throw new PeakError(badMp3)
    await decoder.flush()
    if (failed || bins.frames !== count * 1152) throw new PeakError(badMp3)
  } finally {
    if (decoder.state !== 'closed') decoder.close()
  }
  const kind = info ? 'cbr' : 'cbr-raw'
  const duration = bins.frames / hz
  if (!matchesDuration({ kind, duration }, mediaDuration)) throw new PeakError(mismatch)
  bins.seal()
  return { kind, duration, rate: bins.rate, firstBin: 0, pairs: bins.pairs.slice(0, 2 * bins.count), complete: true }
}

export async function extractPeaks(file: Blob, duration: number, send: Send) {
  try {
    if (!Number.isFinite(duration) || duration <= 0) throw new PeakError('Неизвестна длительность файла')
    if (!peakRate(duration)) throw new PeakError('Файл слишком длинный для волны')
    const header = await read(file, 0, 12)
    if (tag(header) === 'RIFF') await wav(file, header, duration, send)
    else await send(await mp3(file, header, duration))
  } catch (error) {
    const reason = error instanceof PeakError
      ? error.message : 'Не удалось прочитать или декодировать звук'
    await send({ reason })
  }
}

// DOM-only tsconfig. A worker owns one file, with one range awaiting acknowledgement.
const ctx = globalThis as unknown as {
  onmessage: ((event: MessageEvent) => void) | null
  postMessage(packet: PeakPacket, transfer?: Transferable[]): void
}
if ('importScripts' in globalThis) {
  ctx.onmessage = ({ data }) => {
    ctx.onmessage = null
    void extractPeaks(data.file, data.duration, async packet => {
      if ('reason' in packet) return ctx.postMessage(packet)
      ctx.postMessage(packet, [packet.pairs.buffer])
      if (!packet.complete) await new Promise<void>(resolve => {
        ctx.onmessage = ({ data }) => {
          if (data.ack === true) {
            ctx.onmessage = null
            resolve()
          }
        }
      })
    })
  }
}
