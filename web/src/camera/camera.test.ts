import { afterEach, expect, test, vi } from 'vitest'
import type { Angle } from './angles'
import { cameraConstraints } from './camera'
import { HOLD, KEEP, SLOW } from './smooth'

vi.mock('../gl/engine', () => ({}))

test.each([
  ['DJI OsmoAction6', 1920, 1080],
  ['Osmo Action 6 (USB)', 1920, 1080],
  ['OsmoAction6Pro', 1920, 1080],
  ['Osmo Action 60', 1280, 720],
  ['FaceTime HD Camera', 1280, 720],
  ['', 1280, 720],
])('prefers the appropriate camera mode for %j', (label, width, height) => {
  expect(cameraConstraints('selected-camera', label)).toEqual({
    deviceId: { exact: 'selected-camera' },
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: 30 },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.doUnmock('twgl.js')
  vi.doUnmock('./segment.worker.ts?worker')
  vi.doUnmock('../gl/engine')
})

// Drive the actual callback → worker → tick path. A texture records the decoded ID it contains.
// `source`: the <video>'s frames. Chrome scales a camera track by its display size only: `visible` keeps the camera's pixels.
const SOURCE = { visible: [640, 360], display: [640, 360], rotation: 0 }
// `saved`: a page that has just loaded, with that in its storage: nothing is picked, no mask is wanted.
async function rig(source = SOURCE, saved?: Map<string, string>) {
  const loaded = !!saved
  saved ??= new Map()
  vi.resetModules()
  let now = 0, decoded = 0, open = 0
  let fault: 'none' | 'geometry' | 'constructor' = 'none' // what throws in the next grabs
  let prompt = true // a source's first frame callback comes while it opens, off air: nothing uploads. quiet(): it is still due
  const frames: Frame[] = [], received: Frame[] = [], uploaded: Frame[] = [] // every frame made; a worker's; a texture's
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  class Frame {
    id = decoded
    timestamp = 0
    closes = 0
    displayWidth = source.display[0]
    displayHeight = source.display[1]
    codedWidth = source.visible[0]
    codedHeight = source.visible[1]
    visibleRect: DOMRectInit | null = { x: 0, y: 0, width: source.visible[0], height: source.visible[1] }
    rotation = source.rotation
    flip = false
    args: [src?: unknown, init?: VideoFrameInit]
    constructor(...args: [src?: unknown, init?: VideoFrameInit]) {
      const [src, init] = this.args = args
      if (src instanceof Video) {
        if (!src.shown) throw new DOMException('no current frame', 'InvalidStateError')
        this.id = src.picture
        this.timestamp = src.picture * 1e6 // µs: picture 7 is the one at 7 s
        if (src.size) {
          const [width, height] = [this.displayWidth, this.displayHeight] = [this.codedWidth, this.codedHeight] = src.size
          this.visibleRect = { x: 0, y: 0, width, height }
        }
      }
      if (src instanceof Frame) {
        if (src.closes) throw new Error('the source frame is closed')
        this.id = src.id
        this.timestamp = src.timestamp
        this.displayWidth = src.displayWidth
        this.displayHeight = src.displayHeight
        this.visibleRect = src.visibleRect
      } else if (fault === 'geometry') this.visibleRect = null
      if (init && fault === 'constructor') throw new TypeError('a refused visibleRect')
      Object.assign(this, init)
      open++
      frames.push(this)
    }
    clone() { return new Frame(this) }
    close() {
      this.closes++
      open--
    }
  }
  const hosts: WorkerStub[] = []
  class WorkerStub {
    onmessage!: (e: { data: unknown }) => void
    id = 0
    constructor() { hosts.push(this) }
    postMessage(m: { frame?: Frame; id: number }) {
      if (m.frame) {
        this.id = m.id
        received.push(m.frame)
        m.frame.close()
      }
    }
    terminate = vi.fn()
    ready() { this.onmessage({ data: { type: 'ready' } }) }
    reply(id = this.id, area = 0, person = area > 0) {
      const box = person ? [.25, .25, .75, .75] : [0, 0, 0, 0]
      this.onmessage({ data: { type: 'mask', id, w: 4, h: 4, data: new Uint8Array(16), stats: { area, box } } })
    }
  }
  let texture: { id?: number; size?: string; points?: Float32Array }
  // `errors`: raised and not read yet. `refuse`: the next picture ('picture') or points raise one. A refused command changes nothing.
  const gpu = { errors: [] as number[], refuse: '' as '' | 'picture' | 'points', lost: false, aim: {} } // `aim`: the last picture's texture
  const upload = (whole: boolean) => (...args: unknown[]) => {
    const src = args.at(-1), points = src instanceof Float32Array
    if (gpu.lost || !(points || src instanceof Frame)) return
    const size = points ? '' : `${src.visibleRect!.width} × ${src.visibleRect!.height}` // the pixels it gets, whatever size the frame shows (measured in Chrome, S6.1)
    if (!points) gpu.aim = texture
    if (gpu.refuse === (points ? 'points' : 'picture') || (!points && !whole && size !== texture.size)) {
      gpu.refuse = ''
      gpu.errors.push(1282)
    } else if (points) texture.points = src.slice()
    else {
      Object.assign(texture, { id: src.id, size })
      uploaded.push(src)
    }
  }
  const gl = {
    NO_ERROR: 0, getError: vi.fn(() => gpu.errors.shift() ?? 0), isContextLost: () => gpu.lost, getExtension: () => ({}),
    bindTexture: (_: number, t: object) => { texture = t },
    bindFramebuffer: vi.fn(), clearBufferfv: vi.fn(), deleteTexture: vi.fn(),
    texImage2D: upload(true), texSubImage2D: upload(false),
  }
  const pass = vi.fn()
  vi.doMock('../gl/engine', () => ({ gl, fullscreenProgram: () => pass, stage: { clientWidth: 640, clientHeight: 360 } }))
  vi.doMock('twgl.js', () => ({
    createFramebufferInfo: () => ({ attachments: [{}] }), createTexture: () => ({}),
    bindFramebufferInfo: vi.fn(), resizeFramebufferInfo: vi.fn(),
  }))
  vi.doMock('./segment.worker.ts?worker', () => ({ default: WorkerStub }))
  class Video {
    style = {}
    #media: unknown = null
    abort: (e: DOMException) => void = () => {} // rejects the play() in flight
    get srcObject() { return this.#media }
    set srcObject(m) {
      this.#media = m
      this.abort(new DOMException('', 'AbortError')) // as a new or a removed source does in a browser
    }
    shown = false // a frame was presented since play(): until then a grab throws, as in Chrome (multicam_spike §2.5)
    picture = 0 // that frame
    size?: [number, number] // of its frames, when it is not `source`'s
    callback!: VideoFrameRequestCallback
    first = false
    requestVideoFrameCallback(fn: VideoFrameRequestCallback) {
      this.callback = fn
      if (this.first) queueMicrotask(() => fn(now, { mediaTime: 0 } as VideoFrameCallbackMetadata))
      this.first = false
    }
    onerror: (() => void) | null = null
    pause = vi.fn()
    play = vi.fn(async () => {
      this.shown = false
      this.first = prompt
    })
    removeAttribute = vi.fn()
    load = vi.fn()
    remove = vi.fn()
  }
  const videos: Video[] = [] // [0]: the page's own, the one a single camera plays in
  const track = (id: string) => ({
    id, label: id, live: true, onended: () => {}, stop() { this.live = false },
    muted: false, onmute: () => {}, onunmute: () => {},
    mute(on: boolean) { // the flag, then its event, as in Chrome
      this.muted = on
      if (on) this.onmute()
      else this.onunmute()
    },
    getSettings: () => ({ deviceId: id }), getCapabilities: () => ({}),
  })
  const tracks: ReturnType<typeof track>[] = [] // every one that getUserMedia gave
  const getUserMedia = vi.fn(async (c: { video: { deviceId: { exact: string } } }) => {
    const t = track(c.video.deviceId.exact)
    tracks.push(t)
    return { getTracks: () => [t], getVideoTracks: () => [t] }
  })
  vi.stubGlobal('VideoFrame', Frame)
  vi.stubGlobal('location', { search: '' })
  vi.stubGlobal('document', { createElement: () => videos[videos.push(new Video()) - 1], body: { appendChild: (v: Video) => v } })
  vi.stubGlobal('window', { addEventListener: vi.fn() })
  vi.stubGlobal('navigator', { mediaDevices: { addEventListener: vi.fn(), enumerateDevices: async () => ['a', 'b'].map((id) => ({ kind: 'videoinput', deviceId: id, label: id })), getUserMedia } })
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) })
  const c = await import('./camera')
  const angles = await import('./angles')
  const users = await import('./users')
  const { store } = await import('../store')
  const reset = async () => {
    await c.selectCamera(new File([], 'stub.mp4'))
    c.demandPair(true)
  }
  if (!loaded) {
    users.use(true)
    await reset()
    c.camAlign.on = false
    c.tick(now)
    hosts[0].ready()
  }
  const frame = (ms: number, v: unknown = videos[0]) => {
    now = ms
    decoded++
    Object.assign(v as Video, { shown: true, picture: decoded })
    ;(v as Video).callback(now, { mediaTime: 0 } as VideoFrameCallbackMetadata)
  }
  return {
    ...c, module: c, hosts, gl, gpu, pass, reset, frame, open: () => open, at: (ms: number) => c.tick(now = ms),
    users, video: videos[0], frames, received, uploaded, fail: (what: typeof fault) => { fault = what },
    quiet: () => { prompt = false },
    videos, tracks, getUserMedia, saved, store, angles,
  }
}

