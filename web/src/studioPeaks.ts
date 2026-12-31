export const PEAK_RATE = 100
export const MAX_BINS = 1_000_000

export interface PeakRange {
  kind: 'wav' | 'cbr' | 'cbr-raw'
  duration: number
  rate: number
  firstBin: number
  pairs: Int16Array<ArrayBuffer>
  complete: boolean
}
export type PeakPacket = PeakRange | { reason: string }

export function matchesDuration(track: Pick<PeakRange, 'kind' | 'duration'>, mediaDuration: number) {
  return mediaDuration > 0 && Math.abs(track.duration - mediaDuration) <= (track.kind === 'wav' ? 0.01 : 0.1)
}

// Leave room for MP3 priming at the end without changing the time axis after flush.
export function peakRate(duration: number) {
  return Math.min(PEAK_RATE, Math.floor(MAX_BINS / (duration + 0.1)))
}

export class PeakError extends Error {}

export class PeakBins {
  readonly rate: number
  readonly pairs: Int16Array<ArrayBuffer>
  frames = 0
  count = 0
  private hz: number
  private end: number
  private low = Infinity
  private high = -Infinity

  constructor(hz: number, duration: number) {
    this.hz = hz
    this.rate = peakRate(duration)
    this.end = Math.ceil(hz / this.rate)
    this.pairs = new Int16Array(2 * Math.min(MAX_BINS, Math.ceil((duration + 0.1) * this.rate)))
  }

  // One sample frame across all channels. Keep a partial bin across input slices.
  add(a: number, b: number) {
    this.low = Math.min(this.low, a, b)
    this.high = Math.max(this.high, a, b)
    if (++this.frames === this.end) this.seal()
  }

  seal() {
    if (this.low === Infinity && this.high === -Infinity) return
    if (!Number.isFinite(this.low) || !Number.isFinite(this.high)) throw new PeakError('Повреждены аудиоданные')
    if (2 * this.count >= this.pairs.length) throw new PeakError('Длительность звука не совпала с проигрывателем')
    this.pairs[2 * this.count] = Math.max(-32768, Math.min(32767, Math.round(this.low)))
    this.pairs[2 * this.count + 1] = Math.max(-32768, Math.min(32767, Math.round(this.high)))
    this.count++
    this.end = Math.ceil((this.count + 1) * this.hz / this.rate)
    this.low = Infinity
    this.high = -Infinity
  }
}

export function tag(view: DataView, at = 0) {
  return String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))
}

export function wavFormat(view: DataView) {
  let code = view.getUint16(0, true)
  const channels = view.getUint16(2, true)
  const hz = view.getUint32(4, true)
  const stride = view.getUint16(12, true)
  const bits = view.getUint16(14, true)
  if (view.byteLength === 40) {
    const mask = view.getUint32(20, true)
    if (code !== 0xfffe || view.getUint16(18, true) !== bits || (mask && mask !== (channels === 1 ? 4 : 3)) ||
      view.getUint32(28) !== 0x00001000 || view.getUint32(32) !== 0x800000aa || view.getUint32(36) !== 0x00389b71)
      throw new PeakError('Неподдерживаемые каналы или формат WAV')
    code = view.getUint32(24, true)
  }
  if ((view.byteLength !== 16 && view.getUint16(16, true) !== view.byteLength - 18) ||
    (channels !== 1 && channels !== 2) || hz < 100 || stride !== channels * bits / 8 ||
    view.getUint32(8, true) !== stride * hz ||
    !(code === 1 && [16, 24, 32].includes(bits) || code === 3 && bits === 32))
    throw new PeakError('Нужен моно или стерео WAV, PCM 16/24/32 или float32')
  return { hz, channels, stride, bytes: bits / 8, float: code === 3 }
}

export function wavBlock(bins: PeakBins, format: ReturnType<typeof wavFormat>, view: DataView) {
  const { stride, bytes, float, channels } = format
  // Integer PCM is little endian. Keep the high 16 bits at the waveform's resolution.
  for (let i = 0; i < view.byteLength; i += stride) {
    const a = float ? view.getFloat32(i, true) * 32768 : view.getInt16(i + bytes - 2, true)
    const b = channels === 1 ? a :
      float ? view.getFloat32(i + bytes, true) * 32768 : view.getInt16(i + stride - 2, true)
    bins.add(a, b)
  }
}

export function id3Size(header: DataView) {
  if (!tag(header).startsWith('ID3')) return 0
  const version = header.getUint8(3)
  const flags = header.getUint8(5)
  const bad = 'Повреждён или не поддерживается тег ID3'
  if (version < 2 || version > 4 || header.getUint8(4) === 255 || flags & (0xff >> version)) throw new PeakError(bad)
  let size = 0
  for (let i = 6; i < 10; i++) {
    const b = header.getUint8(i)
    if (b >= 128) throw new PeakError(bad)
    size = size * 128 + b
  }
  if (size > 16 * 1024 * 1024) throw new PeakError('Слишком большой тег ID3')
  return 10 + size + (flags & 16 ? 10 : 0)
}

const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
export const variableRate = 'Переменный битрейт MP3 (VBR) — неточная перемотка. Для волны выберите WAV или MP3 CBR'

export function mp3Header(view: DataView, i: number) {
  const flags = view.getUint8(i + 1)
  const code = view.getUint8(i + 2)
  const mode = view.getUint8(i + 3)
  const hz = [44100, 48000, 32000][(code >> 2) & 3]
  const bitrate = kbps[code >> 4]
  if (view.getUint8(i) !== 255 || (flags & 0xfe) !== 0xfa || !hz || !bitrate || (mode & 3) === 2)
    throw new PeakError('Нужен WAV или целый MP3 MPEG-1 Layer III с постоянным битрейтом')
  const channels = (mode >> 6) === 3 ? 1 : 2
  const length = Math.floor(144000 * bitrate / hz) + ((code >> 1) & 1)
  const side = flags & 1 ? 4 : 6
  const info = side + (channels === 1 ? 17 : 32)
  return { hz, channels, bitrate, length, side, info }
}

export function mp3Info(view: DataView, i: number, frame: ReturnType<typeof mp3Header>) {
  const p = i + frame.info
  const token = tag(view, p)
  if (token === 'Xing' || tag(view, i + 36) === 'VBRI') throw new PeakError(variableRate)
  if (token !== 'Info') return null
  const flags = view.getUint32(p + 4)
  const count = flags & 1 ? view.getUint32(p + 8) : null
  const bytes = flags & 2 ? view.getUint32(p + (count === null ? 8 : 12)) : null
  const size = 8 + (count === null ? 0 : 4) + (bytes === null ? 0 : 4) +
    (flags & 4 ? 100 : 0) + (flags & 8 ? 4 : 0)
  if (flags > 15 || frame.info + size > frame.length) throw new PeakError('Повреждён заголовок MP3 Info')
  return { count, bytes }
}
