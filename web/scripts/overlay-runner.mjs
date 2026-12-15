// The camera-overlay runner (plan_camera_overlay_2026-12-16 CP0, S0.1): one headless Chrome on the app's dev server,
// with the fake camera and the audio fixture. Rows: selftest (no browser), smoke, base-8hz (S0.2). From web/:
//   node scripts/overlay-runner.mjs <row> [--control] [--capture] [--root <web dir>] [--port <n>]
// Exit 0 PASS, 1 FAIL, 2 BLOCKED. The last stdout line is the row's JSON, also in scratchpad/overlay-runner/<row>/
// (<row>.json; <row>.control.json with --control); progress goes to stderr. Fixtures in scratchpad/ (git-ignored) are
// remade or fetched when missing.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const HERE = dirname(fileURLToPath(import.meta.url))
const PAD = join(HERE, '../../scratchpad')
const OUT = join(PAD, 'overlay-runner')
const CAM = join(PAD, 'cam')
const WAV = join(PAD, 'fx_audio/dnb174-arr.wav')
const FFMPEG = '/opt/homebrew/bin/ffmpeg'
const PERSON_URL = 'https://upload.wikimedia.org/wikipedia/commons/8/8b/Tobefree-gdi-klavierspiel-2018-03-01-forestdance-korobeiniki-prophecy-wansti.webm'
const LICENSE = `person.mp4 and person.mjpeg: a test fixture of web/scripts/overlay-runner.mjs (git-ignored, never shipped).
Source: ${PERSON_URL}
Wikimedia Commons, author T. Frei, licence CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
Changes: scaled to 1280x720, 30 fps, audio removed, re-encoded (H.264 mp4; MJPEG for Chrome's fake camera).
`
const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i
const STEP = 0.1 // a luma step's swing and a turning point's reversal (plan _b "Luma steps")

const blocked = (why) => Object.assign(new Error(why), { blocked: true })

// --- pure (selftest) ---

/** Luma steps of samples [{ t, y }] (plan _b): the swings between successive turning points, where a turning point
 *  needs a reversal ≥ h (peak–valley count). Every swing counted is ≥ h, a slow ramp is one, a smaller dip inside it
 *  does not split it. */
function steps(xs, h = STEP) {
  let n = 0
  let dir = 0 // the swing in progress: +1 up, -1 down, 0 none yet
  let ext = 0 // its extreme so far
  let lo = Infinity
  let hi = -Infinity
  for (const { y } of xs) {
    if (dir === 0) {
      lo = Math.min(lo, y)
      hi = Math.max(hi, y)
      if (y - lo >= h || hi - y >= h) [dir, ext, n] = [y - lo >= h ? 1 : -1, y, 1]
    } else if ((y - ext) * dir > 0) ext = y
    else if ((ext - y) * dir >= h) [dir, ext, n] = [-dir, y, n + 1]
  }
  return n
}

/** Rule (a)'s count: the most steps in any closed window of `w` s. Appending samples never lowers steps(), so the
 *  windows that start on a sample cover them all. */
const maxSteps = (xs, w = 1) => Math.max(0, ...xs.map((a) => steps(xs.filter((b) => b.t >= a.t && b.t <= a.t + w))))

/** A probe pixel: #ff00ff within 8 per channel (matrix §1). Self-contained: probeShare() runs its source in the page. */
const isProbe = (r, g, b) => r >= 247 && g <= 8 && b >= 247

/** The value at quantile q of xs (nearest rank). */
const pct = (xs, q) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(q * xs.length) - 1)]
const r4 = (x) => Math.round(x * 1e4) / 1e4
/** The animation-frame interval of samples [{ t }], p50 and p95 in ms (reported, never gated). */
const frameMs = (xs) => {
  const gaps = xs.slice(1).map((x, i) => (x.t - xs[i].t) * 1000)
  return { p50: r4(pct(gaps, 0.5)), p95: r4(pct(gaps, 0.95)) }
}

// --- fixtures ---

const ffmpeg = (...a) => execFileSync(FFMPEG, ['-v', 'error', '-y', ...a], { stdio: 'inherit' })