test('V9: a lit cutout seeds its first accepted subject once, after HOLD, and keeps smoothing and jump protection', async () => {
  const c = await rig()
  c.demandPair(true, true)
  c.frame(1)
  c.at(251)
  c.hosts[0].reply(undefined, .2) // delayed past expiry
  c.at(252)
  expect(c.clipStatus().maskReady).toBe(false)
  let ms = 300
  const step = (area: number, person?: boolean) => {
    c.pass.mockClear()
    c.frame(ms += 33)
    c.hosts[0].reply(undefined, area, person)
    c.at(ms + 1)
    const { maskReady, subjectReady, pairId, rgbId } = c.clipStatus()
    expect([maskReady, pairId]).toEqual([true, rgbId])
    return [c.pass.mock.calls.find(([u]) => u.uRaw)?.[0].uK, subjectReady]
  }
  const empty = [step(0), step(.005, false)] // background confidence without a contour
  const waiting = Array.from({ length: HOLD }, () => step(.2))
  waiting.push(step(.95)) // even after HOLD, never accept a flood
  expect(step(.2)).toEqual([1, true])
  expect(empty).toEqual([[KEEP, false], [KEEP, false]])
  expect(waiting).toEqual(Array(HOLD + 1).fill([0, false]))
  expect(c.camGate).toEqual({ area: .2, held: 0 })
  expect(step(.22)).toEqual([KEEP, true])
  expect(step(.95)).toEqual([0, false])
  for (let i = 0; i < HOLD; i++) expect(step(.5)).toEqual([0, false])
  expect(step(.5)[0]).toBe(SLOW)
  await c.reset()
  c.demandPair(true, true)
  for (let i = 0; i < HOLD; i++) expect(step(.2)).toEqual([0, false])
  expect(step(.2)).toEqual([1, true])
})

test.each([true, false])('V9: ordinary masks keep their original entry smoothing (paired %s)', async pairing => {
  const c = await rig()
  c.demandPair(pairing)
  for (let i = 0; i <= HOLD; i++) {
    c.pass.mockClear()
    c.frame(i * 33)
    c.hosts[0].reply(undefined, .2)
    c.at(i * 33 + 1)
    expect(c.pass.mock.calls.find(([u]) => u.uRaw)?.[0].uK).toBe(i < HOLD ? 0 : SLOW)
  }
})

test('T9: seven intervening images, zero mask, exact guide, expiry from arrival, then reuse matching raw', async () => {
  const c = await rig()
  c.frame(0)
  for (let i = 1; i <= 7; i++) c.frame(33 * i)
  expect(c.open()).toBe(1)
  c.hosts[0].reply()
  expect(c.clipStatus().maskReady).toBe(false)
  c.at(232)
  expect(c.clipStatus()).toMatchObject({ maskReady: true, rawId: 8, rgbId: 1, pairId: 1 })
  expect(c.cam.tex).toMatchObject({ id: 8 })
  expect(c.paired.tex).toMatchObject({ id: 1 })
  expect(c.pass).toHaveBeenCalledWith(expect.objectContaining({ uCam: c.paired.tex, uEps: expect.any(Number) }))
  expect(c.open()).toBe(0)
  c.at(250)
  expect(c.clipStatus().maskReady).toBe(false)
  c.frame(260)
  c.hosts[0].reply()
  c.at(261)
  expect(c.paired.tex).toBe(c.cam.tex)
  c.frame(290)
  expect(c.clipStatus()).toMatchObject({ maskReady: true, rawId: 10, rgbId: 9, pairId: 9 })
  expect(c.paired.tex).toMatchObject({ id: 9 })
  c.at(540)
  expect(c.open()).toBe(0)
  c.hosts[0].reply()
  c.at(541)
  expect(c.clipStatus().maskReady).toBe(false)
})

test('T9/T12: reject reset replay and replaced host, drop superseded replies, close on lease loss', async () => {
  const c = await rig()
  const old = c.hosts[0]
  c.frame(1)
  await c.reset()
  expect(c.open()).toBe(0)
  old.reply()
  c.at(2)
  expect(c.camMask.ts).toHaveLength(0)
  c.frame(3)
  old.reply()
  c.frame(4)
  expect(c.open()).toBe(2)
  old.reply()
  expect(c.open()).toBe(1)
  c.at(5)
  expect(c.clipStatus()).toMatchObject({ maskReady: true, pairId: 3 })
  c.camHost.recycleMs = 6
  c.at(7)
  c.hosts[1].ready()
  c.frame(8)
  c.hosts[1].reply()
  c.at(9)
  expect(c.open()).toBe(0)
  old.reply()
  c.at(10)
  expect(c.clipStatus().pairId).toBe(3)
  c.frame(11)
  c.hosts[1].reply()
  c.demandPair(false)
  c.at(12)
  expect(c.open()).toBe(0)
  expect(c.clipStatus().maskReady).toBe(false)
})

test('T9: failed GL refinement invalidates a previously lit pair before the gate callback', async () => {
  const c = await rig()
  c.frame(1)
  c.hosts[0].reply()
  c.at(2)
  expect(c.clipStatus().maskReady).toBe(true)
  c.frame(3)
  c.hosts[0].reply()
  c.gl.getError.mockReturnValueOnce(1282)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const check = vi.fn(() => c.clipStatus().maskReady)
  c.tick(4, { last: 0 }, check)
  expect(check).toHaveReturnedWith(false)
  expect(log).toHaveBeenCalledOnce()
  expect(c.open()).toBe(0)
  expect(c.clipStatus().videoReady).toBe(false)
})

test('T12: hide and show between ticks closes the retained frame and rejects its later pair', async () => {
  const c = await rig()
  const before = c.clipStatus()
  c.frame(1)
  c.setVideo(false)
  c.setVideo(true)
  c.demandPair(true)
  expect(c.open()).toBe(0)
  c.hosts[0].reply()
  c.at(3)
  expect(c.clipStatus()).toMatchObject({ visibility: before.visibility + 1, maskReady: false })
  c.frame(4)
  c.hosts[0].reply()
  c.at(5)
  expect(c.clipStatus()).toMatchObject({ maskReady: true, pairId: 2 })
})

// D2 (plan_multicam_cp1 S1.1). MediaPipe sizes its input by a frame's display size but gets all its pixels: where the two
// differ, the face and hand points land off the picture.
const SCALED = { visible: [1920, 1080], display: [1280, 720], rotation: 0 }
const PLAIN = { visible: [1280, 720], display: [1280, 720], rotation: 0 }
const TURNED = { visible: [1280, 720], display: [720, 1280], rotation: 90 }

