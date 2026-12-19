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
async function rig() {
  vi.resetModules()
  let now = 0, decoded = 0, open = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  class Frame {
    id = decoded
    displayWidth = 640
    displayHeight = 360
    constructor() { open++ }
    clone() { return new Frame() }
    close() { open-- }
  }
  const hosts: WorkerStub[] = []
  class WorkerStub {
    onmessage!: (e: { data: unknown }) => void
    id = 0
    constructor() { hosts.push(this) }
    postMessage(m: { frame?: Frame; id: number }) {
      if (m.frame) {
        this.id = m.id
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
    if (src instanceof Frame) texture.id = src.id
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
  return { ...c, hosts, gl, pass, reset, frame, open: () => open, at: (ms: number) => c.tick(now = ms) }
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