/** scratchpad/cam/person.mjpeg, from person.mp4, which comes from PERSON_URL when missing (plan RG1). Each output is
 *  written beside and renamed when complete, so a cut-off run leaves no half fixture. */
function person() {
  const mjpeg = join(CAM, 'person.mjpeg')
  if (existsSync(mjpeg)) return mjpeg
  const mp4 = join(CAM, 'person.mp4')
  try {
    mkdirSync(CAM, { recursive: true })
    if (!existsSync(mp4)) {
      const dl = mkdtempSync(join(CAM, 'dl-')) // the download is untrusted data: its own new directory
      const src = join(dl, 'source.webm')
      console.error(`fixture: fetching ${PERSON_URL}`)
      execFileSync('curl', ['-fsSL', '-A', 'overlay-runner/1 (test fixture)', '-o', src, PERSON_URL]) // curl honours HTTPS_PROXY; Node 20's fetch does not
      ffmpeg('-i', src, '-an', '-vf', 'scale=1280:720', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-f', 'mp4', `${mp4}.part`)
      renameSync(`${mp4}.part`, mp4)
      rmSync(dl, { recursive: true })
      writeFileSync(join(CAM, 'person.LICENSE.txt'), LICENSE)
    }
    console.error(`fixture: ${mp4} -> mjpeg`)
    ffmpeg('-i', mp4, '-c:v', 'mjpeg', '-q:v', '3', '-f', 'mjpeg', `${mjpeg}.part`)
    renameSync(`${mjpeg}.part`, mjpeg)
  } catch (e) {
    throw blocked(`no ${mjpeg}: ${e.message}`)
  }
  return mjpeg
}

/** scratchpad/fx_audio/dnb174-arr.wav: make-fx.mjs through the runner's Vite server (Node 20 cannot strip types). */
async function audio(server) {
  if (existsSync(WAV)) return
  console.error(`fixture: make-fx.mjs -> ${dirname(WAV)}`)
  await server.ssrLoadModule(join(HERE, 'make-fx.mjs')).catch((e) => console.error(e))
  if (!existsSync(WAV)) throw blocked(`no ${WAV}: make-fx.mjs made nothing`)
}

// --- page helpers (later rows use them too) ---

/** The app at /?debug; window.__run = its own module instances. Tripwire (plan _b "App access"): one app instance, or
 *  BLOCKED. Then Start, unless the audio context already runs. */
async function open(page, port) {
  await page.goto(`http://localhost:${port}/?debug`)
  await page.waitForFunction(() => window.__cam, null, { timeout: 60_000 })
  const one = await page.evaluate(async () => {
    const before = window.__cam
    const [camera, store, app, input, caps] = await Promise.all(['/src/camera/camera.ts', '/src/store.ts', '/src/app.ts', '/src/audio/input.ts', '/src/gl/caps.ts'].map((u) => import(u)))
    window.__run = { camera, store: store.store, app, input, caps }
    return camera.cam === before.cam && window.__cam === before
  })
  if (!one) throw blocked('tripwire: the page imported a second app instance (HMR history?)')
  if (await page.evaluate(() => __run.store.getSnapshot().needsStart)) await page.click('button.start')
  await page.waitForFunction(() => !__run.store.getSnapshot().needsStart)
}

/** A track through the app's local-file path: a File dropped on the document (audio/input.ts), playing. */
async function loadTrack(page, file) {
  await page.route('**/__runner/track', (r) => r.fulfill({ path: file, contentType: 'audio/wav' }))
  await page.evaluate(async (name) => {
    const dt = new DataTransfer()
    dt.items.add(new File([await (await fetch('/__runner/track')).blob()], name, { type: 'audio/wav' }))
    document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  }, basename(file))
  await page.waitForFunction(() => !__run.input.player.paused && __run.input.player.currentTime > 0.2)
}

/** The fake camera through the app's picker path (listCameras, selectCamera), live with an image. M5: Chrome labels
 *  its file-backed fake camera with the file's path (Chrome 159), so only the device labelled `mjpeg` is opened; none:
 *  fake false, nothing opened. */
async function camera(page, mjpeg) {
  const list = await page.evaluate(async () => (await __run.camera.listCameras()).map((d) => ({ id: d.deviceId, label: d.label })))
  const fake = list.find((d) => d.label === mjpeg)
  if (!fake) return { label: list.map((d) => d.label).join(' | ') || null, fake: false }
  await page.evaluate((id) => __run.camera.selectCamera(id), fake.id)
  await page.waitForFunction(() => __run.camera.cam.live && __run.camera.cam.w > 0, null, { timeout: 15_000 })
  return { label: fake.label, fake: true }
}

/** The scene on stage through the app's own path: cutTo (the preset browser's), then the Space lock, so no autopilot
 *  switch or drop cut moves it. */
async function hold(page, id) {
  await page.evaluate((id) => {
    __run.app.cutTo(id, '')
    document.activeElement?.blur() // Space on a focused button would click it too
  }, id)
  if (!(await page.evaluate(() => __run.store.getSnapshot().hold))) await page.keyboard.press('Space')
  await page.waitForFunction((id) => __run.store.getSnapshot().edited === id && __run.store.getSnapshot().hold, id)
}

/** `seconds` of luma samples [{ t (s), y }] (plan _b): each animation frame, after the app's draw (still()'s rule,
 *  Shader.tsx), the stage into a 64×36 canvas; y = its mean Rec. 709 luma, 0..1. */
const sample = (page, seconds) =>
  page.evaluate(
    (ms) =>
      new Promise((done) => {
        const stage = document.getElementById('stage')
        const g = new OffscreenCanvas(64, 36).getContext('2d')
        g.imageSmoothingQuality = 'high' // an area mean: bilinear alone reads ~1 % of the stage's pixels
        const out = []
        let t0
        const frame = (t) => {
          g.drawImage(stage, 0, 0, 64, 36)
          const d = g.getImageData(0, 0, 64, 36).data
          let y = 0
          for (let i = 0; i < d.length; i += 4) y += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
          out.push({ t: t / 1000, y: y / (255 * 64 * 36) })
          t0 ??= t
          if (t - t0 < ms) requestAnimationFrame(frame)
          else done(out)
        }
        requestAnimationFrame(frame)
      }),
    seconds * 1000,
  )

/** `input` of the held scene's finish set to `a` and `b` in turn, one value every `ms` for `seconds`, through the panel's
 *  edit path (gl/live.ts panel.setValue on edit.ts POST, a slider's). Returns the values set. */
const jump = (page, input, a, b, ms, seconds) =>
  page.evaluate(
    async ({ input, a, b, ms, seconds }) => {
      const [{ panel }, { POST }] = await Promise.all([import('/src/gl/live.ts'), import('/src/edit.ts')])
      let n = 0
      const set = () => panel.setValue(POST, input, n++ % 2 ? b : a)
      set()
      return new Promise((done) => {
        const id = setInterval(() => {
          if (n * ms < seconds * 1000) return set()
          clearInterval(id)
          done(n)
        }, ms)
      })
    },
    { input, a, b, ms, seconds },
  )

/** The ⚡ budget's allowed onsets seen over `seconds`: window.__flash (app.ts ?debug, live.ts flashOnsets) read each
 *  animation frame. Its times are f.time, rAF's clock in s, as sample()'s `t`. */
const flashes = (page, seconds) =>
  page.evaluate(
    (ms) =>
      new Promise((done) => {
        const seen = new Set()
        const t0 = performance.now()
        const frame = () => {
          for (const t of window.__flash) seen.add(t)
          if (performance.now() - t0 < ms) requestAnimationFrame(frame)
          else done([...seen].sort((a, b) => a - b))
        }
        requestAnimationFrame(frame)
      }),
    seconds * 1000,
  )

/** Plan _b "Mutant": the served module `file` (a /src/ path) with every `from` replaced by `to`, through a Playwright
 *  route; set it before open(). The returned check throws BLOCKED unless the page loaded it with ≥ 1 replacement. No
 *  product code changes. */
async function mutant(page, file, from, to) {
  let n = null
  await page.route(
    (u) => u.pathname === file,
    async (route) => {
      const res = await route.fetch()
      const text = await res.text()
      const body = text.replaceAll(from, to)
      n = text.split(from).length - 1
      await route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-length': String(Buffer.byteLength(body)) } }) // fulfill keeps the response's own length
    },
  )
  return () => {
    if (!n) throw blocked(`mutant: ${file} ${n === null ? 'never loaded' : `holds no "${from}"`}`)
    return n
  }
}

/** The share of probe pixels (isProbe) in `rect` (stage fractions), read at full size after the app's next draw. */
const probeShare = (page, rect = { x: 0, y: 0, w: 1, h: 1 }) =>
  page.evaluate(
    ({ rect, src }) =>
      new Promise((done) =>
        requestAnimationFrame(() => {
          const isProbe = new Function(`return ${src}`)()
          const s = document.getElementById('stage')
          const [x, y] = [Math.round(rect.x * s.width), Math.round(rect.y * s.height)]
          const [w, h] = [Math.max(1, Math.round(rect.w * s.width)), Math.max(1, Math.round(rect.h * s.height))]
          const g = new OffscreenCanvas(w, h).getContext('2d')
          g.drawImage(s, x, y, w, h, 0, 0, w, h)
          const d = g.getImageData(0, 0, w, h).data
          let n = 0
          for (let i = 0; i < d.length; i += 4) n += isProbe(d[i], d[i + 1], d[i + 2]) ? 1 : 0
          done(n / (w * h))
        }),
      ),
    { rect, src: String(isProbe) },
  )

// --- rows ---

function selftest() {
  const at = (n, f) => Array.from({ length: n }, (_, i) => ({ t: i / 60, y: f(i / 60) })) // 60 fps
  const square = steps(at(61, (t) => (Math.floor(t * 16) % 2 ? 0.2 : 0.6))) // 8 Hz, 1 s
  const ramp = (t) => Math.min(1, (t % 0.5) / 0.2) // 0.2 s long, one every 0.5 s, alternating up and down
  const ramps = maxSteps(at(241, (t) => 0.2 + 0.4 * (Math.floor(t / 0.5) % 2 ? 1 - ramp(t) : ramp(t)))) // 4 s
  const dip = steps(at(31, (t) => 0.2 + t - (t > 0.25 && t < 0.3 ? t - 0.2 : 0))) // 0.2 → 0.7, a .05 dip at 0.25 s
  const probe = [isProbe(255, 0, 255), isProbe(247, 8, 247), !isProbe(246, 0, 255), !isProbe(255, 9, 255), !isProbe(255, 0, 246)]
  return { square, ramps, dip, checks: { square: square > 3, ramps: ramps <= 3, dip: dip === 1, probe: probe.every(Boolean) } }
}

const SCENE = 'builtin:cosmic-portal-hdr' // the HDR twin: a finish (post) with exposure, ⚡ hit on the kick, the camera
const mean = (xs) => xs.reduce((s, x) => s + x.y, 0) / xs.length
async function smoke({ page, port, dir, mjpeg }) {
  await open(page, port)
  await loadTrack(page, WAV)
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, SCENE)
  const xs = await sample(page, 5)
  const probe = await probeShare(page)
  await page.screenshot({ path: join(dir, 'stage.png') })
  const { renderer, cam } = await page.evaluate(() => {
    const { live, w, h } = __run.camera.cam
    return { renderer: __run.caps.renderer, cam: { live, w, h } }
  })
  const luma = mean(xs)
  return {
    renderer,
    label,
    scene: SCENE,
    cam,
    luma: r4(luma),
    frames: xs.length,
    frameMs: frameMs(xs),
    probe: r4(probe),
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, camLive: cam.live, camW: cam.w > 0, luma: luma > 0 },
  }
}