/** The rig with its mask host and a points host ready. */
async function both(source: typeof SOURCE) {
  const c = await rig(source)
  c.setCamPoints(true)
  c.users.usePoints(c.users.HANDS | c.users.FACE)
  c.at(0)
  c.hosts[1].ready()
  return c
}
const size = (f: { displayWidth: number; displayHeight: number; visibleRect: DOMRectInit | null }) =>
  ({ shown: [f.displayWidth, f.displayHeight], pixels: [f.visibleRect?.width, f.visibleRect?.height] })

test.each([
  ['a track that Chrome scales: the size of its pixels', SCALED, [1920, 1080]],
  ['the control, a track that is not scaled: its size as before', PLAIN, [1280, 720]],
  ['the control, a source turned by 90°: its size as before', TURNED, [720, 1280]],
  ['the control, a clip whose pixels are not square: its shape as before', { visible: [1440, 1080], display: [1920, 1080], rotation: 0 }, [1920, 1080]],
])('D2: both workers and the upload get %s', async (_, source, shown) => {
  const c = await both(source)
  c.frame(1)
  const frame = { shown, pixels: source.visible }
  expect(c.received.map(size)).toEqual([frame, frame]) // the mask's, the points'
  expect(c.uploaded.map(size)).toEqual([frame])
  expect([c.cam.w, c.cam.h]).toEqual(shown)
})

test('D2: with no host ready the <video> uploads as before, and the &upload=frame arm uploads the regrab', async () => {
  const c = await rig(SCALED)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.hosts[0].onmessage({ data: { type: 'error', msg: 'gone' } })
  c.frame(1)
  expect(c.frames).toEqual([])
  c.camStat.path = 'frame'
  c.frame(2)
  expect(c.uploaded.map(size)).toEqual([{ shown: [1920, 1080], pixels: [1920, 1080] }])
  expect(c.frames.map((f) => f.closes)).toEqual([1, 1])
})

test('D2: the grab, its regrab and the three clones are closed once each', async () => {
  const c = await both(SCALED)
  c.frame(1)
  const [base, regrab] = c.frames
  expect(base.args).toEqual([c.video])
  expect(regrab.args[0]).toBe(base) // not the <video> again: it may show a later frame by then
  expect(regrab.args[1]).toEqual({ visibleRect: { x: 0, y: 0, width: 1920, height: 1080 }, displayWidth: 1920, displayHeight: 1080 })
  expect(c.open()).toBe(1) // the cutout's own picture, until its mask is in
  c.hosts[0].reply()
  c.at(2)
  expect(c.frames.map((f) => f.closes)).toEqual([1, 1, 1, 1, 1])
  c.demandPair(false)
  c.frame(3)
  expect(c.frames.map((f) => f.closes)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]) // + a grab, its regrab, the mask's clone
  expect(c.open()).toBe(0)
})

test('D2: a turned source is grabbed once, and that frame is closed once', async () => {
  const c = await both(TURNED)
  c.demandPair(false)
  c.frame(1)
  expect(c.frames.map((f) => f.closes)).toEqual([1, 1, 1]) // the grab, the mask's clone, the points' clone
  expect(c.open()).toBe(0)
})

test.each(['geometry', 'constructor'] as const)('D2: a grab whose %s throws closes its frame once and the feed goes on', async (what) => {
  const c = await both(SCALED)
  c.demandPair(false)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  c.fail(what)
  c.frame(1)
  expect(log).toHaveBeenCalledOnce()
  expect(c.received).toEqual([])
  expect(c.frames.map((f) => f.closes)).toEqual([1])
  expect(c.open()).toBe(0)
  c.fail('none')
  c.frame(2)
  expect(c.uploaded.map(size)).toEqual([{ shown: [1920, 1080], pixels: [1920, 1080] }])
  expect(c.frames.map((f) => f.closes)).toEqual([1, 1, 1, 1, 1]) // + the next grab, its regrab, the two clones
  expect(c.open()).toBe(0)
})

// S3.1 (plan_multicam_cp3). One camera first: what the operator sees and what stays on, through the API as it was before.
const settle = () => new Promise((r) => setTimeout(r)) // every microtask is done
/** A getUserMedia that answers when told to: a slow camera, a permission prompt. */
function slow(c: Awaited<ReturnType<typeof rig>>) {
  const now = c.getUserMedia.getMockImplementation()!
  let go = () => {}
  c.getUserMedia.mockImplementationOnce(async (q) => {
    await new Promise<void>((r) => { go = r })
    return now(q)
  })
  return () => { go(); return settle() }
}

test('one camera: a pick, a switch, a late answer, a refusal, an unplug, a clip, Start and Off', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const camera = () => c.store.getSnapshot().camera
  const on = () => c.tracks.filter((t) => t.live).map((t) => t.id) // the camera lights
  await c.selectCamera('a')
  c.frame(1)
  expect([c.cam.live, c.cam.xf[0] < 0, camera(), c.saved.get('vjw.camera'), on()]).toEqual([true, true, { kind: 'device', id: 'a' }, 'a', ['a']])
  await c.selectCamera('b')
  expect([c.cam.live, c.saved.get('vjw.camera'), on()]).toEqual([true, 'b', ['b']])

  const late = slow(c)
  void c.selectCamera('a')
  await c.selectCamera('b')
  await late()
  expect([c.cam.live, camera(), c.saved.get('vjw.camera'), on()]).toEqual([true, { kind: 'device', id: 'b' }, 'b', ['b']]) // the last pick wins

  c.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotReadableError'))
  await c.selectCamera('a')
  expect([c.cam.live, camera(), c.store.getSnapshot().camFail, c.saved.get('vjw.camera'), on()]).toEqual([false, null, 'NotReadableError', 'b', []])

  await c.startCamera() // the remembered one
  c.frame(2)
  const { generation } = c.clipStatus()
  const [gone] = c.tracks.slice(-1)
  gone.onended()
  expect([c.cam.live, c.cam.w, c.clipStatus().generation, camera(), c.store.getSnapshot().camFail, c.saved.get('vjw.camera'), on()])
    .toEqual([false, 0, generation + 1, null, null, 'b', []])

  const back = slow(c)
  void c.startCamera() // it is plugged in again
  gone.onended() // the old track's late event
  await back()
  expect([c.cam.live, camera(), on()]).toEqual([true, { kind: 'device', id: 'b' }, ['b']])

  await c.selectCamera(new File([], 'clip.mp4'))
  await c.startCamera() // a source was picked: Start leaves it
  c.frame(3)
  expect([c.cam.live, c.cam.xf[0] > 0, camera(), c.saved.get('vjw.camera'), on()]).toEqual([true, true, { kind: 'file', name: 'clip.mp4' }, 'b', []])

  await c.selectCamera('a')
  await c.selectCamera('off')
  expect([c.cam.live, camera(), c.saved.has('vjw.camera'), on(), c.videos.length]).toEqual([false, null, false, [], 1])
  expect(c.getUserMedia.mock.calls.map(([q]) => q.video.deviceId.exact)).toEqual(['a', 'b', 'a', 'b', 'a', 'b', 'b', 'a']) // one per pick
})

test('one camera: unplugged before it plays, it is off and the line says so', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.video.play.mockImplementationOnce(() => new Promise((_, no) => { c.video.abort = no }))
  const pick = c.selectCamera('a')
  await settle()
  c.tracks[0].onended()
  await pick
  const { camera, camLive, camFail } = c.store.getSnapshot()
  expect([camera, camLive, camFail, c.tracks[0].live]).toEqual([null, false, 'AbortError', false])
})

test('T23: a cold open grabs no frame, and the first frame airs', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await c.selectCamera('a')
  expect([c.cam.live, c.cam.w, c.frames.length]).toEqual([true, 0, 0])
  expect(() => new VideoFrame(c.video as unknown as HTMLVideoElement)).toThrow('no current frame') // the control: a grab here throws
  c.frame(1)
  c.at(2)
  expect([c.uploaded.length, c.cam.w, c.clipStatus().rawId, log.mock.calls]).toEqual([1, 640, 1, []])
})

const A = { kind: 'device', id: 'a', label: 'A' } as const, B = { kind: 'device', id: 'b', label: 'B' } as const
const WARM = { state: 'warm', fail: null, starve: 0, muted: false }

