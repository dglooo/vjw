// The Camera Mixer runner (plan_multicam_cp1 S1.2): one headless Chrome on the app's dev server, the fake camera only.
// Rows: cropcolor (T41; arm `scaled`: the face points land on the picture when Chrome scales the camera's track).
// From web/:
//   node scripts/multicam-runner.mjs <row> [--control [--mutant <name>]]
// Exit 0 PASS, 1 FAIL, 2 BLOCKED (the run proves nothing: any error before the row starts, such as a missing fixture, a real
// camera in the list or a taken port), 3 UNKNOWN (a number is missing). --control serves the app with one of the row's
// mutants (--mutant, default the first), which must fail a check: 0 caught, 1 not caught, 2 BLOCKED (also a crash). The last
// stdout line is the row's JSON, also in scratchpad/multicam-runner/<row>/ (<row>.json, <row>.control.<mutant>.json).
// ponytail: the shell is copied from overlay-runner.mjs; make a shared module when a third runner copies it
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const WEB = fileURLToPath(new URL('..', import.meta.url))
const PAD = join(WEB, '../scratchpad')
const OUT = join(PAD, 'multicam-runner')
const CAM = join(PAD, 'cam')
const PORT = 5191 // the dev servers have 5173-5178, overlay-runner.mjs 5190
const FFMPEG = '/opt/homebrew/bin/ffmpeg'

/** For a row, or its fixture: the run proves nothing. Any other error of a row is a FAIL. */
const blocked = (why) => Object.assign(new Error(why), { blocked: true })

// --- fixtures ---

/** scratchpad/cam/<name>, made when missing from frame 540 of tracking.mjpeg, a held picture on which the face locks. It is
 *  written beside and renamed when complete, so a cut-off run leaves no half fixture. */