// S0.2 (N2): the exposure-8hz scene, overlay off. The HDR twin's finish exposure jumps between EXPOSURE's two values
// every SWAP_MS for JUMP_S; RG2: their stage luma lies ≥ .3 apart (.08–.10 vs .46, plan _e S0.2 note). PASS: rule (a).
const EXPOSURE = [0.25, 4] // the finish's whole range (finish.ts EXPOSURE): 0.5 vs 4 is only .30 apart
const SWAP_MS = 125
const JUMP_S = 10
async function base8hz({ page, port, mjpeg, control }) {
  // --control: this path's gate is the finish's light slew (finish.ts slew(), ×/÷ KNOBS.LIGHT_X per s), not WCAG (that
  // caps ⚡ onsets). At Infinity each value lands in one frame; the scene limiter's per-frame step alone lets 8 Hz through.
  const served = control && (await mutant(page, '/src/vs3/chain.ts', 'LIGHT_X: 4,', 'LIGHT_X: Infinity,'))
  await open(page, port)
  const replaced = served ? served() : 0
  await loadTrack(page, WAV)
  const { label, fake } = await camera(page, mjpeg) // the portal shows the person: overlay-8hz's stage, less the overlay
  await hold(page, SCENE)
  const [xs, sets, seen] = await Promise.all([sample(page, JUMP_S), jump(page, 'exposure', ...EXPOSURE, SWAP_MS, JUMP_S), flashes(page, JUMP_S)])
  const renderer = await page.evaluate(() => __run.caps.renderer)
  const max = maxSteps(xs)
  const [t0, t1] = [xs[0].t, xs.at(-1).t]
  const fl = seen.filter((t) => t >= t0 && t <= t1)
  return {
    renderer,
    label,
    scene: SCENE,
    key: 'post.exposure',
    exposure: EXPOSURE,
    swapMs: SWAP_MS,
    sets,
    mutant: replaced,
    frames: xs.length,
    luma: r4(mean(xs)),
    maxStepsPerS: max,
    steps: steps(xs),
    flash: { onsets: fl.length, perS: r4(fl.length / (t1 - t0)), max1s: Math.max(0, ...fl.map((a) => fl.filter((b) => b >= a && b <= a + 1).length)) },
    frameMs: frameMs(xs),
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, ...(control ? { meterSees8Hz: max > 3 } : { ruleA: max <= 3 }) },
  }
}