test('T28a, open accounting: one getUserMedia per device, and the air stays', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  const air = () => [c.clipStatus().generation, c.cam.live, c.store.getSnapshot().camera, c.tracks.filter((t) => !t.live)]
  const before = air()
  const answer = slow(c)
  const opens = [c.openSource(A), c.openSource(A)] // two angles of one device
  expect(c.sourceStatus('a')).toEqual({ ...WARM, state: 'opening' })
  await answer()
  expect(await Promise.all(opens)).toEqual(['a', 'a'])
  expect([await c.openSource(B), await c.openSource(A)]).toEqual(['b', 'a'])
  expect(c.getUserMedia).toHaveBeenCalledTimes(2)
  expect([c.sourceStatus('a'), c.sourceStatus('b'), c.sourceStatus('file'), c.sourceStatus('c')]).toEqual([WARM, WARM, WARM, null])
  expect([c.sourceVideo('file'), c.sourceVideo('a'), c.sourceVideo('b'), c.sourceVideo('c')]).toEqual([...c.videos, undefined])
  c.frame(1)
  c.frame(2, c.sourceVideo('a'))
  c.frame(3, c.sourceVideo('b'))
  expect([c.uploaded.map((f) => f.id), c.received.length]).toEqual([[1], 1]) // off air: no upload, no worker

  c.closeSource('a')
  expect([c.tracks[0].live, c.sourceStatus('a'), c.videos[1].srcObject]).toEqual([false, null, null])
  c.tracks[1].onended() // beside the source on air an unplugged one is only marked (P10)
  expect(c.sourceStatus('b')).toEqual({ ...WARM, state: 'ended' })
  c.closeSource('b')
  expect(air()).toEqual([...before.slice(0, 3), c.tracks])
  expect(c.videos.map((v) => v.remove.mock.calls.length)).toEqual([0, 0, 1]) // one spare is kept, no more
})

test('T28a, open accounting: a rejected open is null with its reason, and leaves the air', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const before = c.clipStatus()
  c.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotReadableError'))
  expect(await c.openSource(A)).toBeNull()
  expect(c.sourceStatus('a')).toEqual({ ...WARM, state: 'ended', fail: 'NotReadableError' })
  c.videos[1].play.mockRejectedValueOnce(new DOMException('', 'NotSupportedError'))
  expect(await c.openSource(A)).toBeNull() // this one had its camera
  expect([c.sourceStatus('a')?.fail, c.tracks.map((t) => t.live)]).toEqual(['NotSupportedError', [false]])
  expect([c.clipStatus(), c.cam.live, c.store.getSnapshot().camFail]).toEqual([before, true, null])
  expect([await c.openSource(A), c.sourceStatus('a')]).toEqual(['a', WARM])
})

test('T28a, open accounting: Off leaves no live track and no source, also of an open in flight', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotFoundError'))
  await c.openSource({ ...A, id: 'c' })
  await c.openSource(A)
  const answer = slow(c)
  const late = c.openSource(B)
  await c.selectCamera('off')
  await answer()
  expect([await late, c.tracks.length, c.tracks.filter((t) => t.live)]).toEqual([null, 2, []])
  expect(['a', 'b', 'c', 'file'].map((k) => c.sourceStatus(k))).toEqual([null, null, null, null])
})

// S3.2 (plan_multicam_cp3): the source clock, what may close a source (N1), the held picture.
/** Render frames from `from` to `to` ms, none with a new picture. */
const idle = (c: Awaited<ReturnType<typeof rig>>, from: number, to: number) => { for (let t = from; t <= to; t += 16) c.at(t) }

test('T18: the source clock counts render time, at most 0.05 s a frame: a blocked page is no dead source', async () => {
  const c = await rig()
  const file = () => c.sourceStatus('file')!
  c.at(100)
  c.frame(100)
  c.at(1300) // the main thread was blocked for 1.2 s
  expect(file().starve).toBeCloseTo(0.05, 3)
  for (let i = 2; i <= 4; i++) c.at(1200 * i + 100)
  expect(file().state).toBe('warm')
  c.at(6100)
  expect(file().state).toBe('stalled') // 0.25 s
  for (let i = 6; i <= 20; i++) c.at(1200 * i + 100)
  expect(file().starve).toBeGreaterThanOrEqual(1)
  c.frame(24_200)
  expect(file()).toEqual(WARM)
})

test('T18: a source that has shown no frame yet is not warm', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  c.quiet()
  await c.openSource(A)
  c.at(16)
  expect(c.sourceStatus('a')).toEqual({ ...WARM, state: 'stalled', starve: Infinity })
  c.frame(20, c.sourceVideo('a'))
  expect(c.sourceStatus('a')).toEqual(WARM)
})

test('T25, mute and loss: the only camera gives nothing for 3 s, stays open, and comes back by itself', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  await c.selectCamera('a')
  c.frame(1000)
  c.at(1000)
  const [track] = c.tracks, { generation } = c.clipStatus()
  const air = () => [track.live, c.cam.live, c.store.getSnapshot().camera, c.clipStatus().generation, c.clipStatus().videoReady]
  const open = [true, true, { kind: 'device', id: 'a' }, generation]
  expect(air()).toEqual([...open, true])
  track.mute(true)
  expect(c.sourceStatus('a')).toMatchObject({ state: 'stalled', muted: true })
  idle(c, 1016, 4000)
  expect(air()).toEqual([...open, false]) // the picture lapses, as before; nothing closes
  expect(c.sourceStatus('a')).toEqual({ state: 'stalled', fail: null, starve: expect.closeTo(3, 1), muted: true })
  track.mute(false)
  c.frame(4010)
  c.at(4016)
  expect(air()).toEqual([...open, true])
  expect(c.sourceStatus('a')).toMatchObject({ state: 'warm', muted: false })
})

test('T25, mute and loss: a clip that stalls stays open; one that breaks closes when it is alone, as an unplugged camera does', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  c.demandPair(false)
  const air = () => [c.cam.live, c.store.getSnapshot().camera, c.sourceStatus('file')?.state, c.clipStatus().videoReady]
  const clip = { kind: 'file', name: 'stub.mp4' }
  c.frame(1000)
  idle(c, 1000, 3000)
  expect(c.sourceStatus('file')!.starve).toBeGreaterThan(1)
  expect(air()).toEqual([true, clip, 'stalled', false])
  c.frame(3010)
  c.at(3016)
  expect(air()).toEqual([true, clip, 'warm', true])

  const late = c.video.onerror!
  const pick = c.selectCamera(new File([], 'next.mp4'))
  late() // the closed clip's event, while the next one opens
  await pick
  c.frame(3030)
  c.at(3032)
  expect(air()).toEqual([true, { kind: 'file', name: 'next.mp4' }, 'warm', true])

  const { generation } = c.clipStatus()
  c.video.onerror!()
  expect([...air(), c.cam.w, c.clipStatus().generation]).toEqual([false, null, undefined, false, 0, generation + 1])

  await c.selectCamera('a')
  expect(air()).toEqual([true, { kind: 'device', id: 'a' }, undefined, false])
  c.tracks[0].onended()
  expect([...air(), c.sourceStatus('a')]).toEqual([false, null, undefined, false, null])
})

test('T25, mute and loss: beside another open source a broken clip or an unplugged camera on air is only marked', async () => {
  const c = await rig()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  const air = () => [c.clipStatus().generation, c.cam.live, c.store.getSnapshot().camera]
  await c.openSource(A)
  let before = air()
  c.video.onerror!()
  expect([c.sourceStatus('file'), air()]).toEqual([{ ...WARM, state: 'ended' }, before])

  await c.selectCamera('b')
  await c.openSource({ kind: 'file', name: 'clip.mp4' }, new File([], 'clip.mp4'))
  before = air()
  c.tracks.at(-1)!.onended()
  expect([c.sourceStatus('b'), air()]).toEqual([{ ...WARM, state: 'ended' }, before])
})

test('one camera: a clip that Chrome cannot play is refused with its reason', async () => {
  const c = await rig()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.video.play.mockImplementationOnce(async () => {
    await null
    c.video.onerror?.() // Chrome fires it before play() rejects
    throw new DOMException('', 'NotSupportedError')
  })
  await c.selectCamera(new File([], 'notes.txt'))
  const { camera, camFail } = c.store.getSnapshot()
  expect([camera, camFail]).toEqual([null, 'NotSupportedError'])
})

