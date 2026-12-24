import { afterEach, expect, test, vi } from 'vitest'
import { cameraConstraints } from './camera'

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
async function rig(source = SOURCE) {
  vi.resetModules()
  let now = 0, decoded = 0, open = 0
  let fault: 'none' | 'geometry' | 'constructor' = 'none' // what throws in the next grabs
  const frames: Frame[] = [], received: Frame[] = [], uploaded: Frame[] = [] // every frame made; a worker's; a texture's
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  class Frame {
    id = decoded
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
      if (src instanceof Frame) {
        if (src.closes) throw new Error('the source frame is closed')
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
    reply(id = this.id) {
      this.onmessage({ data: { type: 'mask', id, w: 4, h: 4, data: new Uint8Array(16), stats: { area: 0 } } })
    }
  }
  let texture: { id?: number }
  const upload = (...args: unknown[]) => {
    const src = args.at(-1)
    if (src instanceof Frame) {
      texture.id = src.id
      uploaded.push(src)
    }
  }
  const gl = {
    NO_ERROR: 0, getError: vi.fn(() => 0), isContextLost: () => false, getExtension: () => ({}),
    bindTexture: (_: number, t: object) => { texture = t },
    bindFramebuffer: vi.fn(), clearBufferfv: vi.fn(), deleteTexture: vi.fn(),
    texImage2D: upload, texSubImage2D: upload,
  }
  const pass = vi.fn()
  vi.doMock('../gl/engine', () => ({ gl, fullscreenProgram: () => pass, stage: { clientWidth: 640, clientHeight: 360 } }))
  vi.doMock('twgl.js', () => ({
    createFramebufferInfo: () => ({ attachments: [{}] }), createTexture: () => ({}),
    bindFramebufferInfo: vi.fn(), resizeFramebufferInfo: vi.fn(),
  }))
  vi.doMock('./segment.worker.ts?worker', () => ({ default: WorkerStub }))
  let callback: VideoFrameRequestCallback
  const video = {
    style: {}, requestVideoFrameCallback: (fn: VideoFrameRequestCallback) => { callback = fn },
    pause: vi.fn(), play: vi.fn(), removeAttribute: vi.fn(), load: vi.fn(),
  }
  vi.stubGlobal('VideoFrame', Frame)
  vi.stubGlobal('location', { search: '' })
  vi.stubGlobal('document', { createElement: () => video, body: { appendChild: () => video } })
  vi.stubGlobal('window', { addEventListener: vi.fn() })
  vi.stubGlobal('navigator', { mediaDevices: { addEventListener: vi.fn(), enumerateDevices: () => [] } })
  const c = await import('./camera')
  const users = await import('./users')
  const reset = async () => {
    await c.selectCamera(new File([], 'stub.mp4'))
    c.demandPair(true)
  }
  users.use(true)
  await reset()
  c.camAlign.on = false
  c.tick(now)
  hosts[0].ready()
  const frame = (ms: number) => {
    now = ms
    decoded++
    callback(now, { mediaTime: 0 } as VideoFrameCallbackMetadata)
  }
  return {
    ...c, hosts, gl, pass, reset, frame, open: () => open, at: (ms: number) => c.tick(now = ms),
    users, video, frames, received, uploaded, fail: (what: typeof fault) => { fault = what },
  }
}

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