const ROWS = { selftest: { run: selftest }, smoke: { run: smoke, browser: true }, 'base-8hz': { run: base8hz, browser: true, control: true } }

/** A browser row: the fixtures, the Vite server (HMR off: one app instance), Chrome with the fake camera; all closed after. */
async function inBrowser(run, { root, port, dir, control }) {
  const mjpeg = person()
  const server = await createServer({ root, cacheDir: join(OUT, 'vite-cache'), logLevel: 'warn', server: { port, strictPort: true, hmr: false } })
  let browser
  try {
    await audio(server)
    await server.listen().catch((e) => {
      throw blocked(`port ${port}: ${e.message}`)
    })
    // The fake camera only: there is no launch without these flags, so the real camera is never opened.
    const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${mjpeg}`, '--disable-audio-output']
    browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch((e) => {
      throw blocked(`chrome: ${e.message}`)
    })
    const page = await (await browser.newContext({ permissions: ['camera'] })).newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    return { ...(await run({ page, port, dir, mjpeg, control })), errors: errors.slice(0, 5), errorCount: errors.length }
  } finally {
    await browser?.close()
    await server.close()
  }
}

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { control: { type: 'boolean' }, capture: { type: 'boolean' }, root: { type: 'string' }, port: { type: 'string' } } })
const row = positionals[0]
const dir = join(OUT, String(row))
const root = resolve(opt.root ?? join(HERE, '..'))
const port = Number(opt.port ?? 5190)
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8' }).trim()
let sha = null
let report = {}
let verdict
try {
  sha = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--', '.') ? '-dirty' : '')
  const r = ROWS[row]
  if (!r) throw blocked(`no row "${row}": ${Object.keys(ROWS).join(', ')}`)
  if (opt.control && !r.control) throw blocked(`${row} has no --control`)
  mkdirSync(dir, { recursive: true })
  report = r.browser ? await inBrowser(r.run, { root, port, dir, control: !!opt.control }) : await r.run()
  verdict = Object.values(report.checks).every(Boolean) ? 'PASS' : 'FAIL'
} catch (e) {
  verdict = e.blocked ? 'BLOCKED' : 'FAIL'
  report.error = e.message ?? String(e)
}
const line = JSON.stringify({ row, verdict, sha, renderer: report.renderer ?? null, control: !!opt.control, ...report })
if (existsSync(dir)) writeFileSync(join(dir, `${row}${opt.control ? '.control' : ''}.json`), `${line}\n`)
console.log(line)
process.exit({ PASS: 0, FAIL: 1, BLOCKED: 2 }[verdict])