test('T27: a warm standby gives no grab, no upload and no worker message in 300 frames', async () => {
  const c = await both(SOURCE)
  vi.spyOn(console, 'info').mockImplementation(() => {})
  await c.openSource(A)
  const standby = c.sourceVideo('a')
  for (let i = 1; i <= 300; i++) {
    c.frame(33 * i) // on air: pictures 1, 3, 5 …
    c.frame(33 * i + 1, standby) // the standby's: 2, 4, 6 …
    c.hosts[0].reply()
    c.hosts[1].onmessage({ data: { type: 'points', id: c.hosts[1].id, ms: 1 } })
    c.at(33 * i + 2)
  }
  expect([c.uploaded.length, c.received.length > 300]).toEqual([300, true])
  expect([...c.frames, ...c.uploaded, ...c.received].filter((f) => f.id % 2 === 0)).toEqual([])
  expect(c.sourceStatus('a')!.state).toBe('warm')
  expect(c.sourceStatus('file')!.state).toBe('warm')
})

test('H1: a held picture stays valid until the next upload; without a hold it lapses after 250 ms', async () => {
  const c = await rig()
  const ready = () => [c.clipStatus().videoReady, c.clipStatus().maskReady]
  const show = (ms: number) => {
    c.frame(ms)
    c.hosts[0].reply()
    c.at(ms)
  }
  show(1000)
  c.at(1249)
  expect(ready()).toEqual([true, true])
  c.at(1250)
  expect(ready()).toEqual([false, false])

  show(2000)
  c.at(2100)
  c.holdAir()
  c.at(3000)
  c.holdAir() // a waiting take holds on every frame
  expect([...ready(), c.clipStatus().rawAgeMs, c.clipStatus().ageMs]).toEqual([true, true, 100, 100])

  show(3100) // the source is back: the clock runs again
  c.at(3349)
  expect(ready()).toEqual([true, true])
  c.at(3350)
  expect(ready()).toEqual([false, false])

  c.frame(4000) // at the mask host when the source is lost: its mask still counts
  c.at(4100)
  c.holdAir()
  c.at(5000)
  c.hosts[0].reply()
  c.at(5010)
  expect([...ready(), c.clipStatus().pairId]).toEqual([true, true, 4])
})

test('H1: a hold that is let go starts the clock again: an old picture lapses at once, a young one goes on', async () => {
  const c = await rig()
  const ready = () => [c.clipStatus().videoReady, c.clipStatus().maskReady]
  for (const [held, age, still] of [[900, 1000, false], [100, 200, true]] as const) {
    c.frame(1000)
    c.hosts[0].reply()
    c.at(1000)
    c.at(1000 + age - held)
    c.holdAir()
    c.at(1000 + age)
    expect([...ready(), c.clipStatus().rawAgeMs]).toEqual([true, true, 100])
    c.holdAir(false)
    expect([...ready(), c.clipStatus().rawAgeMs]).toEqual([still, still, age])
  }
})

// S3.3 (plan_multicam_cp3): air() puts an open source on air; with the light gate it is a warm take.
const VIEW = { crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true }

/** The clip has been on air from 10 s to `until` ms, with a mask and every point, and the camera 'a' is warm beside it (its
 *  pictures are `size`). `take`: a warm take to it. `seen`: all that a refused take must leave as it was. */
async function beside(size?: [number, number], until = 10_500, source = SOURCE) {
  const c = await both(source), gate = { last: 9 }
  vi.spyOn(console, 'info').mockImplementation(() => {})
  await c.openSource(A)
  const a = c.sourceVideo('a') as unknown as typeof c.video
  a.size = size
  const points = () => c.hosts[1].onmessage({ data: { type: 'points', id: c.hosts[1].id, ms: 1, hands: new Float32Array(126).fill(.5), handed: [0, 1], face: new Float32Array(1434).fill(.5) } })
  for (let ms = 10_000; ms < until; ms += 33) {
    c.frame(ms)
    c.hosts[0].reply(undefined, .3)
    points()
    c.frame(ms + 1, a)
    c.at(ms + 2)
  }
  const slots = () => [c.pts.handL, c.pts.handR, c.pts.face].map(({ on, dir, want, seen, last }) => ({ on, dir, want, seen, last }))
  const shown = () => [c.cam.hands, c.cam.face].map((t) => Math.max(...(t as { points: Float32Array }).points.filter((_, i) => i % 4 === 3))) // the `a` that the shaders read
  return {
    ...c, a, gate, points, slots, shown,
    take: (ms: number) => c.air('a', VIEW, { t: ms / 1000, gate }),
    seen: () => structuredClone({
      status: c.clipStatus(), cam: { ...c.cam, hands: 0, face: 0 }, paired: c.paired, mask: c.camGate, points: [slots(), shown()], light: gate, kind: c.camSource.kind, onAir: c.module.video === (c.video as unknown),
      store: c.store.getSnapshot(), sent: c.received.length, cleared: c.gl.clearBufferfv.mock.calls.length, open: c.open(), asked: c.getUserMedia.mock.calls.length, hosts: c.hosts.length,
    }),
  }
}
type Beside = Awaited<ReturnType<typeof beside>>

test('T26, take: the warm picture is on air in the same call, at the same hosts, and no device opens', async () => {
  const c = await beside()
  c.frame(10_510, c.a)
  c.at(10_512)
  c.holdAir() // a take away from a lost source waits like this
  const { status, sent, cleared, asked, hosts } = c.seen(), { picture } = c.a
  expect([status.take, c.take(10_512)]).toEqual([-1, true])
  expect(c.cam.tex).toMatchObject({ id: picture })
  expect(c.clipStatus()).toMatchObject({
    videoReady: true, maskReady: false, generation: status.generation + 1, take: status.generation + 1, epoch: status.epoch + 1, visibility: status.visibility, rawMediaTime: picture,
  })
  expect([c.module.video === (c.a as unknown), c.cam.xf[0] < 0, c.camSource, c.gate.last]).toEqual([true, true, { kind: 'camera', settings: { deviceId: 'a' }, caps: {} }, 10.512])
  expect([c.cam.stats, c.camGate]).toEqual([{ area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] }, { area: 0, held: 0 }])
  expect(c.received.slice(sent).map((f) => f.id)).toEqual([picture, picture])
  expect(c.seen()).toMatchObject({ cleared: cleared + 3, asked, hosts }) // both averages of the mask and the refined one are zero

  c.hosts[0].reply(undefined, .2) // the first mask of the new source
  c.at(10_520)
  expect([c.cam.stats, c.clipStatus().maskReady, c.paired.tex, c.open()]).toMatchObject([{ area: .2 }, true, { id: picture }, 0]) // on its own picture
  c.at(10_761)
  expect(c.clipStatus().videoReady).toBe(true)
  c.at(10_762)
  expect(c.clipStatus().videoReady).toBe(false) // the take ended the hold: the clock runs
})

test('T26, take: what is under way from the old source is dropped, and its chain only keeps its clock', async () => {
  const c = await beside()
  c.frame(10_505) // the clip's: at both hosts
  c.frame(10_510, c.a)
  c.at(10_512)
  expect(c.take(10_512)).toBe(true)
  const after = c.seen()
  c.hosts[0].reply(undefined, .3)
  c.points()
  c.at(10_512)
  expect(c.seen()).toEqual(after)
  c.frame(10_520) // the clip plays on
  expect([c.cam.tex, c.received.length, c.sourceStatus('file')]).toMatchObject([{ id: c.a.picture }, after.sent, WARM])
  c.frame(10_540, c.a)
  expect(c.received.slice(after.sent).map((f) => f.id)).toEqual([c.a.picture, c.a.picture]) // both hosts are free again
  c.points()
  expect(c.slots().map((o) => o.seen)).toEqual([1, 1, 1]) // the new source's count

  c.camAlign.on = true // the app's rule: a busy mask host drops the frame. A take's shows, and goes to the free host
  c.frame(10_545)
  expect(c.air('file', { ...VIEW, mirror: false }, { t: 10.546, gate: c.gate })).toBe(true)
  expect([c.cam.tex, c.received.slice(after.sent + 2).map((f) => f.id)]).toMatchObject([{ id: c.video.picture }, [c.video.picture]])
})