function still(name, filter, ...args) {
  const file = join(CAM, name), src = join(CAM, 'tracking.mjpeg')
  if (existsSync(file)) return file
  if (!existsSync(src)) throw blocked(`no ${name} and no ${src} to cut it from: "node scripts/overlay-runner.mjs points-rate" makes that first`)
  console.error(`fixture: ${src} -> ${name}`)
  try {
    execFileSync(FFMPEG, ['-v', 'error', '-abort_on', 'empty_output', '-y', '-f', 'mjpeg', '-framerate', '30', '-i', src, '-vf', `select=eq(n\\,540),${filter}`, ...args, `${file}.part`], { stdio: 'inherit' })
    renameSync(`${file}.part`, file)
  } catch (e) {
    throw blocked(`no ${file}: ${e.message}`)
  }
  return file
}
const face1080 = () => still('face1080.mjpeg', 'scale=1920:1080', '-frames:v', '1', '-q:v', '2', '-f', 'mjpeg') // the camera loops its file
const faceClip = () => still('face.mp4', 'loop=59:1,setpts=N/30/TB', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-f', 'mp4') // 1280 × 720, 2 s

// --- rows ---

const RUNS = 30 // the replies before a read, about 1 s: the landmarker settles on a still picture
/** The app's face points on `source` (a camera's id, or a clip's path), opened as its picker does. Lost points stay where
 *  they were, so the last RUNS replies must all come from this source and all hold a face. */
async function facePoints(page, source) {
  const clip = isAbsolute(source)
  if (clip) await page.route('**/__runner/clip', (r) => r.fulfill({ path: source, contentType: 'video/mp4' }))
  await page.evaluate(async ([id, clip]) => {
    await __run.camera.selectCamera(clip ? new File([await (await fetch('/__runner/clip')).blob()], 'clip.mp4', { type: 'video/mp4' }) : id)
  }, [source, clip])
  try {
    await page.waitForFunction(() => __run.camera.cam.w > 0)
    const n = await page.evaluate(() => __run.camera.camPts.ts.length)
    await page.waitForFunction(([n, runs]) => __run.camera.camPts.ts.length >= n + runs && __run.camera.pts.face.seen >= runs, [n, RUNS])
  } catch (e) {
    throw new Error(`no steady face on ${clip ? source : 'the camera'} (points: ${await page.evaluate(() => __run.camera.camPts.error)}): ${e.message}`)
  }
  return page.evaluate(() => [...__run.camera.pts.face.pts])
}

/** The mean distance of two lists of points [x, y, z, …] on a 16:9 frame, in % of its width. */
function offPct(a, b) {
  let sum = 0
  for (let i = 0; i < a.length; i += 3) sum += Math.hypot(a[i] - b[i], ((a[i + 1] - b[i + 1]) * 9) / 16)
  return (100 * sum) / (a.length / 3)
}

/** T41. Arm `scaled`: the camera gives 1920 × 1080 only and the app asks for 1280 × 720, so Chrome shows its frames at a
 *  size they do not have. The points must lie where they lie on the same picture in a 1280 × 720 clip. */
async function cropcolor({ page, camera }) {
  await page.evaluate(() => {
    __run.users.usePoints(__run.users.FACE)
    __run.camera.setCamPoints(true)
  })
  const truth = await facePoints(page, faceClip()).catch((e) => {
    throw blocked(e.message) // no reference: nothing is measured yet
  })
  const points = await facePoints(page, camera)
  const track = await page.evaluate(() => {
    const f = new VideoFrame(__run.camera.video)
    const size = { pixels: [f.visibleRect.width, f.visibleRect.height], shown: [f.displayWidth, f.displayHeight] }
    f.close()
    return size
  })
  if (track.pixels[0] === track.shown[0]) throw blocked(`Chrome did not scale the camera's track: ${JSON.stringify(track)}`)
  const off = offPct(points, truth)
  return { scaled: { ...track, offPct: off }, unknown: Number.isFinite(off) ? [] : ['scaled.offPct'], checks: { scaled: off <= 2 } }
}

/** A row: `fixture()` = the file behind the fake camera; `run({ page, camera })` on the started app (`camera` = its device
 *  id) = its numbers, `unknown` (the missing ones) and `checks`; `mutants` = { name: [the /src/ file, a text, its swap] }. */
const ROWS = {
  cropcolor: {
    fixture: face1080,
    run: cropcolor,
    mutants: { noDisplaySize: ['/src/camera/crop.ts', 'export function grabInit(', 'export const grabInit = () => null\nfunction unused('] },
  },
}

// --- the shell ---

/** The app at /?debug, started: window.__run = its own modules. Returns the fake camera's id; throws when any other is listed. */
async function open(page, mjpeg) {
  await page.goto(`http://localhost:${PORT}/?debug`)
  const cameras = await page.evaluate(async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').map((d) => ({ id: d.deviceId, label: d.label })))
  if (cameras.length !== 1 || cameras[0].label !== mjpeg) throw Error(`not only the fake camera is listed: ${JSON.stringify(cameras.map((d) => d.label))}`) // Chrome names it by its file
  await page.waitForFunction(() => window.__cam)
  const one = await page.evaluate(async () => {
    const [camera, users, store] = await Promise.all(['/src/camera/camera.ts', '/src/camera/users.ts', '/src/store.ts'].map((u) => import(u)))
    window.__run = { camera, users, store: store.store }
    return camera.cam === window.__cam.cam
  })
  if (!one) throw Error('the page imported a second app instance')
  if (await page.evaluate(() => __run.store.getSnapshot().needsStart)) await page.click('button.start')
  await page.waitForFunction(() => !__run.store.getSnapshot().needsStart)
  return cameras[0].id
}

/** A row in the app: the dev server (HMR off: one app instance), Chrome with the fake camera; both closed after. */
async function inBrowser({ fixture, run, mutants }, mutant) {
  const mjpeg = fixture()
  const [file, from, to] = mutants[mutant] ?? []
  let served = 0
  const swap = {
    name: 'mutant',
    enforce: 'pre', // on the source text, before the TypeScript transform
    transform(code, id) {
      if (!file || !id.split('?')[0].endsWith(file)) return
      const parts = code.split(from)
      served = parts.length - 1
      return parts.join(to)
    },
  }
  const server = await createServer({ root: WEB, cacheDir: join(OUT, 'vite-cache'), logLevel: 'error', plugins: [swap], server: { port: PORT, strictPort: true, hmr: false } })
  let browser
  try {
    await server.listen()
    // The one launch, always with these flags: no real camera or microphone can be opened.
    const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${mjpeg}`, '--disable-audio-output']
    browser = await chromium.launch({ channel: 'chrome', headless: true, args })
    const page = await (await browser.newContext({ permissions: ['camera'] })).newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('XNNPACK') && errors.push(m.text())) // the points model's start message comes as an error
    const camera = await open(page, mjpeg)
    if (file && !served) throw Error(`mutant ${mutant}: ${file} was not served, or holds no "${from}"`)
    running = true
    return { chrome: browser.version(), ...(await run({ page, camera })), errors: errors.slice(0, 5), errorCount: errors.length }
  } finally {
    await browser?.close()
    await server.close()
  }
}

const { values: { control, mutant: asked }, positionals: [row] } = parseArgs({ allowPositionals: true, options: { control: { type: 'boolean', default: false }, mutant: { type: 'string' } } })
const git = (...a) => execFileSync('git', ['-C', WEB, ...a], { encoding: 'utf8' }).trim()
const sha = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--', '.') ? '-dirty' : '')
const dir = join(OUT, String(row))
let mutant
let running = false // the row has started
let report = {}
let verdict
try {
  const r = ROWS[row]
  if (!r) throw Error(`no row "${row}": ${Object.keys(ROWS).join(', ')}`)
  const names = Object.keys(r.mutants)
  if (asked !== undefined && !(control && names.includes(asked))) throw Error(`--mutant ${asked} needs --control and one of: ${names.join(', ')}`)
  if (control) mutant = asked ?? names[0]
  mkdirSync(dir, { recursive: true })
  report = await inBrowser(r, mutant)
  const passed = Object.values(report.checks).every(Boolean)
  verdict = report.unknown?.length ? 'UNKNOWN' : passed !== control ? 'PASS' : 'FAIL'
} catch (e) {
  verdict = running && !e.blocked && !control ? 'FAIL' : 'BLOCKED' // a control that crashed caught nothing
  report.error = e.message
}
const line = JSON.stringify({ row, verdict, sha, control, mutant, ...report })
if (existsSync(dir)) writeFileSync(join(dir, `${row}${mutant ? `.control.${mutant}` : ''}.json`), `${line}\n`)
console.log(line)
process.exit({ PASS: 0, FAIL: 1, BLOCKED: 2, UNKNOWN: 3 }[verdict])