test('T26, take: onto an empty air, after its source closed', async () => {
  const c = await beside()
  c.closeSource('file')
  c.at(10_505)
  expect([c.cam.live, c.take(10_505), c.cam.live, c.store.getSnapshot().camLive, c.clipStatus().videoReady]).toEqual([false, true, true, true, true])
})

test.each([['lit', 10_500, 1], ['half way up', 10_130, .5]])('T21, cut: with every point %s a take leaves none on in its own frame, and the light reference is the new picture', async (_, until, on) => {
  const c = await beside(undefined, until)
  c.at(until)
  expect([...c.shown(), ...c.slots().map((o) => o.on)]).toEqual(Array(5).fill(expect.closeTo(on, 1)))
  const { ref } = c.cam
  c.pass.mockClear()
  expect(c.take(until)).toBe(true)
  expect(c.shown()).toEqual([0, 0])
  expect(c.slots()).toEqual(Array(3).fill({ on: 0, dir: 0, want: false, seen: 0, last: -Infinity }))
  expect(c.pass.mock.calls).toEqual([[{ uCam: c.cam.tex, uRef: ref, uK: expect.closeTo(1, 3) }]])
  expect(c.cam.ref).not.toBe(ref)
  c.at(until + 16)
  expect(c.slots().map((o) => o.on)).toEqual([0, 0, 0])
})

test.each<[string, boolean, [number, number]?]>([
  ['the texture on air', false], ['the texture on air, at another size', false, [1280, 720]],
  ['the spare one beside a pinned pair', true], ['the spare one, at another size', true, [1280, 720]],
])('T22, GL error: a take into %s that fails changes nothing: the old source goes on, or the next try lands', async (_, pinned, size) => {
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const breaks: Record<string, (c: Beside) => void> = {
    'GL refuses the upload': (c) => { c.gpu.refuse = 'picture' },
    'the grab has no geometry': (c) => c.fail('geometry'),
    'the regrab throws': (c) => c.fail('constructor'),
    'the element has no picture': (c) => { c.a.shown = false },
  }
  for (const [why, fail] of Object.entries(breaks)) for (const again of [false, true]) {
    const c = await beside(size)
    if (!pinned) c.frame(10_505) // a picture beside the pinned pair, at both hosts
    c.frame(10_510, c.a)
    c.at(10_512)
    c.holdAir() // the clip is lost, a take waits: the picture must stay held through a failed one
    c.at(10_900)
    const before = c.seen()
    expect([c.paired.tex === c.cam.tex, before.status.rawAgeMs < 20]).toEqual([pinned, true])
    log.mockClear()
    c.gpu.aim = {}
    fail(c)
    expect([c.take(10_900), c.seen(), log.mock.calls.length], why).toEqual([false, before, 1])
    expect([c.gpu.aim === c.paired.tex, Math.max(...c.frames.map((f) => f.closes))], why).toEqual([false, 1]) // a pinned picture is not even tried
    c.fail('none')
    c.a.shown = true
    if (again) {
      expect([c.take(10_916), c.cam.tex, c.cam.w], why).toMatchObject([true, { id: c.a.picture }, size?.[0] ?? 640])
      continue
    }
    if (pinned) c.frame(10_920) // it is back after all
    c.hosts[0].reply(undefined, .4)
    c.at(10_921)
    expect([c.clipStatus(), c.cam.stats], why).toMatchObject([{ videoReady: true, maskReady: true, generation: before.status.generation, take: -1 }, { area: .4 }])
  }
})

test('T22, GL error: a lost context makes no take; the tick takes the picture away (D7), and after the restore it comes back whole', async () => {
  const c = await beside()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  c.demandPair(false) // no cutout: every picture is checked
  c.frame(10_510, c.a)
  c.at(10_512)
  const before = c.seen(), state = () => [c.clipStatus().videoReady, c.cam.w, log.mock.calls.length]
  c.gpu.lost = true
  c.gpu.errors.push(37442) // CONTEXT_LOST_WEBGL, read once
  expect([c.take(10_512), c.seen()]).toEqual([false, before])
  c.frame(10_520)
  c.at(10_521)
  expect(state()).toEqual([false, 0, 1])
  c.gpu.lost = false
  c.frame(10_550)
  c.frame(10_551, c.a)
  c.at(10_552)
  expect([...state(), c.take(10_552)]).toEqual([true, 640, 1, true])
})

test.each<[string, (c: Beside) => void]>([
  ['a worker refuses the frame', (c) => { vi.spyOn(c.hosts[0], 'postMessage').mockImplementationOnce(() => { throw new DOMException('', 'DataCloneError') }) }],
  ['GL refuses the points', (c) => { c.gpu.refuse = 'points' }],
])('T22, GL error after the commit: %s: the take stands, the picture goes by the next tick (D7) and comes back whole', async (_, fail) => {
  const c = await beside()
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  c.demandPair(false)
  c.frame(10_510, c.a)
  c.at(10_512)
  fail(c)
  expect(c.take(10_512)).toBe(true)
  c.at(10_528)
  const { generation, take, videoReady } = c.clipStatus()
  expect([take === generation, videoReady, c.cam.w, c.gate.last, log.mock.calls.length]).toEqual([true, false, 0, 10.512, 1])
  expect([c.open(), Math.max(...c.frames.map((f) => f.closes))]).toEqual([0, 1])
  c.frame(10_540, c.a)
  c.at(10_541)
  expect([c.clipStatus().videoReady, c.cam.tex]).toMatchObject([true, { id: c.a.picture }])
})

test('T24, old error: errors from before a take do not refuse it; its own does', async () => {
  const c = await beside()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.frame(10_510, c.a)
  c.at(10_512)
  const before = c.seen()
  c.gpu.errors.push(1280, 1281)
  c.gpu.refuse = 'picture'
  expect([c.take(10_512), c.seen()]).toEqual([false, before]) // the control
  c.gpu.errors.push(1280, 1281)
  expect([c.take(10_512), c.cam.tex, c.gpu.errors]).toMatchObject([true, { id: c.a.picture }, []])
})

test('H1: the last frame of a camera that is unplugged beside another source, a black one, never airs: the held picture stays', async () => {
  const c = await beside()
  c.frame(10_510, c.a)
  c.at(10_512)
  expect(c.take(10_512)).toBe(true)
  const { picture } = c.a
  c.tracks[0].onended()
  c.holdAir()
  c.frame(10_520, c.a) // Chrome 159 presents it some 10 ms after the track ended
  c.at(11_500)
  expect([c.sourceStatus('a')!.state, c.cam.tex, c.clipStatus().videoReady, c.clipStatus().rawAgeMs]).toMatchObject(['ended', { id: picture }, true, 0])
})

test.each([['pinned by its pair', true], ['free', false]])('T22, GL error: the pixels of a clip are not square and it shows the size of the camera: takes land both ways and the picture stays, with the texture on air %s', async (_, pinned) => {
  const c = await beside([1280, 720], 10_500, { visible: [960, 720], display: [1280, 720], rotation: 0 })
  const log = [vi.spyOn(console, 'warn').mockImplementation(() => {}), vi.spyOn(console, 'error').mockImplementation(() => {})]
  let ms = 10_500
  if (!pinned) c.frame(ms) // a picture beside the pinned pair
  for (const [key, video, pixels] of [['a', c.a, '1280 × 720'], ['file', c.video, '960 × 720']] as const) {
    c.frame(ms += 33, video)
    const seen: unknown[] = [c.air(key, VIEW, { t: ms / 1000, gate: c.gate })]
    for (let i = 0; i < 6; i++) {
      seen.push([c.cam.w, (c.cam.tex as { size?: string }).size])
      c.frame(ms += 33, video)
      c.hosts[0].reply(undefined, .3)
      c.at(ms + 1)
    }
    expect(seen, key).toEqual([true, ...Array(6).fill([1280, pixels])])
    expect(c.clipStatus().maskReady, key).toBe(true)
  }
  expect(log.flatMap((l) => l.mock.calls)).toEqual([])
})

test('air: a source refused again and again, as a failover tries it, says so once, until a source goes on air', async () => {
  const c = await beside()
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.frame(10_510, c.a)
  c.at(10_512)
  const lines = (key: string, refuse = true) => {
    if (refuse) c.gpu.refuse = 'picture'
    expect(c.air(key, VIEW, { t: 10.512, gate: c.gate })).toBe(!refuse)
    return log.mock.calls.length
  }
  expect([lines('a'), lines('a'), lines('a'), lines('file'), lines('file')]).toEqual([1, 1, 1, 2, 2])
  lines('file', false)
  expect([lines('file'), lines('file')]).toEqual([3, 3])
})

test('air: a source that is not open, or has no picture to show, changes nothing and asks for no device', async () => {
  const c = await beside()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const made = c.frames.length
  const refused = (key: string, cold = true) => {
    const before = c.seen()
    for (const light of [{ t: 10.6, gate: c.gate }, ...(cold ? [undefined] : [])]) expect([c.air(key, VIEW, light), c.seen()], key).toEqual([false, before])
  }
  refused('never opened')
  c.tracks[0].mute(true)
  refused('a', false)
  c.tracks[0].mute(false)
  idle(c, 10_516, 10_800)
  refused('a', false) // no picture for 0.25 s
  c.frame(10_810, c.a)
  c.tracks[0].onended()
  refused('a')
  c.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotReadableError'))
  await c.openSource(B)
  refused('b')
  const answer = slow(c)
  const late = c.openSource(B)
  refused('b') // it still opens
  c.quiet()
  await answer()
  expect([await late, c.sourceStatus('b')!.state]).toEqual(['b', 'stalled'])
  refused('b', false) // no picture yet
  expect(c.frames.length).toBe(made)
  expect([c.air('b', VIEW), c.cam.live, c.cam.w]).toEqual([true, true, 0]) // cold it may: a pick airs a source before its first picture
})

test('air without the light gate is a cold change: no grab, an empty air until the next picture, and no take', async () => {
  const c = await beside()
  c.frame(10_505) // the clip's: at both hosts
  c.at(10_506)
  const { status, hosts } = c.seen(), made = c.frames.length, points = c.slots()
  expect(c.air('a', VIEW)).toBe(true)
  expect([c.frames.length, c.cam.live, c.cam.w, c.gate.last]).toEqual([made, true, 0, 9])
  expect(c.clipStatus()).toMatchObject({ videoReady: false, generation: status.generation + 1, take: -1 })
  c.frame(10_520, c.a)
  c.points() // the clip's, on the camera's first picture
  expect(c.slots()).toEqual(points)
  c.at(10_521)
  expect([c.cam.tex, c.cam.xf[0] < 0, c.hosts.length]).toMatchObject([{ id: c.a.picture }, true, hosts])

  c.frame(10_530)
  expect(c.air('file', { ...VIEW, mirror: false }, { t: 10.53, gate: c.gate })).toBe(true) // back, warm
  expect([c.clipStatus().take, c.cam.tex, c.cam.xf[0] > 0]).toMatchObject([status.generation + 2, { id: c.video.picture }, true])
  c.closeSource('file')
  expect(c.clipStatus().take).toBe(-1)
})

// S6.1 (plan_multicam_cp6): a view's crop, here the top right quarter of a picture of 1920 × 1080 pixels.
const QUARTER = { crop: { zoom: 2, panX: 1, panY: 1 }, mirror: false }, CUT = { x: 960, y: 0, width: 960, height: 540 }, WHOLE = { x: 0, y: 0, width: 1920, height: 1080 }

test('crop: a take cuts its own picture, then every upload and every worker frame, until the next view; a refused one changes nothing', async () => {
  const c = await both(SCALED), gate = { last: 0 }
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  let ms = 1000
  const take = (view: typeof VIEW) => c.air('file', view, { t: ms / 1000, gate })
  const whole = [[WHOLE, WHOLE], [WHOLE, WHOLE]], cut = [[CUT, CUT], [CUT, CUT]]
  /** The parts that one more picture brings to the textures (the raw one, the cutout's own of the picture before) and to the two workers. */
  const next = () => {
    const from = [c.uploaded.length, c.received.length]
    c.hosts[0].reply()
    c.hosts[1].onmessage({ data: { type: 'points', id: c.hosts[1].id, ms: 1 } })
    c.frame(ms += 33)
    c.at(ms)
    return [c.uploaded.slice(from[0]), c.received.slice(from[1])].map((a) => a.map((f) => f.visibleRect))
  }
  next()
  expect(next()).toEqual(whole)
  expect([take(QUARTER), c.uploaded.at(-1)!.visibleRect, c.cam.w, c.cam.h]).toEqual([true, CUT, 960, 540])
  expect(size(c.uploaded.at(-1)!)).toEqual({ shown: [960, 540], pixels: [960, 540] })
  next()
  expect(next()).toEqual(cut)
  c.fail('constructor')
  expect(take(VIEW)).toBe(false)
  c.fail('none')
  expect(next()).toEqual(cut)
  expect([take(VIEW), c.uploaded.at(-1)!.visibleRect]).toEqual([true, WHOLE])
  next()
  expect(next()).toEqual(whole)
  c.demandPair(false)
  expect([c.open(), c.frames.every((f) => f.closes === 1)]).toEqual([0, true])
})

test('crop: with no host ready a cropped view uploads its cut frames, a whole one the <video>, as a pick does', async () => {
  const c = await rig(SCALED)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.hosts[0].onmessage({ data: { type: 'error', msg: 'gone' } })
  c.air('file', QUARTER) // cold: the next picture is the first
  c.frame(1)
  c.frame(2)
  expect(c.uploaded.map((f) => f.visibleRect)).toEqual([CUT, CUT])
  expect(c.frames.map((f) => f.closes)).toEqual([1, 1, 1, 1]) // a grab and its cut, twice
  c.air('file', VIEW)
  c.frame(3)
  c.air('file', QUARTER)
  await c.selectCamera(new File([], 'next.mp4'))
  c.frame(4)
  expect(c.frames.length).toBe(4) // the element needs no frame
})

// S5.1 (plan_multicam_cp5): the angle list on the real sources.
const device = (id: string) => ({ kind: 'device', id, label: id }) as const
const CLIP = { kind: 'file', name: 'clip.mp4' } as const, file = (name = 'clip.mp4') => new File([], name)
const LIST = 'vjw.camAngles.v1'
/** A page that has just loaded with `saved` in its storage. `on()`: the cameras whose light is on. `tick()`: a frame of the app. */
async function page(saved = new Map<string, string>()) {
  const c = await rig(SOURCE, saved), gate = { last: -Infinity }
  let now = 0
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  c.camStat.path = 'frame'
  return {
    ...c,
    on: () => c.tracks.filter((t) => t.live).map((t) => t.id),
    asked: () => c.getUserMedia.mock.calls.map(([q]) => q.video.deviceId.exact),
    state: () => c.store.getSnapshot(),
    tick: () => { c.at(now += 16); c.angles.takeStep(now / 1000, gate, { bpm: 0, beat: 0, bar: 0, confidence: 0 }, () => true) },
    shoot: (key: string) => c.frame(now += 16, c.sourceVideo(key)),
  }
}
type Page = Awaited<ReturnType<typeof page>>
const angle = (source: Angle['source'], p: Partial<Angle> = {}): Angle => ({ name: '', source, enabled: true, crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true, ...p })
const stored = (angles: Angle[], main = 0) => new Map([[LIST, JSON.stringify({ v: 1, angles, main, timing: 'now' })]])

/** An operator with one camera at a time: what the page shows, stores and has on after every act, and before a camera answers.
 *  `panel`: the picks as the camera panel makes them now, through the angle list; else as it made them before the list. */
async function oneCamera(panel: boolean) {
  const saved = new Map<string, string>(), log: object[] = []
  let c!: Page
  const see = (what: string) => {
    const { camera, camLive, camVideo, camError, camFail } = c.state()
    log.push({ what, camera, camLive, camVideo, camError, camFail, saved: saved.get('vjw.camera'), on: c.on(), asked: c.getUserMedia.mock.calls.map(([q]) => q),
      picture: [c.cam.w, c.uploaded.length, c.cam.xf[0] < 0], video: c.sourceVideo('a') ?? c.sourceVideo('b') ?? c.sourceVideo('file') ? c.videos.indexOf(c.video) : null, players: c.videos.length })
  }
  const act = async (what: string, does: () => unknown) => {
    does()
    see(`${what}: at once`)
    await settle()
    c.tick()
    see(what)
    const key = ['a', 'b', 'file'].find((k) => c.sourceStatus(k)?.starve === Infinity)
    if (!key) return
    c.shoot(key)
    c.tick()
    see(`${what}: its picture`)
  }
  const load = async () => { c = await page(saved) }
  const pick = (id: string) => panel ? c.angles.setAngle(0, { source: device(id), enabled: true }) : void c.selectCamera(id)
  const clip = () => void (panel ? c.angles.setSource(0, CLIP, file()) : c.selectCamera(file()))
  const off = () => panel ? c.angles.allOff() : void c.selectCamera('off')
  const start = () => void (panel ? c.angles.startAngles() : c.startCamera())
  const refuse = (name: string) => c.getUserMedia.mockRejectedValueOnce(new DOMException('', name))

  await load()
  await act('Start, nothing saved', start)
  await act('a refused first pick', () => (refuse('NotAllowedError'), pick('a')))
  await act('a', () => pick('a'))
  await act('b', () => pick('b'))
  const late = slow(c)
  await act('a, slow', () => pick('a'))
  await act('b before a answers', () => pick('b'))
  await act('a answers late', late)
  await act('a, refused', () => (refuse('NotReadableError'), pick('a')))
  await load()
  await act('reload, Start', start)
  await act('unplugged', () => c.tracks.at(-1)!.onended())
  await act('its late event', () => c.tracks.at(-1)!.onended())
  await act('plugged in, picked again', () => pick('b'))
  await act('a clip', clip)
  await act('Start again', start)
  await act('the clip breaks', () => c.video.onerror!())
  await act('a clip once more', clip)
  await load()
  await act('reload after a clip, Start', start)
  await act('a clip on air', clip)
  await act('Off', off)
  await act('b after Off', () => pick('b'))
  const slower = slow(c)
  await act('a, slow again', () => pick('a'))
  await act('Off before a answers', off)
  await act('a answers after Off', slower)
  await load()
  await act('reload after Off, Start', start)
  await act('b', () => pick('b'))
  await load()
  await act('a before Start', () => pick('a'))
  await act('Start after a pick', start)
  await load()
  await act('reload, Start, a is gone', () => (refuse('OverconstrainedError'), start()))
  await act('b in its place', () => pick('b'))
  return log
}

test('one camera, through the angle list: at every step the operator sees, stores and has on what they did before it', async () => {
  const before = await oneCamera(false)
  expect(before.length).toBeGreaterThan(50)
  expect(await oneCamera(true)).toEqual(before)
})

test('T28c, open accounting: Start asks once for each enabled camera, never for one that is off, and airs main alone', async () => {
  const c = await page(stored([angle(device('a')), angle(device('a'), { mirror: false }), angle(device('c'), { enabled: false }), angle(device('b'))], 3))
  const answers = [slow(c)]
  const start = c.angles.startAngles()
  expect([c.state().camera, c.state().camAir, c.state().angles.map((a) => a.state)]).toEqual([{ kind: 'device', id: 'b' }, 3, ['opening', 'opening', 'off', 'opening']])
  await settle()
  expect([c.asked(), c.on(), c.cam.live, c.cam.xf[0]]).toEqual([['a', 'b'], ['b'], true, 0]) // main airs as soon as it is open, whatever the others do
  await answers[0]()
  await start
  c.shoot('b')
  c.tick()
  expect([c.asked(), c.on(), c.cam.xf[0] < 0, c.state().camAir]).toEqual([['a', 'b'], ['b', 'a'], true, 3])

  // the camera that is off: no choice, name, main, press or lost main opens it; its button does
  await c.angles.setSource(2, device('d'))
  c.angles.setAngle(2, { name: 'Зал' })
  c.angles.takeAngle(2)
  c.tick()
  c.angles.setMain(2)
  c.tracks[1].onended()
  c.tick()
  await settle()
  expect([c.asked(), c.sourceStatus('c'), c.sourceStatus('d')]).toEqual([['a', 'b'], null, null])
  c.angles.setAngle(2, { enabled: true })
  await settle()
  expect(c.asked()).toEqual(['a', 'b', 'd'])
})

test('T28c, open accounting: a main that does not open leaves the air empty, whatever else is open', async () => {
  const c = await page(stored([angle(device('a')), angle(device('b'))]))
  c.getUserMedia.mockRejectedValueOnce(new DOMException('', 'OverconstrainedError'))
  await c.angles.startAngles()
  for (let i = 0; i < 99; i++) c.tick()
  expect([c.on(), c.cam.live, c.state().camera, c.state().camAir, c.state().camFail]).toEqual([['b'], false, null, -1, 'OverconstrainedError'])
  c.shoot('b')
  c.tick()
  expect(c.state().angles.map(({ state, fail }) => [state, fail])).toEqual([['failed', 'OverconstrainedError'], ['warm', null]])
  c.angles.takeAngle(1)
  c.tick()
  expect([c.cam.live, c.state().camAir]).toEqual([true, 1])
})

test('T28c, open accounting: Off stops every track, one that is still opening too, and nothing comes back, also after a reload', async () => {
  const saved = stored([angle(device('a')), angle(device('b'))])
  let c = await page(saved)
  await c.angles.startAngles()
  c.shoot('a')
  c.shoot('b')
  c.angles.takeAngle(1)
  c.tick()
  c.tracks[1].onended() // the one on air is lost, its failover is due
  const late = slow(c)
  c.angles.setAngle(2, { source: device('c'), enabled: true })
  c.angles.allOff()
  await late()
  for (let i = 0; i < 99; i++) c.tick()
  expect([c.on(), c.cam.live, ['a', 'b', 'c'].map((k) => c.sourceStatus(k)), saved.has('vjw.camera')]).toEqual([[], false, [null, null, null], false])
  expect([c.state().camera, c.state().camAir, c.state().camPending, c.state().angles.map((a) => a.state)]).toEqual([null, -1, null, ['off', 'off', 'off']])
  c = await page(saved)
  await c.angles.startAngles()
  expect([c.asked(), c.state().angles.map((a) => a.enabled)]).toEqual([[], [false, false, false]])
})

test('setSource: a new camera for the angle on air takes the old one off at once, also when another angle keeps it open; refused, it leaves the air empty', async () => {
  const c = await page(stored([angle(device('a')), angle(device('a'), { mirror: false })]))
  await c.angles.startAngles()
  c.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotReadableError'))
  const done = c.angles.setSource(0, device('b'))
  expect([c.on(), c.cam.live, c.state().camAir, c.state().camera]).toEqual([['a'], false, 0, { kind: 'device', id: 'b' }])
  await done
  c.tick()
  expect([c.on(), c.cam.live, c.state().camAir, c.state().camera, c.state().camFail]).toEqual([['a'], false, -1, null, 'NotReadableError'])
})

test('setSource: the last of two picks wins, and no source stays open without an angle', async () => {
  const c = await page()
  const NEXT = { ...CLIP, name: 'next.mp4' }
  for (const [first, last, opens] of [
    [device('a'), device('b'), 2], [device('b'), CLIP, 1], [CLIP, device('a'), 1], [CLIP, NEXT, 0], [device('a'), device('a'), 1], [device('b'), null, 1],
  ] as const) {
    c.angles.allOff()
    c.angles.setAngle(0, { source: null, enabled: true })
    const late = first.kind === 'device' ? slow(c) : settle, asked = c.asked().length
    const done = [first, last].map((ref) => c.angles.setSource(0, ref, ref?.kind === 'file' ? file(ref.name) : undefined))
    await settle()
    await late()
    await Promise.all(done)
    const key = last && (last.kind === 'device' ? last.id : 'file')
    expect(['a', 'b', 'file'].filter((k) => c.sourceStatus(k))).toEqual(key ? [key] : [])
    expect([c.on(), c.cam.live, c.state().angles[0].source, c.state().camFail]).toEqual([last?.kind === 'device' ? [last.id] : [], !!last, last, null])
    expect(c.asked().length - asked).toBe(opens)
    c.tick()
    expect(c.state().camera).toEqual(last && (last.kind === 'device' ? { kind: 'device', id: last.id } : last))
  }
})
