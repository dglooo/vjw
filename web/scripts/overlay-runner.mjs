// The camera-overlay runner (plan_camera_overlay_2026-12-16 CP0, S0.1): one headless Chrome on the app's dev server,
// with the fake camera and the audio fixture. Rows: selftest (no browser), smoke, base-8hz (S0.2), pin (S0.3),
// overlay-8hz, overlay-8hz-off and overlay-survive (S1.6), overlay-G, overlay-ctx and overlay-fail (S2.4; overlay-ctx-points
// plan_camera_tracking S6.1),
// overlay-still-ai and overlay-rec (S2.5), overlay-rows and overlay-still (S3.1), overlay-cost and overlay-g1 (S3.2);
// lane-pin (plan_camera_tracking S0.1; nearBase: steady's mask and picture fps each within ±15 % of lane-pin.base.json's),
// points-rate (plan_camera_tracking S3.4: rule S-R1 on the product lane, on the tracking fixture; --control S6.1);
// points-sweep and points-off (plan_camera_tracking S5.3: rule I-PT1 and the OFF rule on scripts/points-toy.json);
// m-rg1 (plan_reaction_hotkeys S0.1: M-RG1, a report); m-rg5 and m-rg6 (S0.2: M-RG5, M-RG6, reports);
// plan_reaction_hotkeys S0.3 (plan _f): meter G (gateMeter: the runs' exact starts, in selftest and overlay-8hz) and the
// rows react-8hz, react-8hz-sum, react-4pad, react-8hz-level (S4.1, plan _m), react-reach and react-keys (S4.2, plan _m2; its four
// controls S4.2b, K1 and K2 of plan _s), analyser-8hz (S4.3, plan _m2; K10 of plan _s); points-sum (S5.1, plan _n: the overlay,
// the points and the reactions on one record).
// From web/:
//   node scripts/overlay-runner.mjs <row> [--control [--mutant <name>]] [--capture] [--root <web dir>] [--port <n>] [--arm <s>]
//     [--pin <scale>] [--every <s>] [--limit <n>]
// Exit 0 PASS, 1 FAIL, 2 BLOCKED (also a row's `blocked`: its run is void, run it again), 3 UNKNOWN (a reported number is
// missing); --control: 0 its mutant caught, 1 not
// caught, 2 a crash or BLOCKED (the mutant text not served). A row with several controls (ROWS `mutants`: react-keys) runs ONE
// mutant per run: --mutant <name>, default the row's first (react-keys: editorOn); --mutant without --control, an unknown name
// or a row with no `mutants` is BLOCKED. The last stdout line is the row's JSON, also in scratchpad/overlay-runner/<row>/
// (<row>.json; <row>.control.json with --control, <row>.control.<name>.json with --mutant); progress goes to stderr.
// Fixtures in scratchpad/ (git-ignored) are remade or fetched when missing. --root serves another tree's web/ (it needs
// its own node_modules and public/mediapipe); fixtures, outputs and pin.base.json stay in this script's tree.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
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
const WAV2 = join(PAD, 'ed/dnb174-arr-stereo.wav') // WAV in stereo: left = WAV, right = WAV × 0.25 (plan_td_wave2.md:158)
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

/** Rule (a)'s windows: the steps in each closed window of `w` s that starts on a sample. Appending samples never lowers
 *  steps(), so these windows cover them all; maxSteps = the rule's count. */
const windows = (xs, w = 1) => xs.map((a) => ({ t: a.t, n: steps(xs.filter((b) => b.t >= a.t && b.t <= a.t + w)) }))
const maxSteps = (xs, w = 1) => Math.max(0, ...windows(xs, w).map((x) => x.n))

/** T-FAIL1b's rule: of samples [{ t, y }], per whole second from the first, the samples whose luma differs from the one
 *  before; the least of those counts (a stalled stage: 0). */
function movesPerS(xs) {
  const s = (x) => Math.floor(x.t - xs[0].t)
  return Math.min(...Array.from({ length: Math.max(1, s(xs.at(-1))) }, (_, i) => xs.filter((x, j) => j && s(x) === i && x.y !== xs[j - 1].y).length))
}

/** A probe pixel: #ff00ff within 8 per channel (matrix §1). Self-contained: probeShare() runs its source in the page. */
const isProbe = (r, g, b) => r >= 247 && g <= 8 && b >= 247

/** The longest gap (ms) between stamps xs (ms) in the window [a, b], its edges included. */
const maxGap = (xs, a, b) => {
  const w = [a, ...xs.filter((t) => t > a && t < b), b]
  return Math.max(...w.slice(1).map((t, i) => t - w[i]))
}

/** The value at quantile q of xs (nearest rank). */
const pct = (xs, q) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(q * xs.length) - 1)]
const r4 = (x) => Math.round(x * 1e4) / 1e4
/** The animation-frame interval of samples [{ t }], p50 and p95 in ms (reported, never gated). */
const frameMs = (xs) => {
  const gaps = xs.slice(1).map((x, i) => (x.t - xs[i].t) * 1000)
  return { p50: r4(pct(gaps, 0.5)), p95: r4(pct(gaps, 0.95)) }
}

/** Meter G (plan_reaction_hotkeys S0.3, design _response_i:15-26) of exact run starts [{ t (s), who }] sorted by t and
 *  samples [{ t, v }] of __src.donorMix. g1: every gap ≥ 0.499 s (float slack only: exact times need no frame
 *  tolerance), minGap the least; g2: no 4 starts within 1.16 s; g3: no start while v moves and none ≤ 0.3 s after it
 *  rests (a move runs from its first changed sample to its last, so the commit that begins it is not inside it);
 *  perS: starts per 1 s of the mix's span (a row's frames; else the starts' own), in total and per `who`. */
function gateMeter(starts, mix = []) {
  const gaps = starts.slice(1).map((s, i) => s.t - starts[i].t)
  const moves = [] // [t of the first changed sample, t of the last]
  mix.forEach((x, i) => {
    if (!i || x.v === mix[i - 1].v) return
    if (moves.at(-1)?.[1] === mix[i - 1].t) moves.at(-1)[1] = x.t
    else moves.push([x.t, x.t])
  })
  const [a, b] = mix.length ? [mix[0].t, mix.at(-1).t] : [starts[0]?.t, starts.at(-1)?.t]
  const inside = starts.filter((s) => s.t >= a && s.t <= b)
  const per = (who) => r4(inside.filter((s) => !who || s.who === who).length / (b - a))
  return {
    g1: gaps.every((d) => d >= 0.499),
    minGap: r4(Math.min(...gaps)),
    g2: starts.every((s, i) => i < 3 || s.t - starts[i - 3].t > 1.16),
    g3: !starts.some((s) => moves.some(([m0, m1]) => s.t > m0 && s.t <= m1 + 0.3)),
    perS: { total: per(), ...Object.fromEntries([...new Set(inside.map((s) => s.who))].map((w) => [w, per(w)])) },
  }
}

/** Meter G's starts of samples (sample()), sorted by t: each distinct finite overlay `s` (who 'overlay'), points slot
 *  `pt` (who 'points': the three slots' `at`, one start where they share a frame) and reaction `r[k]` (who k; with `one`,
 *  who 'react': a run starts all its ramps in one frame, I-LG1 rule 1, so the keys that start together are one start),
 *  and a commit (who 'commit') at `gate`, __lightGate.last, on each sample whose analyser `an` is new.
 *  `hold`: a commit that turns vs3 on or off writes the gate that many s late (reactions.ts tick, HOLD), so its time is `gate − hold`. */
function startsOf(xs, one = false, hold = 0) {
  const runs = new Map() // a run's start stays in the samples frame after frame: one entry per who and time
  const commits = []
  xs.forEach((x, i) => {
    for (const [who, t] of [['overlay', x.s], ...(x.pt ?? []).map((t) => ['points', t]), ...Object.entries(x.r ?? {}).map(([k, t]) => [one ? 'react' : k, t])]) if (Number.isFinite(t)) runs.set(`${who} ${t}`, { t, who })
    if (i && x.an !== xs[i - 1].an && Number.isFinite(x.gate)) commits.push({ t: x.gate - (x.an === 'vs3' || xs[i - 1].an === 'vs3' ? hold : 0), who: 'commit' })
  })
  return [...runs.values(), ...commits].sort((a, b) => a.t - b.t)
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

// The tracking fixture (ported from spike D2, 18d7e99): two CC0 clips (agents/research/_adhoc/tracking_clip_2026-12-16.md).
const CLIPS = join(PAD, 'tracking-clip/dl')
const ALPHA = 'Alphabets_-_Ghanaian_Sign_Language.webm'
const HOLI = 'Public_Holidays_in_Ghana_-_sign_language_interpretation.webm'
const CLIP_URL = {
  [ALPHA]: `https://upload.wikimedia.org/wikipedia/commons/d/d8/${ALPHA}`,
  [HOLI]: `https://upload.wikimedia.org/wikipedia/commons/7/76/${HOLI}`,
}
const PAGE = (f) => `https://commons.wikimedia.org/wiki/File:${f}`
// [name, clip, start s, length s, filter before the scale]; `still` = one frame held 3 s with temporal noise (M6)
const SEGS = [
  ['none', HOLI, 10, 5, 'crop=560:315:0:0,'], // the empty wall above-left of the signer: no person, no hand
  ['face', ALPHA, 0, 2.2, ''], // face only, arms down
  ['hand1', ALPHA, 2.5, 6.5, ''], // one raised hand fingerspelling (the 2nd rests at the bottom edge)
  ['turn', ALPHA, 9, 3, ''], // open palm B → sideways C → D (angle unmeasured)
  ['still', ALPHA, 9.6, 3, 'still'], // B held: a still hand and a still face
  ['hands2', HOLI, 33, 7, 'crop=1202:676:338:380,'], // two hands, the face cropped off
  ['face2', HOLI, 24, 9, ''], // face + two hands
  ['fast', HOLI, 41, 6, ''], // fast moves with motion blur
]
const TRACK_LICENSE = `tracking.mjpeg: a test fixture of web/scripts/overlay-runner.mjs (points-rate; git-ignored, never shipped).
Sources (both CC0 1.0, author Uprising Man, Wikimedia Commons):
  ${PAGE(ALPHA)}
  ${PAGE(HOLI)}
Changes: segments cut and joined (scripts/overlay-runner.mjs SEGS), crops, one held frame with noise, scaled to
1280x720, 30 fps, audio removed, a 16-bit frame number drawn at x 1152..1279, y 712..719, MJPEG.
`

/** scratchpad/cam/tracking.mjpeg from the two CC0 clips in CLIPS, each fetched from CLIP_URL when missing (person()'s
 *  pattern: written beside, renamed when complete). */
function tracking() {
  const mjpeg = join(CAM, 'tracking.mjpeg')
  if (existsSync(mjpeg)) return mjpeg
  try {
    mkdirSync(CLIPS, { recursive: true }) // the downloads' own directory (untrusted data): only ffmpeg reads it
    for (const [f, url] of Object.entries(CLIP_URL))
      if (!existsSync(join(CLIPS, f))) {
        console.error(`fixture: fetching ${url}`)
        execFileSync('curl', ['-fsSL', '-A', 'overlay-runner/1 (test fixture)', '-o', join(CLIPS, `${f}.part`), url])
        renameSync(join(CLIPS, `${f}.part`), join(CLIPS, f))
      }
    mkdirSync(CAM, { recursive: true })
    console.error(`fixture: ${CLIPS} -> ${mjpeg}`)
    const ins = []
    const chains = []
    SEGS.forEach(([, clip, start, len, pre], i) => {
      const n = Math.round(len * 30)
      ins.push('-ss', String(start), '-t', String(pre === 'still' ? 0.2 : len + 0.5), '-i', join(CLIPS, clip))
      const head = pre === 'still' ? `trim=end_frame=1,loop=loop=${n - 1}:size=1:start=0,setpts=N/30/TB,` : pre
      const tail = pre === 'still' ? ',noise=alls=6:allf=t' : ''
      chains.push(`[${i}:v]${head}scale=1280:720,fps=30,setpts=N/30/TB,setsar=1,trim=end_frame=${n}${tail},format=yuv420p[s${i}]`)
    })
    const bits = Array.from({ length: 16 }, (_, b) => `drawbox=x=${1152 + 8 * b}:y=712:w=8:h=8:color=white:t=fill:enable='mod(floor(n/${2 ** b}),2)'`)
    const graph = `${chains.join(';')};${SEGS.map((_, i) => `[s${i}]`).join('')}concat=n=${SEGS.length}:v=1:a=0,drawbox=x=1152:y=712:w=128:h=8:color=black:t=fill,${bits.join(',')}[out]`
    ffmpeg(...ins, '-filter_complex', graph, '-map', '[out]', '-an', '-c:v', 'mjpeg', '-q:v', '3', '-f', 'mjpeg', `${mjpeg}.part`)
    renameSync(`${mjpeg}.part`, mjpeg)
    writeFileSync(join(CAM, 'tracking.LICENSE.txt'), TRACK_LICENSE)
  } catch (e) {
    throw blocked(`no ${mjpeg}: ${e.message}`)
  }
  return mjpeg
}

/** scratchpad/fx_audio/dnb174-arr.wav: make-fx.mjs through the runner's Vite server (Node 20 cannot strip types). Then
 *  WAV2 from it by ffmpeg, written beside and renamed (person()'s rule). */
async function audio(server) {
  if (!existsSync(WAV)) {
    console.error(`fixture: make-fx.mjs -> ${dirname(WAV)}`)
    await server.ssrLoadModule(join(HERE, 'make-fx.mjs')).catch((e) => console.error(e))
    if (!existsSync(WAV)) throw blocked(`no ${WAV}: make-fx.mjs made nothing`)
  }
  if (existsSync(WAV2)) return
  console.error(`fixture: ${WAV} -> ${WAV2}`)
  try {
    mkdirSync(dirname(WAV2), { recursive: true })
    ffmpeg('-i', WAV, '-af', 'pan=stereo|c0=c0|c1=0.25*c0', '-c:a', 'pcm_s16le', '-f', 'wav', `${WAV2}.part`)
    renameSync(`${WAV2}.part`, WAV2)
  } catch (e) {
    throw blocked(`no ${WAV2}: ${e.message}`)
  }
}

// --- page helpers (later rows use them too) ---

/** The app at /?debug (+ `flags`); window.__run = its own module instances. Tripwire (plan _b "App access"): one app instance, or
 *  BLOCKED. Then Start, unless the audio context already runs. */
async function open(page, port, flags = '') {
  await page.goto(`http://localhost:${port}/?debug${flags}`)
  await ready(page)
}
/** open() after the navigation (overlay-ctx: the app's own reload). */
async function ready(page) {
  await page.waitForFunction(() => window.__cam, null, { timeout: 60_000 })
  const one = await page.evaluate(async () => {
    const before = window.__cam
    const [camera, store, app, input, caps, overlay, users, library] = await Promise.all(['/src/camera/camera.ts', '/src/store.ts', '/src/app.ts', '/src/audio/input.ts', '/src/gl/caps.ts', '/src/camera/overlay.ts', '/src/camera/users.ts', '/src/library.ts'].map((u) => import(u)))
    window.__run = { camera, store: store.store, app, input, caps, overlay, users, library: library.library }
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

/** `seconds` of luma samples [{ t (s), y, on, a, v, s, pt, r, gate, an, mix }] (plan _b): each animation frame, after the
 *  app's draw (still()'s rule, Shader.tsx), the stage into a 64×36 canvas; y = its mean Rec. 709 luma, 0..1; on = the
 *  overlay's slot is set; a = the track time (s); v = __src[key] (?debug), with a `key`. Meter G's reads (S0.3), on
 *  rAF's clock as t: s = the overlay's last ramp start (camOverlaySwitch().started); pt = the three points slots' last ramp
 *  start (camera.ts pts.handL, handR, face .at); when the page has them, r = { k:
 *  __reactions.r[k].at }, gate = __lightGate.last, an = __settings.get().analyser, mix = __src.donorMix; p = window.__probe()
 *  (S4.2 probeHook: the probes a row installed, else undefined). */
const sample = (page, seconds, key) =>
  page.evaluate(
    ({ ms, key }) =>
      new Promise((done) => {
        const stage = document.getElementById('stage')
        const g = new OffscreenCanvas(64, 36).getContext('2d')
        g.imageSmoothingQuality = 'high' // an area mean: bilinear alone reads ~1 % of the stage's pixels
        const out = []
        const { handL, handR, face } = __run.camera.pts
        let t0
        const frame = (t) => {
          g.drawImage(stage, 0, 0, 64, 36)
          const d = g.getImageData(0, 0, 64, 36).data
          let y = 0
          for (let i = 0; i < d.length; i += 4) y += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
          const rx = window.__reactions
          out.push({
            t: t / 1000, y: y / (255 * 64 * 36), on: __run.overlay.camOverlayDrawn(), a: __run.input.player.currentTime, v: key && __src[key],
            s: __run.overlay.camOverlaySwitch().started, pt: [handL.at, handR.at, face.at], r: rx && Object.fromEntries(Object.entries(rx.r).map(([k, x]) => [k, x.at])),
            gate: window.__lightGate?.last, an: window.__settings?.get().analyser, mix: window.__src?.donorMix, p: window.__probe?.(),
          })
          t0 ??= t
          if (t - t0 < ms) requestAnimationFrame(frame)
          else done(out)
        }
        requestAnimationFrame(frame)
      }),
    { ms: seconds * 1000, key },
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

/** Plan _b "Mutant": the served module `file` (a /src/ path) with every `from` replaced by `to` (more pairs: from, to,
 *  from, to, …), through a Playwright route; set it before open(). The returned check throws BLOCKED unless the page
 *  loaded it with ≥ 1 replacement of each `from`; it returns the fewest. No product code changes. */
async function mutant(page, file, ...pairs) {
  let n = null
  let miss
  await page.route(
    (u) => u.pathname === file,
    async (route) => {
      const res = await route.fetch()
      let body = await res.text()
      n = Infinity
      for (let i = 0; i < pairs.length; i += 2) {
        const k = body.split(pairs[i]).length - 1
        if (!k) miss ??= pairs[i]
        n = Math.min(n, k)
        body = body.replaceAll(pairs[i], pairs[i + 1])
      }
      await route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-length': String(Buffer.byteLength(body)) } }) // fulfill keeps the response's own length
    },
  )
  return () => {
    if (!n) throw blocked(`mutant: ${file} ${n === null ? 'never loaded' : `holds no "${miss}"`}`)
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
/** probeShare() of the whole stage, again and again for `seconds`: one read per round trip, about every other frame. */
async function probes(page, seconds) {
  const out = []
  for (const t0 = Date.now(); Date.now() - t0 < seconds * 1000; ) out.push(await probeShare(page))
  return out
}

/** open() with the camera overlay on (plan S1.6): an init script stores vjw.camOverlay '1' and vjw.camLook `look` before
 *  the app reads them; then `patch` goes into the page's LOOKS[look] (plain objects, read every frame). */
async function overlayOn(page, port, look, patch) {
  await page.addInitScript((look) => {
    localStorage.setItem('vjw.camOverlay', '1')
    localStorage.setItem('vjw.camLook', look)
  }, look)
  await open(page, port)
  await page.evaluate(([look, patch]) => Object.assign(__run.overlay.LOOKS[look], patch), [look, patch])
}

/** Keys through the keyboard for `seconds`, all on one clock (Node's, no drift): each `key` every `ms` from `offset` ms,
 *  each press on its own slot; keys in the same slot in the given order. Returns the presses. */
async function presses(page, keys, seconds) {
  const slots = keys.flatMap(({ key, ms, offset = 0 }) => Array.from({ length: Math.ceil((seconds * 1000 - offset) / ms) }, (_, n) => [offset + n * ms, key]))
  slots.sort((a, b) => a[0] - b[0])
  const t0 = Date.now()
  for (const [at, key] of slots) {
    await new Promise((r) => setTimeout(r, t0 + at - Date.now()))
    await page.keyboard.press(key)
  }
  return slots.length
}

// --- rows ---

function selftest() {
  const at = (n, f) => Array.from({ length: n }, (_, i) => ({ t: i / 60, y: f(i / 60) })) // 60 fps
  const square = steps(at(61, (t) => (Math.floor(t * 16) % 2 ? 0.2 : 0.6))) // 8 Hz, 1 s
  const ramp = (t) => Math.min(1, (t % 0.5) / 0.2) // 0.2 s long, one every 0.5 s, alternating up and down
  const ramps = maxSteps(at(241, (t) => 0.2 + 0.4 * (Math.floor(t / 0.5) % 2 ? 1 - ramp(t) : ramp(t)))) // 4 s
  const tri = maxSteps(at(121, (t) => 0.3 + 0.15 * Math.abs(((t * 3.3) % 1) * 2 - 1))) // S5.3: 3.3 Hz, .15 apart, .15 s ramps; 2 s
  const dip = steps(at(31, (t) => 0.2 + t - (t > 0.25 && t < 0.3 ? t - 0.2 : 0))) // 0.2 → 0.7, a .05 dip at 0.25 s
  const probe = [isProbe(255, 0, 255), isProbe(247, 8, 247), !isProbe(246, 0, 255), !isProbe(255, 9, 255), !isProbe(255, 0, 246)]
  const moves = [movesPerS(at(121, (t) => (t < 1 ? 0.3 : t))), movesPerS(at(121, (t) => t))] // still in the first second; moving
  const gap = maxGap([50, 100, 350], 0, 400) // lane-pin's meter: the 250 ms hole, edges counted
  // points-rate's judge: on arm 1 holds by the 5 % tolerance only (m 30, −1.2), on arm 3 costs 11.5 mask fps, its
  // picture neighbours 31 / 12 are void
  const sr = srJudge([['off', 29, 29], ['on', 28.8, 28.8], ['off', 31, 31], ['on', 17, 17], ['off', 26, 12]].map(([arm, maskFps, picFps]) => ({ arm, maskFps, picFps })))
  const srOk = sr[1].mask.holds && !sr[1].mask.void && !sr[3].mask.holds && !sr[3].mask.void && sr[3].pic.void
  // T-MG1 (meter G, N1): an overlay rise at 0 (its slot set on the next frame, 80 ms late) and a reaction start at 0.5.
  // The exact times pass g1; the rise read from the slot flip, with a 1/60 s tolerance, fails it.
  const mg = [-1 / 60, 0, ...Array.from({ length: 60 }, (_, i) => 0.08 + i / 60)].map((t) => ({ t, on: t > 0, s: t < 0 ? -Infinity : 0, r: { kick: t < 0.5 ? -Infinity : 0.5 } }))
  const exact = gateMeter(startsOf(mg))
  const flipped = gateMeter([...mg.slice(1).filter((x, i) => x.on && !mg[i].on).map(({ t }) => ({ t, who: 'overlay' })), { t: 0.5, who: 'kick' }])
  // g3: the mix rests to 1 s, moves 1.1–1.5 s, rests. A commit on its first change begins it; a start at 1.3 (moving)
  // or 1.7 (≤ 0.3 s after the rest) fails, one at 2 s passes.
  const mix = Array.from({ length: 31 }, (_, i) => ({ t: i / 10, v: Math.min(1, Math.max(0, i / 5 - 2)) }))
  const g3 = [1.3, 1.7, 2].map((t) => gateMeter([{ t: mix[11].t, who: 'commit' }, { t, who: 'kick' }], mix).g3)
  // S4.1: one run starts all its ramps in one frame (react-4pad: four keys): `one` makes them one start, else four
  const four = [{ t: 0, r: { kick: 0.5, bass: 0.5, snare: 0.5, lead: 0.5 } }]
  const one = [startsOf(four, true).length, startsOf(four).length]
  // S4.3: a commit that turns vs3 on or off reads HOLD (0.8 s) late in the gate's record (reactions.ts); ours → vs3 at 5, vs3 → ours at 6.3, ours → donor at 7.9
  const held = startsOf([['ours', -Infinity], ['vs3', 5.8], ['ours', 7.1], ['donor', 7.9]].map(([an, gate], t) => ({ t, an, gate })), false, 0.8).map((s) => r4(s.t))
  // S5.1: the points' slots [handL, handR, face] read as their distinct finite `at`: 0.8 (two slots, one run) and 1.9, seen in several frames
  const pts = startsOf([[-Infinity, -Infinity, -Infinity], [0.8, 0.8, -Infinity], [0.8, 0.8, 1.9]].map((pt, t) => ({ t, pt }))).map((s) => `${s.who} ${s.t}`)
  return { square, ramps, tri, dip, moves, gap, minGap: { exact: exact.minGap, flips: flipped.minGap }, g3, one, held, pts, checks: { square: square > 3, ramps: ramps <= 3, tri: tri > 3, dip: dip === 1, probe: probe.every(Boolean), moves: moves[0] === 0 && moves[1] > 0, gap: gap === 250, srJudge: srOk, g1Exact: exact.g1, g1Flips: !(flipped.minGap >= 0.5 - 1 / 60), g3: g3.join() === 'false,false,true', runOne: one.join() === '1,4', holdCommit: held.join() === '5,6.3,7.9', pointsStarts: pts.join() === 'points 0.8,points 1.9' } }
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
// S1.6 (T-OV-8HZ, N2): overlay-8hz = this stage + the camera overlay, look OV_LOOK with a white backdrop (the worst
// case for any later tuning) and KeyC through the keyboard every SWAP_MS for JUMP_S. PASS: rule (a) on the stage sum.
// overlay-8hz-off (design rev 3, rerun rule 3): the same with person 'off', so the white shows on 64 % of the stage at
// k = 1 (the full picture now hides it at every k).
const EXPOSURE = [0.25, 4] // the finish's whole range (finish.ts EXPOSURE): 0.5 vs 4 is only .30 apart
const SWAP_MS = 125
const JUMP_S = 10
const OV_LOOK = 'window'
const WHITE = { backdrop: [1, 1, 1, 1] }
// --control: base-8hz's gate is the finish's light slew (finish.ts slew(), ×/÷ KNOBS.LIGHT_X per s), not WCAG (that
// caps ⚡ onsets): at Infinity each value lands in one frame, the scene limiter's per-frame step alone lets 8 Hz
// through. overlay-8hz's is I-OV1: RAMP and GAP near 0, so each press lands in a frame or two.
const BASE_MUTANT = ['/src/vs3/chain.ts', 'LIGHT_X: 4,', 'LIGHT_X: Infinity,']
const OV_MUTANT = ['/src/camera/overlay.ts', 'RAMP = .2, GAP = .5', 'RAMP = .001, GAP = .001'] // the served text: Vite's transform prints 0.2 as .2
// S4.1 (plan_reaction_hotkeys _m): the reaction rows on this stage. A REACT row = the keys it presses (presses(): each key
// every `ms`, from `offset`) and its --control's mutant: the reactions on RAMP and GAP near 0 (I-RK1's two knobs, RX_MUTANT,
// the served text as OV_MUTANT's), or for the sum the overlay on its private gate (it reads its own `started`: I-LG1 rule 1
// gone). `report`: no judge. Meter L = the stage luma (ruleA); meter G = the runs' starts and the vs2 mix (g1–g3), and
// `reached`: ≥ 1 start per 1 s, and in the sum each feature ≥ 1 per 2 s (design _response_i:24). A --control is judged on
// meter G alone (gCaught); meter L is reported (design _response_i:26, _f:23).
const RX_MUTANT = ['/src/reactions.ts', 'RAMP = .2, GAP = .5', 'RAMP = .001, GAP = .001']
const REACT = {
  'react-8hz': { keys: [{ key: 'Digit1', ms: SWAP_MS }], mutant: RX_MUTANT },
  // KeyC and Digit1 every 250 ms, 125 ms apart: 8 presses a second (design _response_f:15)
  'react-8hz-sum': { keys: [{ key: 'KeyC', ms: 250 }, { key: 'Digit1', ms: 250, offset: 125 }], mutant: ['/src/camera/overlay.ts', 't - gate.last >= GAP', 't - started >= GAP'] },
  'react-4pad': { keys: ['Digit1', 'Digit2', 'Digit3', 'Digit4'].map((key) => ({ key, ms: SWAP_MS })), report: true }, // the four in one slot
}
/** A row's `g`: meter G's starts as [s from the first sample (a start before it: negative), who], and its numbers. */
const gJson = (starts, g, t0) => ({ starts: starts.map((x) => [r4(x.t - t0), x.who]), minGap: g.minGap, g1: g.g1, g2: g.g2, g3: g.g3, perS: g.perS })
async function base8hz({ page, port, mjpeg, control, dir }, overlay = null, react = null) { // overlay: OV_LOOK's patch, null = off; react: a REACT row, null = none
  const served = control && (await mutant(page, ...(react?.mutant ?? (overlay ? OV_MUTANT : BASE_MUTANT))))
  if (overlay) await overlayOn(page, port, OV_LOOK, overlay)
  else await open(page, port)
  const replaced = served ? served() : 0
  await loadTrack(page, WAV)
  const { label, fake } = await camera(page, mjpeg) // the portal shows the person: overlay-8hz's stage, less the overlay
  await hold(page, SCENE)
  if (overlay) await page.waitForFunction(() => __run.overlay.camOverlayDrawn(), null, { timeout: 15_000 }).catch(() => {
    throw blocked('overlay-8hz: no plate on stage in 15 s')
  })
  const pad = react?.keys ?? (overlay && [{ key: 'KeyC', ms: SWAP_MS }])
  const [xs, sets, seen, keys] = await Promise.all([sample(page, JUMP_S), jump(page, 'exposure', ...EXPOSURE, SWAP_MS, JUMP_S), flashes(page, JUMP_S), pad && presses(page, pad, JUMP_S)])
  const renderer = await page.evaluate(() => __run.caps.renderer)
  const max = maxSteps(xs)
  const [t0, t1] = [xs[0].t, xs.at(-1).t]
  const fl = seen.filter((t) => t >= t0 && t <= t1)
  const ramps = xs.slice(1).filter((x, i) => x.on !== xs[i].on).length // I-OV1: every ramp is whole, so one slot flip each
  const starts = overlay || react ? startsOf(xs, !!react) : []
  // meter G (S0.3, N1): the exact starts, no slot flips; a react row sees the vs2 mix too (g3)
  const g = gateMeter(starts, react ? xs.map(({ t, mix }) => ({ t, v: mix })) : [])
  const overlaySource = xs.some((x) => Number.isFinite(x.s)) ? 'started' : null // N1: the overlay's own `started`, read in the samples
  const reached = g.perS.total >= 1 && (!overlay || (g.perS.overlay >= 0.5 && g.perS.react >= 0.5))
  const over = windows(xs).filter((x) => x.n > 3) // rule (a)'s failing windows
  // ramped: ≥ 1 ramp a second, so the presses reach the switch (else overlay-8hz passes on base-8hz alone)
  const judged = react
    ? react.report ? {} : control ? { gCaught: !g.g1 } : { ruleA: max <= 3, g1: g.g1, g2: g.g2, g3: g.g3, reached, ...(overlay ? { overlaySource: overlaySource === 'started' } : {}) }
    : { ...(overlay ? { ramped: ramps >= JUMP_S } : {}), ...(control ? { meterSees8Hz: max > 3 } : { ruleA: max <= 3 }), ...(overlay ? (control ? { gCaught: !g.g1 } : { g1: g.g1, g2: g.g2 }) : {}) }
  // The series beside the row's JSON, to read a failing window: [t (s from the first sample), luma, slot set 1/0]
  writeFileSync(join(dir, `samples${control ? '.control' : ''}.json`), JSON.stringify(xs.map((x) => [r4(x.t - t0), r4(x.y), x.on ? 1 : 0])))
  return {
    ...(overlay ? { look: OV_LOOK, patch: overlay, ramps, rampsPerS: r4(ramps / (t1 - t0)), overlaySource } : {}),
    ...(overlay || react ? { keys, g: gJson(starts, g, t0) } : {}),
    over: { windows: over.length, first: over.slice(0, 10).map((x) => [r4(x.t - t0), x.n]) }, // [start, s from the first sample; steps]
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
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, ...judged },
  }
}

// S0.3 (T-PIN1): overlay off = today's stage, as pixels. Each entry's scene is built afresh (a cut to NEUTRAL first:
// a cut to the scene on stage keeps its instance) on a fixed clock with the analysis Off (the scenes read the idle
// frame, every binding its stored value), so a scene that hashes alike in both passes of --capture is STABLE.
// Order: the camera opens for the last entry only; before it the portal shows nobody.
const NEUTRAL = 'builtin:calibration'
const PIN = [
  { id: 'builtin:tunnel' }, // a plain native
  { id: 'builtin:show-frame' }, // native/frame
  { id: SCENE }, // the HDR twin
  { id: 'builtin:milk-geiss-untitled', luma: true }, // a MilkDrop preset: mean luma only, its visualizer comes from a pool
  // (milkdrop/native.ts) with its last feedback and loads async (2 of 3 captures hashed it alike; luma .2347 or .2320)
  { id: 'builtin:vs3-ink', luma: true }, // a vs3 scene: mean luma only, 1 of 10 passes drew it otherwise (luma .0366 vs .0369)
  { id: 'builtin:toy-plasma' }, // a Shadertoy code
  { id: 'builtin:tunnel-beauty-6' }, // a Synesthesia port (syn/): Tunnel's next in the playlist (by name), so the fade below runs between two ids
  { id: 'builtin:tunnel', fade: true }, // → (the app's own keydown) from Tunnel into tunnel-beauty-6: mean luma only
  { id: 'builtin:dj-over-tunnel', camera: true }, // the fake camera: its frames and mask run on the wall clock, so mean luma only
]
const pinKey = (e) => (e.fade ? `fade:${e.id}` : e.id)
const PIN_FRAMES = 120 // the scene's frames; the hash is the last one's (the lost pin's frame 120)
const FADE_AT = 30 // the fade entry's → key, this many frames in; the fade then runs 2 s (director fallbackTransition)
const PIN_LUMA = 0.01 // a luma-only entry's tolerance (plan _b, plan_gpu_engine :329)
const PIN_BASE = join(OUT, 'pin.base.json')
// --control (E2): one constant of a STABLE entry's FS (native/tunnel's rings), so its hash must leave the base: exit 0
// when it does (the runner's --control rule), 1 when it holds the base's.
const PIN_MUTANT = { scene: 'builtin:tunnel', file: '/src/scenes/tunnel.ts', from: 'float rings = 0.55 + 0.45', to: 'float rings = 0.45 + 0.45' }

/** The pin's fixed clock, an init script (plan A1: no product change). Each rAF callback and performance.now() get a
 *  virtual ms: from __pinAt(ms) on, it steps 1000/60 once per real frame (null: the wall clock again). Math.random is
 *  seeded (mulberry32), again at each __pinAt (MilkDrop's rand(), the fade's transition pick); the quality is 60 full
 *  (no governor scale). */
function fixedClock() {
  const raf = requestAnimationFrame.bind(window)
  let v = null
  let real
  let seen // the real frame v last stepped on
  window.__pinAt = (ms) => {
    v = ms
    seen = real
    a = 0x2545f491 // each entry draws the same numbers
  }
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      real = t
      if (v !== null && t !== seen) [v, seen] = [v + 1000 / 60, t]
      cb(v ?? t)
    })
  const wall = performance.now.bind(performance)
  performance.now = () => v ?? wall() // the same clock: vs3's host times its draws by it, camera.ts's watchdog compares the two
  let a = 0x2545f491
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  localStorage.setItem('vjw.quality', '60-full')
}

/** One entry on the fixed clock, each step after the app's draw (sample()'s rule): the clock to `t0` s and a cut to
 *  NEUTRAL, then the cut to `id` (cutTo, the preset browser's path), so its first frame has dt 1/60 at t0 + 2/60. Then
 *  `frames` frames: the 64×36 mean luma of each, the SHA-256 of the last at full size. `fadeAt` ≥ 0: the → keydown then. */
const pinFrames = (page, args) =>
  page.evaluate(
    ({ id, t0, frames, fadeAt, neutral }) =>
      new Promise((done, fail) => {
        const stage = document.getElementById('stage')
        const g = new OffscreenCanvas(64, 36).getContext('2d')
        g.imageSmoothingQuality = 'high'
        const { app } = window.__run
        const out = { luma: 0 }
        let k = -2
        const step = () => {
          if (k === -2) {
            window.__pinAt(t0 * 1000)
            app.cutTo(neutral, '')
          } else if (k === -1) app.cutTo(id, '')
          else {
            g.drawImage(stage, 0, 0, 64, 36)
            const d = g.getImageData(0, 0, 64, 36).data
            for (let i = 0; i < d.length; i += 4) out.luma += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / (255 * 64 * 36 * frames)
            if (k === fadeAt) {
              out.to = app.director.peek()
              dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }))
            }
          }
          if (++k < frames) return requestAnimationFrame(loop)
          const c = new OffscreenCanvas(stage.width, stage.height).getContext('2d')
          c.drawImage(stage, 0, 0)
          out.size = [stage.width, stage.height]
          crypto.subtle.digest('SHA-256', c.getImageData(0, 0, stage.width, stage.height).data).then((h) => {
            out.hash = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
            done(out)
          }, fail)
        }
        const loop = () => {
          try {
            step()
          } catch (e) {
            fail(e) // else the evaluate waits for ever
          }
        }
        requestAnimationFrame(loop)
      }),
    { ...args, neutral: NEUTRAL },
  )

/** The camera entry, on the wall clock: the fake camera's frames and the person's mask come in real time, so mean luma
 *  only. The camera through the picker path, the scene held until the mask is in, then 2 s of luma. */
async function pinCamera(page, mjpeg, id) {
  await page.evaluate(() => window.__pinAt(null))
  if (!(await camera(page, mjpeg)).fake) throw blocked(`pin: no fake camera for ${id}`)
  await hold(page, id)
  await page.waitForFunction(() => __run.camera.cam.stats.area > 0, null, { timeout: 20_000 }).catch(() => {
    throw blocked(`pin: no person mask in 20 s on ${id}`)
  })
  await page.waitForTimeout(2000) // the mask's fade-in and the outline settle
  return { luma: mean(await sample(page, 2)) }
}

/** One pass over PIN in a fresh page: the app started, its compile-all done (store.compiling set, then cleared), the
 *  analysis Off, the stage held. */
async function pinPass(page, port, mjpeg) {
  await page.addInitScript(fixedClock)
  await open(page, port)
  await page.waitForFunction(() => __run.store.getSnapshot().compiling !== null, null, { timeout: 10_000 }).catch(() => {}) // done already
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  await page.evaluate(() => __run.app.settings.patch({ analyser: 'off' }))
  await hold(page, NEUTRAL)
  const out = []
  for (const [i, e] of PIN.entries()) {
    console.error(`pin: ${pinKey(e)}`)
    const r = e.camera
      ? await pinCamera(page, mjpeg, e.id)
      : await pinFrames(page, { id: e.id, t0: 1000 * (i + 1), frames: e.fade ? FADE_AT + 150 : PIN_FRAMES, fadeAt: e.fade ? FADE_AT : -1 })
    out.push({ key: pinKey(e), ...r, luma: r4(r.luma), ...(e.luma || e.fade || e.camera ? { hash: undefined, lumaOnly: true } : {}) })
  }
  return { renderer: await page.evaluate(() => __run.caps.renderer), entries: out }
}

/** --capture: two passes, each in its own Chrome (a second page in one Chrome drew the portal and vs3 otherwise, on
 *  each try); an entry hashed alike in both is STABLE (plan _b "Pin"). The base keeps the first pass's values. Else the
 *  compare: every STABLE entry's hash = the base's, every other entry's mean luma within PIN_LUMA of it (E2: PIN ≥ 8). */
async function pin({ page, newPage, port, mjpeg, control, capture, sha }) {
  const served = control && (await mutant(page, PIN_MUTANT.file, PIN_MUTANT.from, PIN_MUTANT.to))
  const a = await pinPass(page, port, mjpeg)
  const replaced = served ? served() : 0
  const ids = PIN.map(pinKey)
  if (capture) {
    await page.context().browser().close()
    const b = await pinPass(await newPage(), port, mjpeg)
    const entries = a.entries.map((e, i) => ({ ...e, stable: !e.lumaOnly && e.hash === b.entries[i].hash, luma2: b.entries[i].luma }))
    // A luma-only entry that moved more than PIN_LUMA between the passes would fail a compare on this same tree.
    const shaky = entries.filter((e) => !e.stable && Math.abs(e.luma - e.luma2) > PIN_LUMA).map((e) => e.key)
    const checks = { pinIds: ids.length >= 8, stableAny: entries.some((e) => e.stable), lumaRepeats: !shaky.length }
    if (Object.values(checks).every(Boolean)) writeFileSync(PIN_BASE, `${JSON.stringify({ sha, renderer: a.renderer, entries }, null, 1)}\n`)
    return { renderer: a.renderer, base: PIN_BASE, stable: entries.filter((e) => e.stable).length, entries, shaky, checks }
  }
  if (!existsSync(PIN_BASE)) throw blocked(`no ${PIN_BASE}: run pin --capture`)
  const base = JSON.parse(readFileSync(PIN_BASE, 'utf8'))
  if (base.renderer !== a.renderer) throw blocked(`pin: the base is from ${base.renderer}, this GPU is ${a.renderer}`)
  if (base.entries.map((e) => e.key).join() !== ids.join()) throw blocked('pin: the base holds another PIN list: run pin --capture')
  if (control && !base.entries.find((e) => e.key === PIN_MUTANT.scene)?.stable) throw blocked(`pin --control: ${PIN_MUTANT.scene} is not STABLE in the base`)
  const entries = a.entries.map((e, i) => {
    const b = base.entries[i]
    return { key: e.key, stable: b.stable, ok: b.stable ? e.hash === b.hash : Math.abs(e.luma - b.luma) <= PIN_LUMA, luma: e.luma, base: b.luma, hash: e.hash?.slice(0, 12) }
  })
  const failed = entries.filter((e) => !e.ok).map((e) => e.key)
  return {
    renderer: a.renderer,
    base: { sha: base.sha, file: PIN_BASE },
    mutant: control ? { scene: PIN_MUTANT.scene, file: PIN_MUTANT.file, replaced } : undefined,
    stable: entries.filter((e) => e.stable).length,
    entries,
    failed,
    checks: {
      pinIds: ids.length >= 8,
      ...(control ? { caught: !entries.find((e) => e.key === PIN_MUTANT.scene).ok } : { stableHashes: entries.every((e) => !e.stable || e.ok), luma: entries.every((e) => e.stable || e.ok) }),
    },
  }
}

// S1.6 (T-SURV1): the plate through scene changes. Look card with the probe backdrop over SURVIVE.from, a camera scene
// (its own mask user), no track (no drop flash on the probe). Once k = 1 has settled: a cut (the old scene's teardown
// comes the frame after), a fade (→, on time with no track: 2 s) and a prepare() that builds another camera scene
// ahead (the app frees it the next frame). Each frame after the app's draw, the probe share of the card's box. PASS: the
// probe in 100 % of the frames, and each change landed. --control: the overlay off one frame after the cut: must fail.
const SURVIVE = { from: 'builtin:dj-over-tunnel', cut: 'builtin:tunnel', prepare: 'builtin:dj-over-tunnel', fadeAt: 1, prepareAt: 3.5, end: 4.5 } // s from the cut
async function overlaySurvive({ page, port, mjpeg, control }) {
  await overlayOn(page, port, 'card', { backdrop: [1, 0, 1, 1] }) // #ff00ff: isProbe
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, SURVIVE.from)
  await page.waitForFunction(() => __run.overlay.camOverlayDrawn() && __run.camera.cam.stats.area > 0, null, { timeout: 20_000 }).catch(() => {
    throw blocked('overlay-survive: no plate or no person mask in 20 s')
  })
  await page.waitForTimeout(700) // k = 1 settles (GAP + RAMP)
  const r = await page.evaluate(
    async ({ S, control, src }) => {
      const isProbe = new Function(`return ${src}`)()
      const { prepare } = await import('/src/gl/live.ts')
      const { app, store, overlay } = window.__run
      const stage = document.getElementById('stage')
      const { x, y, size, aspect } = overlay.LOOKS.card.frame // the card's box: frame.ts, size of the stage's height, y up
      const [w, h] = [Math.round(size * aspect * stage.height), Math.round(size * stage.height)]
      const [x0, y0] = [Math.round(x * stage.width - w / 2), Math.round((1 - y) * stage.height - h / 2)]
      const g = new OffscreenCanvas(w, h).getContext('2d')
      const out = { frames: [], hosts: [__cam.hosts()], masks: [__cam.frames()] }
      let t0
      return new Promise((done, fail) => {
        const frame = (t) => {
          try {
            t0 ??= t
            const at = (t - t0) / 1000
            g.drawImage(stage, x0, y0, w, h, 0, 0, w, h)
            const d = g.getImageData(0, 0, w, h).data
            let n = 0
            for (let i = 0; i < d.length; i += 4) n += isProbe(d[i], d[i + 1], d[i + 2]) ? 1 : 0
            const i = out.frames.push({ t: at, share: n / (w * h), edited: store.getSnapshot().edited, users: __cam.users() }) - 1
            if (i === 0) app.cutTo(S.cut, '') // each change after this frame's read: the next frame shows it
            if (i === 1 && control) overlay.setCamOverlay(false)
            if (at >= S.fadeAt && !out.fadeTo) {
              out.fadeTo = app.director.peek()
              dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }))
            }
            if (at >= S.prepareAt && !out.prepared) {
              const before = __cam.users()
              prepare([store.getSnapshot().edited, app.director.peek(), S.prepare]) // the app's E2 keep + another scene
              out.prepared = [before, __cam.users()]
            }
            if (at < S.end) return requestAnimationFrame(frame)
            out.hosts.push(__cam.hosts())
            out.masks.push(__cam.frames())
            done(out)
          } catch (e) {
            fail(e) // else the evaluate waits for ever
          }
        }
        requestAnimationFrame(frame)
      })
    },
    { S: SURVIVE, control, src: String(isProbe) },
  )
  const renderer = await page.evaluate(() => __run.caps.renderer)
  const xs = r.frames
  const lost = xs.filter((f) => !(f.share > 0))
  return {
    renderer,
    label,
    look: 'card',
    scenes: { from: SURVIVE.from, cut: SURVIVE.cut, fadeTo: r.fadeTo, prepare: SURVIVE.prepare },
    frames: xs.length,
    probe: { min: r4(Math.min(...xs.map((f) => f.share))), mean: r4(xs.reduce((s, f) => s + f.share, 0) / xs.length), lost: lost.length, firstLost: lost[0] && r4(lost[0].t) },
    users: { min: Math.min(...xs.map((f) => f.users)), prepare: r.prepared }, // mask handles: the frames' least; around the prepare()
    hosts: r.hosts, // SegmentWorker constructions, before and after: equal = the worker lived through
    maskFrames: r.masks,
    frameMs: frameMs(xs),
    checks: {
      gpu: !!renderer && !SOFTWARE.test(renderer),
      fakeCamera: fake,
      cut: xs.some((f) => f.edited === SURVIVE.cut),
      fade: r.fadeTo !== SURVIVE.cut && xs.some((f) => f.edited === r.fadeTo),
      prepared: r.prepared[1] > r.prepared[0], // the other scene built afresh, with its mask users
      ...(control ? { probeLost: lost.length > 0 } : { probeEvery: !lost.length }),
    },
  }
}

// S2.4 rows: look card with the probe backdrop over SCENE, the fake camera live (card cuts the person: no picture, no plate).
const PROBE = { backdrop: [1, 0, 1, 1] } // #ff00ff: isProbe
const plateOn = (page, row) =>
  page.waitForFunction(() => __run.overlay.camOverlayDrawn(), null, { timeout: 15_000 }).then(
    () => page.waitForTimeout(700), // k = 1 settles (GAP + RAMP)
    () => {
      throw blocked(`${row}: no plate on stage in 15 s`)
    },
  )

// T-OV5d: no overlay on the editor screens. The meter first (E3's no-press run): G_READ s of reads with no key, each must
// hold the probe, else BLOCKED. Then KeyG (on a scene with no Shadertoy the editor cuts to a new draft, whose palette never
// reaches #ff00ff), and from G_WAIT s after the press G_READ s of reads. PASS: no probe pixel in any.
// --control (E3): the served overlay.ts never sees an editor screen, so the probe stays. Exit 0 = the control caught it
// (the runner's --control rule); a crash or a timeout exits 2 (BLOCKED), never 0.
const G_WAIT = 0.7 // s: GAP + RAMP, the longest a ramp down can wait and run
const G_READ = 1
const G_MUTANT = ['/src/camera/overlay.ts', 'editing: s.editor || s.shader', 'editing: false']
async function overlayG({ page, port, mjpeg, control }) {
  const served = control && (await mutant(page, ...G_MUTANT))
  await overlayOn(page, port, 'card', PROBE)
  const replaced = served ? served() : 0
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, SCENE)
  await plateOn(page, 'overlay-G')
  const before = await probes(page, G_READ)
  if (!before.every((x) => x > 0)) throw blocked(`overlay-G: no probe in a read with no key (${before.filter((x) => !(x > 0)).length} of ${before.length})`)
  const t0 = Date.now()
  await page.keyboard.press('KeyG')
  await page.waitForFunction(() => __run.store.getSnapshot().shader, null, { timeout: 2000 }).catch(() => {
    throw blocked('overlay-G: G opened no shader editor')
  })
  await page.waitForTimeout(Math.max(0, t0 + G_WAIT * 1000 - Date.now()))
  const after = await probes(page, G_READ)
  const { renderer, edited } = await page.evaluate(() => ({ renderer: __run.caps.renderer, edited: __run.store.getSnapshot().edited }))
  const seen = after.filter((x) => x > 0)
  return {
    renderer,
    label,
    look: 'card',
    scene: SCENE,
    onG: edited, // the scene the editor shows
    mutant: replaced,
    before: { reads: before.length, min: r4(Math.min(...before)) }, // probe share of the stage, no key
    after: { reads: after.length, withProbe: seen.length, max: r4(Math.max(0, ...after)) }, // from G_WAIT after G
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, ...(control ? { probeStays: seen.length > 0 } : { noProbe: !seen.length }) },
  }
}

// T-CTX1: a lost context reloads the page (app.ts's webglcontextlost handler); the overlay is back on, in its look, from
// vjw.camOverlay / vjw.camLook, which the app's own setters wrote here. The probe goes into the served overlay.ts (no tree
// change), so the reloaded page draws it from its first frame. The reloaded app reopens the saved camera at Start (camera.ts
// decision 7); headless Chrome runs the audio context at load, so Start needs no click here. PASS: a new document, the
// overlay on in card, and a read with the probe and the slot set within BACK_S of the reload's navigation start.
// overlay-ctx-points (S6.1, coverage G10): the same with vjw.camPoints '1' and the points claimed, served before the loss
// (cam.hands / cam.face live); + the switch still on after the reload.
const PROBE_CARD = ['/src/camera/overlay.ts', 'export const RAMP', `Object.assign(LOOKS.card, ${JSON.stringify(PROBE)});\nexport const RAMP`]
const BACK_S = 2
async function overlayCtx({ page, port, mjpeg }, points = false) {
  const served = await mutant(page, ...PROBE_CARD)
  if (points) await page.addInitScript(() => localStorage.setItem('vjw.camPoints', '1'))
  await open(page, port)
  served()
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, SCENE)
  if (points) await claim(page, true)
  if (points && !(await until(page, () => __run.camera.camPts.ts.length > 0, null, FIRST_MS))) throw blocked('overlay-ctx-points: no points served')
  await page.evaluate(() => {
    __run.overlay.setCamLook('card')
    __run.overlay.setCamOverlay(true)
  })
  await plateOn(page, 'overlay-ctx')
  const before = await probeShare(page)
  if (!(before > 0)) throw blocked('overlay-ctx: no probe on the plate before the loss')
  const load = page.waitForEvent('load', { timeout: 30_000 }).then(
    () => true,
    () => false,
  )
  const ext = await page.evaluate(() => {
    window.__old = 1 // gone in a new document
    const x = document.getElementById('stage').getContext('webgl2').getExtension('WEBGL_lose_context')
    x?.loseContext()
    return !!x
  })
  if (!ext) throw blocked('overlay-ctx: no WEBGL_lose_context')
  const reloaded = (await load) && (await page.evaluate(() => window.__old === undefined))
  if (reloaded) await ready(page) // the app's modules again, then Start
  const readsFrom = reloaded ? await page.evaluate(() => performance.now()) : null // ms from the reload's navigation start
  let backAt = null // the same clock: the first read with the plate, so an upper bound
  for (const t0 = Date.now(); reloaded && backAt === null && Date.now() - t0 < 10_000; ) {
    if ((await probeShare(page)) > 0 && (await page.evaluate(() => __run.overlay.camOverlayDrawn()))) backAt = await page.evaluate(() => performance.now())
  }
  const after = reloaded ? await page.evaluate(() => ({ renderer: __run.caps.renderer, on: __run.store.getSnapshot().camOverlay, look: __run.store.getSnapshot().camLook, pts: __run.store.getSnapshot().camPoints })) : {}
  return {
    renderer: after.renderer,
    label,
    scene: SCENE,
    before: r4(before),
    reloaded,
    store: { camOverlay: after.on, camLook: after.look, camPoints: after.pts },
    readsFrom: readsFrom && Math.round(readsFrom),
    backAt: backAt && Math.round(backAt),
    checks: { gpu: !!after.renderer && !SOFTWARE.test(after.renderer), fakeCamera: fake, reloaded, on: after.on === true, look: after.look === 'card', back: backAt !== null && backAt <= BACK_S * 1000, ...(points ? { points: after.pts === true } : {}) },
  }
}

// T-FAIL1b (M4): a failed link (C7) leaves today's stage. The served overlay.ts carries a broken FS (never in the tree), so
// program() answers null at import. SCENE with the fake camera and the overlay off: its luma must move in every second of
// FAIL_S, else BLOCKED (a still scene can't show a stalled stage). Then the overlay on through the app's setters, look card
// with the probe. PASS: over FAIL_S the luma moves in every second, no read holds the probe, the slot is never set.
const FAIL_S = 2
const FAIL_MUTANT = ['/src/camera/overlay.ts', 'outColor = vec4(mix(', 'outColor = vec4(mixx(']
async function overlayFail({ page, port, mjpeg }) {
  const served = await mutant(page, ...FAIL_MUTANT)
  await open(page, port)
  const replaced = served()
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, SCENE)
  const off = await sample(page, FAIL_S)
  if (!(movesPerS(off) >= 1)) throw blocked(`overlay-fail: ${SCENE}'s luma is still with the overlay off (M4)`)
  await page.evaluate((patch) => {
    Object.assign(__run.overlay.LOOKS.card, patch)
    __run.overlay.setCamLook('card')
    __run.overlay.setCamOverlay(true)
  }, PROBE)
  const [xs, shares] = await Promise.all([sample(page, FAIL_S), probes(page, FAIL_S)])
  const renderer = await page.evaluate(() => __run.caps.renderer)
  return {
    renderer,
    label,
    look: 'card',
    scene: SCENE,
    mutant: replaced,
    off: { frames: off.length, movesPerS: movesPerS(off) },
    on: { frames: xs.length, movesPerS: movesPerS(xs), slotSet: xs.filter((x) => x.on).length, probeReads: shares.length, probeMax: r4(Math.max(0, ...shares)) },
    frameMs: frameMs(xs),
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, moves: movesPerS(xs) >= 1, noProbe: shares.every((x) => x === 0), noSlot: xs.every((x) => !x.on) },
  }
}

// T-OV5b: the AI's still never holds the plate (_response_f §R3 layer 2). Look card with the probe, the fake camera live,
// SCENE; G cuts it to a new draft (its palette never reaches the probe, S2.4). G closed, then opened again (no cut now) in
// the frame the plate's ramp up starts back: I-OV1 holds the plate at k = 1 from RAMP to GAP after that start, G open, and
// isProbe sees the plate only at k ≈ 1. ASK_AT after that frame the page POSTs `still` to the dev server's /__ai/call,
// then scene.get and a scene.put of the draft, which answers with a still. The meter: the still asked with the plate on
// and inside k = 1, else BLOCKED. PASS: no probe pixel in either PNG (beside the row's JSON).
// --control (E1): the served Shader.tsx copies in the next frame, without whenOverlayOff: its still must hold the probe.
// Exit 0 = the control caught it (the runner's --control rule).
const ASK_AT = 300 // ms after the frame the ramp up starts: k = 1 from ≈ 200 to 500 ms
const ASK_BY = 450 // ms: the latest ask whose copy still lands at k = 1
const STILL_MUTANT = ['/src/editor/Shader.tsx', 'whenOverlayOff(camOverlayDrawn, requestAnimationFrame, ', 'requestAnimationFrame(']
async function overlayStillAi({ page, port, mjpeg, control, dir }) {
  const served = control && (await mutant(page, ...STILL_MUTANT))
  await overlayOn(page, port, 'card', PROBE)
  const replaced = served ? served() : 0
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, SCENE)
  await plateOn(page, 'overlay-still-ai')
  await page.keyboard.press('KeyG')
  await page.waitForFunction((from) => __run.store.getSnapshot().edited !== from && !__run.overlay.camOverlayDrawn(), SCENE, { timeout: 5000 }).catch(() => {
    throw blocked('overlay-still-ai: G cut to no draft, or the plate stayed on')
  })
  await page.waitForTimeout(500) // the draft compiles, GAP passes
  const r = await page.evaluate(
    async ({ askAt, src }) => {
      const isProbe = new Function(`return ${src}`)()
      const { overlay, store } = window.__run
      const call = (b) => fetch('/__ai/call', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((x) => x.json())
      const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code })) // the app's own keydown handler
      const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
      key('Escape')
      const t0 = await new Promise((done) => {
        const f = (t) => (overlay.camOverlayDrawn() ? (key('KeyG'), done(t)) : requestAnimationFrame(f))
        requestAnimationFrame(f)
      })
      const out = { draft: store.getSnapshot().edited, offAt: null }
      const watch = (t) => (overlay.camOverlayDrawn() ? requestAnimationFrame(watch) : (out.offAt = t - t0))
      requestAnimationFrame(watch)
      while (out.reg === undefined && performance.now() - t0 < 3000) {
        if ((await call({ what: 'state' })).ok) out.reg = performance.now() - t0
        else await sleep(10)
      }
      await sleep(t0 + askAt - performance.now())
      ;[out.asked, out.drawn] = [performance.now() - t0, overlay.camOverlayDrawn()]
      const still = await call({ what: 'still' })
      out.stillAt = performance.now() - t0
      const get = await call({ what: 'scene.get' })
      const put = await call({ what: 'scene.put', scene: get.scene, base: get.rev })
      const px = async ({ ok, png, error }) => {
        if (typeof png !== 'string') return { ok, error }
        const b = await createImageBitmap(await (await fetch(png)).blob())
        const g = new OffscreenCanvas(b.width, b.height).getContext('2d')
        g.drawImage(b, 0, 0)
        const d = g.getImageData(0, 0, b.width, b.height).data
        let probe = 0
        for (let i = 0; i < d.length; i += 4) probe += isProbe(d[i], d[i + 1], d[i + 2]) ? 1 : 0
        return { ok, w: b.width, h: b.height, probe, png }
      }
      return { ...out, still: await px(still), put: { ...(await px(put)), warnings: put.warnings?.length, error: put.error } }
    },
    { askAt: ASK_AT, src: String(isProbe) },
  )
  const renderer = await page.evaluate(() => __run.caps.renderer)
  for (const k of ['still', 'put']) {
    if (r[k].png) writeFileSync(join(dir, `${k}${control ? '.control' : ''}.png`), Buffer.from(r[k].png.split(',')[1], 'base64'))
    delete r[k].png
  }
  const ms = (x) => x && Math.round(x)
  const timing = { reg: ms(r.reg), asked: ms(r.asked), offAt: ms(r.offAt), stillAt: ms(r.stillAt) } // ms after the ramp-up frame
  if (!r.drawn || !(r.asked <= ASK_BY)) throw blocked(`overlay-still-ai: the still was asked ${timing.asked} ms after the ramp up (plate ${r.drawn ? 'on' : 'off'}), not inside k = 1 (≤ ${ASK_BY} ms)`)
  const pngs = !!r.still.w && !!r.put.w
  return {
    renderer,
    label,
    look: 'card',
    scene: SCENE,
    draft: r.draft,
    mutant: replaced,
    timing,
    still: r.still,
    put: r.put,
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, pngs, ...(control ? { probeInStill: r.still.probe > 0 } : { noProbe: !r.still.probe && !r.put.probe }) },
  }
}

// T-REC1: the recording holds the plate (REC = the stage's captureStream, recorder.ts). Look card with the probe over
// SCENE, no track. M12 first: the card patched flat (no person; the frame and line of `cutout`: the whole stage, no line),
// PRE_S s through the app's REC path, decoded in the page: each pixel within 8 per channel of #ff00ff (isProbe's
// tolerance), else BLOCKED with the error (never a wider rule). Then the card back, the fake camera live and the mask in,
// REC_S s the same way. PASS: ≥ 20 frames decoded, ≥ 90 % of them hold a probe pixel. --control: the second take with the
// overlay off: 0 % of its frames hold one.
const REC_S = 5
const PRE_S = 1
const REC_MIN = 20 // frames
/** `seconds` of the stage through the app's REC path (KeyR twice: recorder.ts, its download), decoded in the page as it
 *  plays: per frame (requestVideoFrameCallback), the probe pixels' share and the largest distance from #ff00ff per channel. */
async function rec(page, seconds) {
  const file = page.waitForEvent('download', { timeout: 30_000 })
  await page.keyboard.press('KeyR')
  await page.waitForTimeout(seconds * 1000)
  await page.keyboard.press('KeyR')
  const dl = await file
  const name = dl.suggestedFilename()
  await page.route(`**/__runner/${name}`, async (r) => r.fulfill({ path: await dl.path(), contentType: name.endsWith('.mp4') ? 'video/mp4' : 'video/webm' }))
  return page.evaluate(
    async ({ name, src }) => {
      const isProbe = new Function(`return ${src}`)()
      const blob = await (await fetch(`/__runner/${name}`)).blob()
      const v = Object.assign(document.createElement('video'), { muted: true, src: URL.createObjectURL(blob) })
      v.style.cssText = 'position:fixed;left:0;top:0;width:64px' // in the page, so its frames are presented
      document.body.append(v)
      const frames = []
      await new Promise((done, fail) => {
        const t = setTimeout(() => fail(new Error(`video: no end in 30 s (${frames.length} frames)`)), 30_000)
        v.onended = () => (clearTimeout(t), done())
        v.onerror = () => (clearTimeout(t), fail(new Error(`video: ${v.error?.message}`)))
        const frame = () => {
          const [w, h] = [v.videoWidth, v.videoHeight]
          const g = new OffscreenCanvas(w, h).getContext('2d')
          g.drawImage(v, 0, 0)
          const d = g.getImageData(0, 0, w, h).data
          let [n, r, gr, b] = [0, 0, 0, 0]
          for (let i = 0; i < d.length; i += 4) {
            n += isProbe(d[i], d[i + 1], d[i + 2]) ? 1 : 0
            r = Math.max(r, 255 - d[i])
            gr = Math.max(gr, d[i + 1])
            b = Math.max(b, 255 - d[i + 2])
          }
          frames.push({ share: n / (w * h), err: [r, gr, b] })
          v.requestVideoFrameCallback(frame)
        }
        v.requestVideoFrameCallback(frame)
        v.play().catch(fail)
      })
      v.remove()
      URL.revokeObjectURL(v.src)
      return { name, type: blob.type, bytes: blob.size, size: [v.videoWidth, v.videoHeight], frames }
    },
    { name, src: String(isProbe) },
  )
}
async function overlayRec({ page, port, mjpeg, control }) {
  await overlayOn(page, port, 'card', PROBE)
  const card = await page.evaluate(() => {
    const { card, cutout } = __run.overlay.LOOKS
    const was = structuredClone(card)
    Object.assign(card, { person: 'off', frame: cutout.frame, line: cutout.line })
    return was
  })
  await hold(page, SCENE)
  await plateOn(page, 'overlay-rec')
  const pre = await rec(page, PRE_S)
  const err = [0, 1, 2].map((c) => Math.max(...pre.frames.map((f) => f.err[c])))
  if (!pre.frames.length || Math.max(...err) > 8) throw blocked(`overlay-rec (M12): a flat #ff00ff take (${pre.frames.length} frames, ${pre.type}) decodes up to ${err.join(' / ')} off per channel (r / g / b), over isProbe's 8`)
  const { label, fake } = await camera(page, mjpeg)
  const restored = await page.evaluate((was) => {
    Object.assign(__run.overlay.LOOKS.card, was)
    return performance.now()
  }, card)
  // The first mask can arrive while the shared light gate still holds the restored plate dark.
  const first = await page.waitForFunction((start) => {
    const s = __run.overlay.frameStatus()
    if (__run.camera.cam.stats.area > 0 && s.maskReady && s.pairId === s.rgbId && __run.overlay.camOverlayDrawn()) {
      return { msFromRestore: performance.now() - start, k: s.k, pairId: s.pairId }
    }
  }, restored, { timeout: 20_000 }).catch(() => {
    throw blocked('overlay-rec: no safe masked plate in 20 s')
  })
  const firstDraw = await first.jsonValue()
  await plateOn(page, 'overlay-rec')
  if (control) {
    await page.evaluate(() => __run.overlay.setCamOverlay(false))
    await page.waitForFunction(() => !__run.overlay.camOverlayDrawn(), null, { timeout: 5000 })
  }
  const drawn = await page.evaluate(() => __run.overlay.camOverlayDrawn())
  const take = await rec(page, REC_S)
  const renderer = await page.evaluate(() => __run.caps.renderer)
  const xs = take.frames
  const held = xs.filter((f) => f.share > 0).length
  return {
    renderer,
    label,
    look: 'card',
    scene: SCENE,
    m12: { frames: pre.frames.length, type: pre.type, size: pre.size, err }, // the flat take: max distance per channel
    firstDraw,
    take: { name: take.name, type: take.type, bytes: take.bytes, size: take.size, frames: xs.length, held, heldShare: r4(held / (xs.length || 1)), share: { min: r4(Math.min(...xs.map((f) => f.share))), mean: r4(xs.reduce((s, f) => s + f.share, 0) / (xs.length || 1)) } },
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, slot: drawn === !control, frames: xs.length >= REC_MIN, ...(control ? { noProbe: held === 0 } : { held: held >= 0.9 * xs.length }) },
  }
}

// S3.1 rows: the looks by pixel over STILL, a built-in whose stage is constant at silence (no track). M3: two full stills
// 1 s apart, overlay off, must be byte-equal and hold no probe pixel, else BLOCKED. Quality 60-full (pin's): no governor
// step rescales the stage between two stills.
const STILL = 'builtin:equirectangular' // a test tile on a sphere, black and white: syn_Media is not wired (fx/syn.ts)
const EDGE = 2 // px: T-VIS2's tolerance per edge, T-VIS1's margin

/** The frame's box from a look's numbers: px, image rows (y down), not clipped. frame.ts's FRAME_SDF and frameUniforms
 *  rewritten, so the check does not reuse the code it checks: a shape = its vertices ⊕ a disc of radius r (box: 4
 *  corners, rounded; circle: the centre, r = size/2; polygon: n vertices at size/2, an edge at the bottom), turned by
 *  `rotation` (deg, ccw). Self-contained: the page runs its source. */
function frameBox({ shape, sides, round, size, aspect, x, y, rotation }, W, H) {
  const h = size / 2
  const w = shape < 2 ? h * aspect : h
  const r = shape === 1 ? round * Math.min(w, h) : shape === 2 ? h : 0
  const n = shape === 3 ? 6 : Math.min(12, Math.max(3, Math.round(sides)))
  const at = (k) => -Math.PI / 2 + (Math.PI / n) * (2 * k + 1)
  const vs = shape < 2 ? [[w - r, h - r], [r - w, h - r], [w - r, r - h], [r - w, r - h]] : shape === 2 ? [[0, 0]] : Array.from({ length: n }, (_, k) => [h * Math.cos(at(k)), h * Math.sin(at(k))])
  const [c, s] = [Math.cos((rotation * Math.PI) / 180), Math.sin((rotation * Math.PI) / 180)]
  const xs = vs.map(([u, v]) => x * W + (c * u - s * v) * H)
  const ys = vs.map(([u, v]) => (1 - y) * H - (s * u + c * v) * H)
  return { x0: Math.min(...xs) - r * H, x1: Math.max(...xs) + r * H, y0: Math.min(...ys) - r * H, y1: Math.max(...ys) + r * H }
}

/** The stage's full still into the page's window.__stills[name], after the app's draw (sample()'s rule). */
const grab = (page, name) =>
  page.evaluate(
    (name) =>
      new Promise((done) =>
        requestAnimationFrame(() => {
          const s = document.getElementById('stage')
          const g = new OffscreenCanvas(s.width, s.height).getContext('2d')
          g.drawImage(s, 0, 0)
          ;(window.__stills ??= {})[name] = g.getImageData(0, 0, s.width, s.height)
          done()
        }),
      ),
    name,
  )

/** The page's still `name` 640 px wide, each [colour, rect] (px, image rows) outlined, as a PNG into `file`. */
async function png(page, name, rects, file) {
  const b64 = await page.evaluate(
    async ({ name, rects }) => {
      const im = __stills[name]
      const k = 640 / im.width
      const c = new OffscreenCanvas(640, Math.round(im.height * k))
      const g = c.getContext('2d')
      g.drawImage(await createImageBitmap(im), 0, 0, c.width, c.height)
      for (const [colour, r] of rects) {
        g.strokeStyle = colour
        g.strokeRect(r.x0 * k, r.y0 * k, (r.x1 - r.x0) * k, (r.y1 - r.y0) * k)
      }
      let s = ''
      for (const b of new Uint8Array(await (await c.convertToBlob()).arrayBuffer())) s += String.fromCharCode(b)
      return btoa(s)
    },
    { name, rects },
  )
  writeFileSync(file, Buffer.from(b64, 'base64'))
}

/** STILL held, overlay off, checked (M3): still `off` 1 s after the cut, `off2` 1 s later. */
async function stillScene(page, row) {
  await hold(page, STILL)
  await page.waitForTimeout(1000)
  await grab(page, 'off')
  await page.waitForTimeout(1000)
  await grab(page, 'off2')
  const r = await page.evaluate((src) => {
    const isProbe = new Function(`return ${src}`)()
    const [{ data: a, width, height }, { data: b }] = [__stills.off, __stills.off2]
    let [moved, probe] = [0, 0]
    for (let i = 0; i < a.length; i += 4) {
      moved += a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] ? 1 : 0
      probe += isProbe(a[i], a[i + 1], a[i + 2]) ? 1 : 0
    }
    return { moved, probe, stage: [width, height] }
  }, String(isProbe))
  if (r.moved || r.probe) throw blocked(`${row}: ${STILL} is not a still, probe-free stage at silence (${r.moved} px moved in 1 s, ${r.probe} probe px)`)
  return { scene: STILL, stage: r.stage }
}

// T-VIS2: each LOOKS row (read at run time) sits where its numbers say. The row is patched flat (backdrop #ff00ff, person
// off, line width 0: no line, no glow), so its plate is the shape alone; the expected box comes from its frame numbers
// (frameBox, clipped to the stage) before it goes on. On stage: the box of the probe pixels (side 'in'), or of the rest,
// the window ('out'). PASS: every edge within EDGE px. One PNG per row, the expected box in green.
// --control: the first row's frame.x + .05 after its box was computed: must fail; exit 0 (the runner's --control rule).
async function overlayRows({ page, port, control, dir }) {
  await page.addInitScript(() => localStorage.setItem('vjw.quality', '60-full'))
  await open(page, port)
  const still = await stillScene(page, 'overlay-rows')
  const names = await page.evaluate(() => Object.keys(__run.overlay.LOOKS))
  const rows = {}
  for (const [i, name] of names.entries()) {
    await page.evaluate(() => __run.overlay.setCamOverlay(false))
    await page.waitForFunction(() => !__run.overlay.camOverlayDrawn())
    const want = await page.evaluate(
      ({ name, shift, src }) => {
        const frameBox = new Function(`return ${src}`)()
        const { LOOKS, setCamLook, setCamOverlay } = __run.overlay
        const look = LOOKS[name]
        const s = document.getElementById('stage')
        const b = frameBox(look.frame, s.width, s.height)
        Object.assign(look, { backdrop: [1, 0, 1, 1], person: 'off', line: { ...look.line, width: 0 } })
        if (shift) look.frame.x += 0.05
        setCamLook(name)
        setCamOverlay(true)
        return { side: look.side, x0: Math.max(0, b.x0), y0: Math.max(0, b.y0), x1: Math.min(s.width, b.x1), y1: Math.min(s.height, b.y1) }
      },
      { name, shift: control && i === 0, src: String(frameBox) },
    )
    await plateOn(page, 'overlay-rows')
    await grab(page, name)
    const got = await page.evaluate(
      ({ name, side, src }) => {
        const isProbe = new Function(`return ${src}`)()
        const { data: d, width: W, height: H } = __stills[name]
        let [x0, y0, x1, y1] = [W, H, -1, -1]
        for (let j = 0; j < H; j++)
          for (let i = 0; i < W; i++) {
            const k = 4 * (j * W + i)
            if (isProbe(d[k], d[k + 1], d[k + 2]) === (side === 'in')) [x0, y0, x1, y1] = [Math.min(x0, i), Math.min(y0, j), Math.max(x1, i + 1), Math.max(y1, j + 1)]
          }
        return x1 < 0 ? null : { x0, y0, x1, y1 }
      },
      { name, side: want.side, src: String(isProbe) },
    )
    const off = got ? Math.max(...['x0', 'y0', 'x1', 'y1'].map((e) => Math.abs(got[e] - want[e]))) : Infinity
    await png(page, name, [['#0f0', want]], join(dir, `${name}${control ? '.control' : ''}.png`))
    rows[name] = { side: want.side, want: Object.fromEntries(['x0', 'y0', 'x1', 'y1'].map((e) => [e, r4(want[e])])), got, off: r4(off), ok: off <= EDGE }
  }
  const renderer = await page.evaluate(() => __run.caps.renderer)
  return {
    renderer,
    ...still,
    edge: EDGE,
    shifted: control ? names[0] : undefined,
    rows,
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), ...(control ? { caught: !rows[names[0]].ok } : { rows: names.every((n) => rows[n].ok) }) },
  }
}

// T-VIS1 (C9): no streak past the picture. Look card with popout (the person over the line, not clipped by the frame)
// over STILL, the fake camera live, the mask in. Lead (S3.1 finding): the row's patch (never LOOKS' text) sets the glow
// to 0, the line stays, and centres the card, so the picture's edges come on stage (none: BLOCKED) and a streak past one
// can show. Two regions may change, each + EDGE px: the picture's rectangle (camera uv in [0,1]², from plateUniforms at
// k = 1 as drawPlate calls it) and the line (the frame's box + half its width). PASS: 0 px differ from the overlay-off
// still outside both. --control: the real C9 regression, the served overlay.ts without the inside test (the picture's
// clamped edge rows and columns repeat past it): must be caught; exit 0 (the runner's --control rule).
const C9_MUTANT = ['/src/camera/overlay.ts', 'float(c == clamp(c, 0.0, 1.0));', '1.0;']
async function overlayStill({ page, port, mjpeg, control, dir }) {
  const served = control && (await mutant(page, ...C9_MUTANT))
  await page.addInitScript(() => localStorage.setItem('vjw.quality', '60-full'))
  await open(page, port)
  const replaced = served ? served() : 0
  const { label, fake } = await camera(page, mjpeg)
  const still = await stillScene(page, 'overlay-still')
  await page.evaluate(() => {
    const { LOOKS, setCamLook, setCamOverlay } = __run.overlay
    const { frame, line } = LOOKS.card
    Object.assign(LOOKS.card, { popout: true, frame: { ...frame, x: 0.5, y: 0.5 }, line: { ...line, glow: 0 } })
    setCamLook('card')
    setCamOverlay(true)
  })
  await plateOn(page, 'overlay-still')
  await page.waitForFunction(() => __run.camera.cam.stats.area > 0, null, { timeout: 20_000 }).catch(() => {
    throw blocked('overlay-still: no person mask in 20 s')
  })
  await page.waitForTimeout(2000) // the mask's fade-in (pinCamera's wait)
  await grab(page, 'on')
  const r = await page.evaluate(
    ({ edge, src }) => {
      const frameBox = new Function(`return ${src}`)()
      const { LOOKS, plateUniforms } = __run.overlay
      const { cam } = __run.camera
      const { line, frame } = LOOKS.card
      const { data: on, width: W, height: H } = __stills.on
      const off = __stills.off.data
      const { uXf } = plateUniforms(LOOKS.card, 1, { w: W, h: H }, { w: cam.w, h: cam.h, mirror: cam.xf[0] < 0 })
      const span = (a, b) => [-b / a, (1 - b) / a].sort((p, q) => p - q) // the frag coords with a·fc + b in [0, 1]
      const [[px0, px1], [py0, py1]] = [span(uXf[0], uXf[2]), span(uXf[1], uXf[3])]
      const onStage = [px0 > 0, py0 > 0, px1 < W, py1 < H].filter(Boolean).length // the picture's edges on the stage
      const pic = { x0: px0 - edge, x1: px1 + edge, y0: H - py1 - edge, y1: H - py0 + edge }
      const f = frameBox(frame, W, H)
      const m = (line.width / 2) * H + edge
      const lineBox = { x0: f.x0 - m, x1: f.x1 + m, y0: f.y0 - m, y1: f.y1 + m }
      const inside = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1
      let [diff, out] = [0, 0]
      const first = []
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const k = 4 * (j * W + i)
          if (on[k] === off[k] && on[k + 1] === off[k + 1] && on[k + 2] === off[k + 2]) continue
          diff++
          if (inside(pic, i + 0.5, j + 0.5) || inside(lineBox, i + 0.5, j + 0.5)) continue
          out++
          if (first.length < 5) first.push([i, j])
        }
      return { pic, line: lineBox, onStage, diff, out, first, area: cam.stats.area, mirror: cam.xf[0] < 0 }
    },
    { edge: EDGE, src: String(frameBox) },
  )
  if (!r.onStage) throw blocked('overlay-still: no edge of the picture on the stage, so no streak could show')
  await png(page, 'on', [['#0f0', r.pic], ['#ff0', r.line]], join(dir, `card-popout${control ? '.control' : ''}.png`))
  const renderer = await page.evaluate(() => __run.caps.renderer)
  const box = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, r4(v)]))
  return {
    renderer,
    label,
    look: 'card + popout, glow 0, centred',
    ...still,
    mutant: replaced,
    picture: box(r.pic), // px, image rows, + EDGE
    line: box(r.line), // px, image rows: the frame's box + half the line + EDGE
    edgesOnStage: r.onStage,
    mirror: r.mirror,
    maskArea: r4(r.area),
    diff: r.diff, // px that differ from the overlay-off still
    outside: r.out, // … outside both regions
    firstOutside: r.first, // [x, y] px, image rows
    checks: { gpu: !!renderer && !SOFTWARE.test(renderer), fakeCamera: fake, drawn: r.diff > 0, ...(control ? { streakCaught: r.out > 0 } : { noStreak: r.out === 0 }) },
  }
}

// S3.2 rows: the numbers, reported, never gated (no ms value passes or fails). A missing number: verdict UNKNOWN (exit 3).
const r2 = (x) => Math.round(x * 100) / 100
const loadAvg = () => r2(loadavg()[0]) // the 1-min load average: another lane may load the machine
/** p50 and p95 of ms samples (nearest rank), null without any. */
const p50p95 = (xs) => (xs.length ? { p50: r4(pct(xs, 0.5)), p95: r4(pct(xs, 0.95)), n: xs.length } : null)
/** BLOCKED on a software renderer (plan S3.2: exit 2); else the renderer string. */
async function hardware(page, row) {
  const renderer = await page.evaluate(() => __run.caps.renderer)
  if (!renderer || SOFTWARE.test(renderer)) throw blocked(`${row}: software renderer (${renderer})`)
  return renderer
}

// T-COST1 (_response_d §R4, C2): profile Light, look card off and on over COST_SCENES, COST_S s each arm, the track
// looping, the fake camera live (off: the picture uploads, no worker, no plate). COST_SCENES: the 3 heaviest non-camera
// built-ins by the engine's billed ms (gpuMs: the median of its last RING timer results), from a one-off scan on the M4
// (2026-12-16: every non-camera built-in, 1.5 s each with the track, Light; COST_PICK). Per arm, after COST_WARM s (on:
// once the plate is drawn and the mask is in): the governor reset (scale = Light's max, drops 0), then COST_S s. JSON
// per arm: late frames (governor.drops), the camera GL ms around tick's camera GL (__cam.gpuMs) and the plate pass's
// (__cam.plateMs), both p50 and p95, timed under ?camtimer (camera.ts), the scene's billed ms and the scale at the
// arm's end, and `load` (loadAvg).
const COST_SCENES = ['builtin:vs3-citadel', 'builtin:vs3-idol', 'builtin:vs3-pearl']
const COST_PICK = 'scan 2026-12-16 of 242 non-camera built-ins, billed ms: vs3-citadel 22.3, vs3-idol 20.9, vs3-pearl 20.5 (next vs3-spiral 19.8; median 1.5)'
const COST_S = 60
const COST_WARM = 3
async function overlayCost({ page, port, mjpeg }) {
  await open(page, port, '&camtimer')
  const renderer = await hardware(page, 'overlay-cost')
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  const profile = await page.evaluate(() => {
    if (__run.store.getSnapshot().profile !== 'light') __run.app.switchProfile()
    __run.overlay.setCamLook('card')
    return __run.store.getSnapshot().profile
  })
  await loadTrack(page, WAV)
  await page.evaluate(() => (__run.input.player.loop = true)) // the fixture is shorter than an arm
  const { label, fake } = await camera(page, mjpeg)
  const arms = []
  for (const id of COST_SCENES) {
    await hold(page, id)
    for (const on of [false, true]) {
      console.error(`overlay-cost: ${id}, card ${on ? 'on' : 'off'}`)
      await page.evaluate((on) => __run.overlay.setCamOverlay(on), on)
      if (on) {
        await plateOn(page, 'overlay-cost')
        await page.waitForFunction(() => __run.camera.cam.stats.area > 0, null, { timeout: 30_000 }).catch(() => {
          throw blocked('overlay-cost: no mask in 30 s')
        })
      }
      await page.waitForTimeout(COST_WARM * 1000)
      const a = await page.evaluate(
        async ({ id, wait }) => {
          const { app, store, overlay } = __run
          const engine = await import('/src/gl/engine.ts')
          __cam.gpuMs.length = __cam.plateMs.length = 0
          app.governor.reset()
          await new Promise((ok) => setTimeout(ok, wait))
          const held = store.getSnapshot().edited === id
          return { late: app.governor.drops, gpu: [...__cam.gpuMs], plate: [...__cam.plateMs], scale: app.governor.scale, billed: engine.gpuMs.get(id) ?? null, held, drawn: overlay.camOverlayDrawn() }
        },
        { id, wait: COST_S * 1000 },
      )
      arms.push({ scene: id, card: on, late: a.late, gpuMs: p50p95(a.gpu), plateMs: p50p95(a.plate), billedMs: a.billed === null ? null : r4(a.billed), scale: r4(a.scale), load: loadAvg(), held: a.held, drawn: a.drawn })
    }
  }
  await page.evaluate(() => __run.overlay.setCamOverlay(false))
  // off: no plate is drawn, so plateMs is no number there
  const unknown = arms.flatMap((a) => [['late', a.late], ['gpuMs', a.gpuMs], ...(a.card ? [['plateMs', a.plateMs]] : [])].filter(([, v]) => v === null || v === undefined).map(([k]) => `${a.scene} ${a.card ? 'on' : 'off'} ${k}`))
  return {
    renderer,
    label,
    profile,
    look: 'card',
    seconds: COST_S,
    pick: COST_PICK,
    arms,
    unknown,
    checks: { fakeCamera: fake, light: profile === 'light', held: arms.every((a) => a.held), drawn: arms.every((a) => a.drawn === a.card) },
  }
}

// T-G1 (_response_b C10, decides D7): look card over STILL (no camera layer: the overlay is the only mask user). G1 =
// the time from a KeyC press (overlay off → on) to the first frame whose mask mean (__cam.readMask, read in each frame
// after the app's draw) is ≥ half the settled mean (the median of the last G1_SETTLE s of G1_S s after the press).
// Three starts, each a KeyC press: cold (the page's first worker), after a visit to G (KeyC off and the worker gone,
// then G opened and closed by Esc), after the camera off and on (KeyC off and the worker gone, then Off and the fake
// camera again). The meter: each press finds no worker and a mask below half the settled mean, else BLOCKED.
const G1_S = 10
const G1_SETTLE = 2
/** KeyC (the overlay off), then the worker gone: camera.ts retires it once the plate is off and zeroes the mask. */
async function overlayOff(page) {
  await page.keyboard.press('KeyC')
  await page.waitForFunction(() => !__run.store.getSnapshot().camOverlay && !__run.overlay.camOverlayDrawn() && __run.camera.camMask.model === null, null, { timeout: 10_000 })
}
/** One start: the frame clock is set first, then KeyC (the overlay on). Its keydown time is t = 0 (the page's clock). */
async function g1(page, start) {
  if (await page.evaluate(() => __run.store.getSnapshot().camOverlay || __run.camera.camMask.model !== null)) throw blocked(`overlay-g1 ${start}: the overlay or a worker is on before the press`)
  await page.evaluate((end) => {
    window.__g1 = new Promise((done) => {
      const xs = []
      let t0 = null
      addEventListener('keydown', (e) => e.code === 'KeyC' && (t0 ??= performance.now()), { capture: true })
      const frame = () => {
        const t = performance.now()
        if (t0 !== null) {
          const { data } = __cam.readMask()
          let m = 0
          for (const v of data) m += v
          xs.push({ t: t - t0, m: m / (255 * data.length) })
          if (t - t0 >= end) return done(xs)
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
  }, G1_S * 1000)
  await page.keyboard.press('KeyC')
  const xs = await page.evaluate(() => window.__g1)
  const settled = pct(xs.filter((x) => x.t >= (G1_S - G1_SETTLE) * 1000).map((x) => x.m), 0.5)
  if (!(xs[0].m < settled / 2)) throw blocked(`overlay-g1 ${start}: the mask at the press (${r4(xs[0].m)}) is not below half the settled mean (${r4(settled)})`)
  const first = xs.find((x) => x.m >= settled / 2)
  return { start, ms: first ? Math.round(first.t) : null, settled: r4(settled), atPress: r4(xs[0].m), frames: xs.length }
}
async function overlayG1({ page, port, mjpeg }) {
  await open(page, port)
  const renderer = await hardware(page, 'overlay-g1')
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  await page.evaluate(() => __run.overlay.setCamLook('card'))
  const { label, fake } = await camera(page, mjpeg)
  await hold(page, STILL)
  const starts = [await g1(page, 'cold')]
  await overlayOff(page)
  await page.keyboard.press('KeyG')
  await page.waitForFunction(() => __run.store.getSnapshot().shader, null, { timeout: 5000 }).catch(() => {
    throw blocked('overlay-g1: G opened no shader editor')
  })
  await page.waitForTimeout(1000)
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))) // the app's own handler
  await page.waitForFunction(() => !__run.store.getSnapshot().shader)
  await hold(page, STILL) // G cut to a draft
  starts.push(await g1(page, 'after G'))
  await overlayOff(page)
  await page.evaluate(() => __run.camera.selectCamera('off'))
  await page.waitForFunction(() => !__run.camera.cam.live)
  const again = await camera(page, mjpeg)
  starts.push(await g1(page, 'after camera off and on'))
  await page.evaluate(() => __run.overlay.setCamOverlay(false))
  const [cold, afterG, afterCamera] = starts.map((s) => s.ms)
  return {
    renderer,
    label,
    look: 'card',
    scene: STILL,
    g1: { cold, afterG, afterCamera }, // ms
    starts,
    load: loadAvg(),
    unknown: starts.filter((s) => s.ms === null).map((s) => s.start),
    checks: { fakeCamera: fake && again.fake },
  }
}

// Tracking S0.1 (plan_camera_tracking _e; design _response_d §Row lane-pin): today's mask lane, pinned before camera.ts
// moves. The fake camera, SCENE held (the portal: a mask user), the host serving; then in order steady (ALIGN, D2),
// throw30 (K-1), cutAway (K-4, K-6), recycle (D2's make-before-break), dead (N-3; last: `dead` stays on every spawn).
// camStat.at = cam.tex uploads, camMask.ts = mask arrivals (page ms); fps = the stamps in a window ÷ its length. A fault
// reaches the next spawn only, so throw30 and dead cut AWAY and back. --capture: the five, then LANE_BASE (only when
// they pass). Plain: + nearBase (steady's mask and picture fps each within NEAR = ±15 % of the base's). --control:
// RETRY_MS 5000 → 100 in the served host.ts, then dead alone: exit 0 only when it fails (> 3 hosts).
const LANE_BASE = join(OUT, 'lane-pin.base.json')
const LANE_MUTANT = ['/src/camera/host.ts', 'RETRY_MS = 5e3', 'RETRY_MS = 100'] // the served text: Vite prints 5000 as 5e3
const AWAY = 'builtin:tunnel' // no mask user
const GAP_MS = 200
const NEAR = 0.15 // nearBase (lead 2026-12-16): one tree read 22.95–26.25 mask fps run to run; a mask every 2nd frame (≈ 12) still fails
const FIRST_MS = 15_000 // a host's first mask: INIT_MS (host.ts) + 5 s
/** fn(arg)'s truthy value once it holds (a page function, polled each frame); null after `ms`. */
const until = (page, fn, arg, ms) =>
  page.waitForFunction(fn, arg, { timeout: ms }).then(
    (h) => h.jsonValue(),
    (e) => {
      if (e.name !== 'TimeoutError') throw e
      return null
    },
  )
/** The lane now: page ms, hosts spawned, frames posted to a host. */
const lane = (page) => page.evaluate(() => ({ t: performance.now(), hosts: __cam.hosts(), frames: __run.camera.camMask.frames }))
/** camStat.at and camMask.ts in [a, b] (page ms). */
const stamps = (page, a, b) =>
  page.evaluate(([a, b]) => {
    const f = (xs) => xs.filter((t) => t >= a && t <= b)
    return { at: f(__run.camera.camStat.at), ts: f(__run.camera.camMask.ts) }
  }, [a, b])
/** A cut AWAY: the ms until camMask.model is null (the host retired), null after 5 s. */
async function away(page) {
  const { t } = await lane(page)
  await hold(page, AWAY)
  const t1 = await until(page, () => __run.camera.camMask.model === null && performance.now(), null, 5000)
  return t1 && r2(t1 - t)
}
/** The cut back to SCENE: __cam.hosts() once its host spawned, null after 5 s. */
async function back(page) {
  const { hosts } = await lane(page)
  await hold(page, SCENE)
  return until(page, (h) => __cam.hosts() > h && __cam.hosts(), hosts, 5000)
}
/** dead: `dead` from the cut back's host on; `more` = the hosts after it in 12 s, its respawns (N-3). */
async function dead(page) {
  await page.evaluate(() => (__run.camera.camHost.fault = 'dead'))
  await away(page)
  const h = await back(page)
  await page.waitForTimeout(12_000)
  return { more: h === null ? null : (await lane(page)).hosts - h }
}
async function lanePin({ page, port, mjpeg, control, capture, sha }) {
  if (!control && !capture && !existsSync(LANE_BASE)) throw blocked(`no ${LANE_BASE}: run lane-pin --capture`)
  const served = control && (await mutant(page, ...LANE_MUTANT))
  await open(page, port)
  const replaced = served ? served() : 0
  await page.waitForFunction(() => __run.store.getSnapshot().compiling !== null, null, { timeout: 10_000 }).catch(() => {}) // done already
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  const { label, fake } = await camera(page, mjpeg)
  if (!fake) throw blocked(`lane-pin: no fake camera (${label})`)
  await hold(page, SCENE)
  if (!(await until(page, () => __cam.users() > 0, null, 5000))) throw blocked(`lane-pin: __cam.users() = 0 on ${SCENE}`)
  if (!(await until(page, () => __run.camera.cam.stats.area > 0, null, 20_000))) throw blocked(`lane-pin: no person mask in 20 s on ${SCENE}`)
  await page.waitForTimeout(2000) // the first masks settle
  const renderer = await hardware(page, 'lane-pin')
  if (control) {
    const d = await dead(page)
    return { renderer, label, scene: SCENE, mutant: { file: LANE_MUTANT[0], replaced }, dead: d, checks: { caught: d.more > 3 } }
  }

  console.error('lane-pin: steady')
  const a = await lane(page)
  await page.waitForTimeout(20_000)
  const b = await lane(page)
  const s = await stamps(page, a.t, b.t)
  const sec = (b.t - a.t) / 1000
  const steady = { s: r2(sec), picFps: r2(s.at.length / sec), maskFps: r2(s.ts.length / sec), moreHosts: b.hosts - a.hosts, load: loadAvg() }

  console.error('lane-pin: throw30')
  await page.evaluate(() => (__run.camera.camHost.fault = 'throw@30'))
  await away(page)
  const h1 = await back(page)
  const err = await until(page, () => __run.camera.cam.error !== null && { t: performance.now(), e: __run.camera.cam.error }, null, FIRST_MS)
  const tHost = err && (await until(page, (h) => __cam.hosts() > h && performance.now(), h1, 5000))
  const tClear = err && (await until(page, (t) => __run.camera.cam.error === null && __run.camera.camMask.ts.at(-1) > t && performance.now(), err.t, FIRST_MS))
  const tReady = tClear && (await page.evaluate(() => __run.camera.camMask.readyAt)) // the respawned host's ready
  const at = tClear && (await stamps(page, err.t, tClear)).at
  const throw30 = {
    error: err?.e ?? null,
    respawnMs: tHost && r2(tHost - err.t),
    moreHosts: (await lane(page)).hosts - h1, // at the error's clear: the one respawn
    clearMs: tClear && r2(tClear - err.t),
    picGapMs: tClear && r2(maxGap(at, err.t, tReady)), // the raw path: the error → the new host's ready (no host ready)
    firstMaskGapMs: tClear && r2(maxGap(at, tReady, tClear)), // reported: ALIGN holds the image through the cold host's first inference
  }

  console.error('lane-pin: cutAway')
  await page.evaluate(() => (__run.camera.camHost.fault = ''))
  const nullMs = await away(page)
  const f0 = (await lane(page)).frames
  await page.waitForTimeout(1000)
  const { frames: f1, t: tb } = await lane(page)
  await hold(page, SCENE)
  const tFirst = await until(page, (t) => __run.camera.camMask.ts.at(-1) > t && performance.now(), tb, FIRST_MS)
  await page.waitForTimeout(2000)
  const cutAway = { nullMs, frames: [f0, f1], firstMaskMs: tFirst && r2(tFirst - tb), backFps: tFirst && (await stamps(page, tFirst, tFirst + 2000)).ts.length / 2 }

  console.error('lane-pin: recycle')
  const rc = await page.evaluate(async (ms) => {
    const { camHost, camMask } = __run.camera
    const [old, t0, n0] = [camHost.recycleMs, performance.now(), camMask.recycleCount]
    camHost.recycleMs = 3000
    await new Promise((ok) => setTimeout(ok, ms))
    camHost.recycleMs = old
    return { t0, t1: performance.now(), n: camMask.recycleCount - n0 }
  }, 10_000)
  const recycle = { recycles: rc.n, maskGapMs: r2(maxGap((await stamps(page, rc.t0, rc.t1)).ts, rc.t0, rc.t1)) }

  console.error('lane-pin: dead')
  const d = await dead(page)
  const checks = {
    steady: Math.abs(s.at.length - s.ts.length) / sec <= 1 && steady.moreHosts === 0,
    throw30: !!err && throw30.respawnMs !== null && throw30.respawnMs <= 1000 && throw30.moreHosts === 1 && tClear !== null && throw30.picGapMs <= GAP_MS,
    cutAway: nullMs !== null && nullMs <= 1000 && f1 === f0 && cutAway.backFps > 0,
    recycle: rc.n >= 2 && recycle.maskGapMs <= GAP_MS,
    dead: d.more >= 2 && d.more <= 3,
  }
  const out = { renderer, label, scene: SCENE, steady, throw30, cutAway, recycle, dead: d }
  if (capture) {
    if (Object.values(checks).every(Boolean)) writeFileSync(LANE_BASE, `${JSON.stringify({ sha, maskFps: steady.maskFps, picFps: steady.picFps }, null, 1)}\n`)
    return { ...out, base: LANE_BASE, checks }
  }
  const base = JSON.parse(readFileSync(LANE_BASE, 'utf8'))
  return { ...out, base, checks: { ...checks, nearBase: ['maskFps', 'picFps'].every((k) => Math.abs(steady[k] - base[k]) <= NEAR * base[k]) } }
}

// Tracking S3.4, S3.4b (plan_camera_tracking _j; design _response_d item 4, _response_j S-R0 / S-R1): rule S-R1 on the
// product lane. The tracking fixture, PTS_SCENE held (a mask user: ALIGN applies), profile Light, the governor's scale
// pinned (--pin, default .75: the stage cost stops moving between arms), the track looping (one audio regime in every
// arm). After PTS_WARM s, arms off → on → off → on → off in one page load, --arm s each (default PTS_ARM: one loop of the
// clip, so each arm sees every frame once). Mask fps = camMask.ts, picture fps = camStat.at, points fps = camPts.ts in an
// arm's window. S3.4b: the mask fps drifts over minutes in one page load (17.9 → 23.6 in 2 min), so each on arm is
// judged against the mean m of its two neighbouring off arms (srJudge), mask and picture fps: a linear drift cancels in
// m. sr0 (void: the run is `blocked`, run it again): an on arm's neighbours differ by > PTS_VOID·m (gross noise only).
// sr1: both on arms ≥ m − max(1 fps, PTS_TOL·m). Each on arm reports its `delta` (on − m). lossAlone (PP12): glloss@30
// in the next points host, then the claim: camPts.error names the lost context, one respawn serves, cam.error stays
// null, no mask host spawns. idleAfterStop (last): the camera Off → both lanes idle (__cam.idle()) within 1 s.
// --control (S6.1, plan _o L1 / coverage G1): PTS_MUTANT, the served camera.ts. Each points reply stalls the main thread
// 40 ms (the on arms cost mask fps: sr1 must read false), and a points host's failure also drops the mask host (a mask
// host spawns: lossAlone must read false). Exit 0 = both caught (the runner's --control rule).
const PTS_SCENE = 'builtin:emerald-gate'
const PTS_WARM = 10
const PTS_ARM = SEGS.reduce((s, [, , , len]) => s + Math.round(len * 30), 0) / 30 // tracking(): 1251 frames at 30 fps = 41.7 s
const PTS_VOID = 0.3
const PTS_TOL = 0.05
const PTS_MUTANT = ['/src/camera/camera.ts', 'ptsFresh = true;', 'ptsFresh = true; for (const e = performance.now() + 40; performance.now() < e;);', 'camPts.error = why;', 'camPts.error = why; mask.slot?.w.terminate(); mask.slot = null;']
/** Each on arm of `arms` (off / on / off / …) with `mask` and `pic`: its fps against the mean m of its two neighbouring
 *  off arms. `void` when they differ by > PTS_VOID·m; `holds` when on ≥ m − max(1, PTS_TOL·m). */
function srJudge(arms) {
  const vs = (p, a, n) => {
    const m = (p + n) / 2
    const tol = Math.max(1, PTS_TOL * m)
    return { delta: r2(a - m), tol: r2(tol), spread: r2(Math.abs(p - n) / m), void: Math.abs(p - n) > PTS_VOID * m, holds: a >= m - tol }
  }
  const at = (i, k) => vs(arms[i - 1][k], arms[i][k], arms[i + 1][k])
  return arms.map((a, i) => (a.arm === 'on' ? { ...a, mask: at(i, 'maskFps'), pic: at(i, 'picFps') } : a))
}
/** The points claimed (setPoints + usePoints(HANDS | FACE), the release kept in __run) or released; page ms. */
const claim = (page, on) =>
  page.evaluate((on) => {
    const { users } = __run
    if (on) __run.release = users.usePoints(users.HANDS | users.FACE)
    else __run.release?.()
    users.setPoints(on)
    return performance.now()
  }, on)
/** One arm: on = claimed, its window starts 3 s after the first points; off = released, a 5 s settle. Then `s` s. */
async function ptsArm(page, on, s) {
  const t = await claim(page, on)
  const first = on && (await until(page, (t) => __run.camera.camPts.ts.find((x) => x > t), t, FIRST_MS))
  if (on && !first) throw blocked(`points-rate: no points ${FIRST_MS} ms after the claim`)
  await page.waitForTimeout(on ? 3000 : 5000)
  const a = await page.evaluate(() => performance.now())
  await page.waitForTimeout(s * 1000)
  const w = await page.evaluate((a) => {
    const b = performance.now()
    const { camMask, camStat, camPts } = __run.camera
    const n = (xs) => xs.filter((t) => t >= a && t <= b).length
    return { s: (b - a) / 1000, mask: n(camMask.ts), pic: n(camStat.at), ms: camPts.ms.filter((_, i) => camPts.ts[i] >= a && camPts.ts[i] <= b) }
  }, a)
  const arm = { arm: on ? 'on' : 'off', s: r2(w.s), maskFps: r2(w.mask / w.s), picFps: r2(w.pic / w.s), load: loadAvg() }
  return on ? { ...arm, pointsFps: r2(w.ms.length / w.s), workerMs: p50p95(w.ms), firstMs: r2(first - t) } : arm
}
async function pointsRate({ page, port, mjpeg, control, opt }) {
  const secs = Number(opt.arm ?? PTS_ARM)
  const pin = Number(opt.pin ?? 0.75)
  const served = control && (await mutant(page, ...PTS_MUTANT))
  await open(page, port)
  const replaced = served && served()
  const renderer = await hardware(page, 'points-rate')
  await page.waitForFunction(() => __run.store.getSnapshot().compiling !== null, null, { timeout: 10_000 }).catch(() => {}) // done already
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  const profile = await page.evaluate((pin) => {
    if (__run.store.getSnapshot().profile !== 'light') __run.app.switchProfile()
    __run.app.governor.reset({ min: pin, max: pin })
    return __run.store.getSnapshot().profile
  }, pin)
  await loadTrack(page, WAV)
  await page.evaluate(() => (__run.input.player.loop = true))
  const { label, fake } = await camera(page, mjpeg)
  if (!fake) throw blocked(`points-rate: no fake camera (${label})`)
  await hold(page, PTS_SCENE)
  if (!(await until(page, () => __cam.users() > 0, null, 5000))) throw blocked(`points-rate: __cam.users() = 0 on ${PTS_SCENE}`)
  if (!(await until(page, () => __run.camera.cam.stats.area > 0, null, 20_000))) throw blocked(`points-rate: no person mask in 20 s on ${PTS_SCENE}`)
  await page.waitForTimeout(PTS_WARM * 1000)
  const raw = []
  for (const on of [false, true, false, true, false]) {
    console.error(`points-rate: ${on ? 'on' : 'off'}`)
    raw.push(await ptsArm(page, on, secs))
  }
  const arms = srJudge(raw)
  const ons = arms.filter((a) => a.arm === 'on')
  const vs = ons.flatMap((a) => [a.mask, a.pic])
  const sr0 = !vs.some((v) => v.void)
  const sr1 = sr0 ? vs.every((v) => v.holds) : null

  console.error('points-rate: lossAlone')
  // released by the last off arm, so the fault reaches the claim's host (a fault hits the next spawn only)
  const l0 = await page.evaluate(() => {
    __run.camera.camHost.ptsFault = 'glloss@30'
    return { mask: __cam.hosts(), pts: __cam.pts().hosts, error: __cam.pts().error }
  })
  await claim(page, true)
  const h1 = await until(page, (h) => __cam.pts().hosts > h && __cam.pts().hosts, l0.pts, 5000)
  const err = h1 && (await until(page, () => __cam.pts().error !== null && { t: performance.now(), e: __cam.pts().error }, null, 2 * FIRST_MS))
  const tBack = err && (await until(page, (t) => __cam.pts().ts.at(-1) > t && performance.now(), err.t, FIRST_MS)) // the respawn's first points
  const l1 = await page.evaluate(() => ({ mask: __cam.hosts(), pts: __cam.pts().hosts, camError: __run.camera.cam.error }))
  const lossAlone = { error: err?.e ?? null, backMs: tBack ? r2(tBack - err.t) : null, moreHosts: h1 ? l1.pts - h1 : null, maskHosts: l1.mask - l0.mask, camError: l1.camError }
  const alone = l0.error === null && /context lost/.test(lossAlone.error) && lossAlone.backMs !== null && lossAlone.moreHosts === 1 && lossAlone.maskHosts === 0 && lossAlone.camError === null

  console.error('points-rate: idleAfterStop')
  const t0 = await page.evaluate(async () => {
    const t = performance.now()
    await __run.camera.selectCamera('off')
    return t
  })
  const tIdle = await until(page, () => __cam.idle().every(Boolean) && performance.now(), null, 5000)
  const idleMs = tIdle && r2(tIdle - t0)
  return {
    renderer,
    label,
    scene: PTS_SCENE,
    profile,
    pin,
    armS: secs,
    arms,
    lossAlone,
    idleAfterStopMs: idleMs,
    ...(control ? { mutant: { file: PTS_MUTANT[0], replaced } } : {}),
    ...(sr0 ? {} : { blocked: `S-R0 void: an on arm's neighbours differ by > ${PTS_VOID * 100} % of their mean (spread per on arm, mask / picture: ${ons.map((a) => `${a.mask.spread} / ${a.pic.spread}`).join(', ')})` }),
    unknown: ons.every((a) => a.workerMs) ? [] : ['workerMs'],
    checks: {
      ...(control ? { sr1Caught: sr1 === false, lossCaught: !alone } : { sr0, sr1, lossAlone: alone, idleAfterStop: idleMs !== null && idleMs <= 1000 }),
      gpu: !SOFTWARE.test(renderer),
      fakeCamera: fake,
    },
  }
}

// Tracking S5.3 (plan_camera_tracking _m; design _response_g, _response_i; lead edit L14 in _o): the test toy
// (scripts/points-toy.json) through library.importFile, held, the tracking fixture live.
// points-sweep, rule I-PT1: vjw.camPoints '1' before the page loads, camHost.ptsScript's synthetic arm (no model), the
// camera picture hidden (the Video switch; L14: the meter then reads the points' light alone). Guard, else BLOCKED: the
// mean luma with every slot's a = 1 (always seen) and with every a = 0 (the switch off) lie ≥ SWEEP_GUARD apart. Then
// each of SWEEP pattern [seen, lost] ms on a new host (the switch off, the script, the switch on), the slots at phase 0,
// ⅓, ⅔ of its period: 2 s after its first points, SWEEP_S s of samples; PASS: maxSteps ≤ 3 on each. --control:
// points.ts GAP = 0, pattern 100/200 must read > 3.
// points-off, the OFF rule: default storage (the switch off), the toy held, the fake camera live, OFF_S s: no points
// host (__cam.pts().hosts 0) and no request for a points model (S6.1, coverage G3: models 0). --control: the same with
// vjw.camPoints '1' must count ≥ 1 host and ≥ 1 model request.
const TOY = 'points-toy' // its id
const SWEEP_GUARD = 0.36 // L14: ≈ .12 a slot; the gate opens one slot at a time and the meter steps at STEP
const SWEEP = [[100, 200], [70, 130], [50, 100], [62, 62]]
const SWEEP_S = 10
const OFF_S = 10
const SWEEP_MUTANT = ['/src/camera/points.ts', 'GAP = .5', 'GAP = 0']
const PTS_ON = { handL: [1e9, 1], handR: [1e9, 1], face: [1e9, 1] } // every slot always seen
/** The synthetic arm's script: each slot seen `on` ms, lost `off` ms, at phase 0, ⅓, ⅔ of the period. */
const sweepScript = ([on, off]) => Object.fromEntries(['handL', 'handR', 'face'].map((k, i) => [k, [on, off, (i * (on + off)) / 3]]))
/** Every slot's `on` (= every point texel's a) is `v`; null after `ms`. */
const allOn = (page, v, ms) => until(page, (v) => ['handL', 'handR', 'face'].every((k) => __run.camera.pts[k].on === v), v, ms)
/** The points switch off, then the points lane holds no worker. */
async function ptsOff(page) {
  await page.evaluate(() => __run.camera.setCamPoints(false))
  if (!(await until(page, () => __cam.idle()[1], null, 5000))) throw blocked('points lane busy 5 s after the switch off')
}
/** The toy through the app's Import path, the fake camera live, the toy held. Returns the camera's label. */
async function toyOn(page, mjpeg) {
  const err = await page.evaluate((text) => __run.library.importFile(new File([text], 'points-toy.json')), readFileSync(join(HERE, 'points-toy.json'), 'utf8'))
  if (err) throw new Error(`import points-toy.json: ${err}`)
  const { label, fake } = await camera(page, mjpeg)
  if (!fake) throw blocked(`no fake camera (${label})`)
  await hold(page, TOY)
  return label
}
async function pointsSweep({ page, port, mjpeg, control, dir }) {
  const served = control && (await mutant(page, ...SWEEP_MUTANT))
  await page.addInitScript(() => localStorage.setItem('vjw.camPoints', '1'))
  await open(page, port)
  const replaced = served ? served() : 0
  const renderer = await hardware(page, 'points-sweep')
  await page.evaluate((s) => (__run.camera.camHost.ptsScript = s), PTS_ON) // read at the host's spawn
  const label = await toyOn(page, mjpeg)
  await page.evaluate(() => __run.camera.setVideo(false))
  if (!(await allOn(page, 1, 20_000))) throw blocked('guard: the three slots not all on in 20 s')
  const a1 = mean(await sample(page, 1.5))
  await ptsOff(page)
  await page.waitForTimeout(400)
  const a0 = mean(await sample(page, 1.5))
  const guard = { a1: r4(a1), a0: r4(a0), gap: r4(a1 - a0), min: SWEEP_GUARD }
  if (a1 - a0 < SWEEP_GUARD) throw blocked(`guard: luma ${guard.a1} (every a 1) − ${guard.a0} (every a 0) = ${guard.gap} < ${SWEEP_GUARD}`)
  const runs = []
  const series = {}
  for (const p of control ? SWEEP.slice(0, 1) : SWEEP) {
    console.error(`points-sweep: ${p.join('/')} ms`)
    const t = await page.evaluate((s) => {
      __run.camera.camHost.ptsScript = s
      __run.camera.setCamPoints(true)
      return performance.now()
    }, sweepScript(p))
    if (!(await until(page, (t) => __run.camera.camPts.ts.at(-1) > t, t, FIRST_MS))) throw blocked(`no points ${FIRST_MS} ms after the switch on`)
    await page.waitForTimeout(2000)
    const xs = await sample(page, SWEEP_S)
    const ys = xs.map((x) => x.y)
    runs.push({ ms: p, maxStepsPerS: maxSteps(xs), lumaMin: r4(Math.min(...ys)), lumaMax: r4(Math.max(...ys)), frames: xs.length })
    series[p.join('/')] = xs.map((x) => [r4(x.t - xs[0].t), r4(x.y)])
    await ptsOff(page)
  }
  writeFileSync(join(dir, `samples${control ? '.control' : ''}.json`), JSON.stringify(series)) // [s from the first sample, luma] per pattern
  const max = Math.max(...runs.map((r) => r.maxStepsPerS))
  return { renderer, label, scene: TOY, video: false, guard, mutant: replaced, runs, maxStepsPerS: max, checks: control ? { caught: max > 3 } : { ruleA: max <= 3 } }
}
async function pointsOff({ page, port, mjpeg, control }) {
  if (control) await page.addInitScript(() => localStorage.setItem('vjw.camPoints', '1'))
  let models = 0 // the worker's fetches too: Chromium reports a dedicated worker's requests on its page
  page.on('request', (r) => /(hand|face)_landmarker\.task/.test(r.url()) && models++)
  await open(page, port)
  const renderer = await hardware(page, 'points-off')
  const label = await toyOn(page, mjpeg)
  await page.waitForTimeout(OFF_S * 1000)
  const s = await page.evaluate(() => ({ hosts: __cam.pts().hosts, camPoints: __run.store.getSnapshot().camPoints, camLive: __run.camera.cam.live, onStage: __run.store.getSnapshot().edited }))
  return { renderer, label, scene: TOY, ...s, models, checks: { held: s.camLive && s.onStage === TOY, ...(control ? { caught: s.hosts >= 1, fetched: models >= 1 } : { noHost: s.hosts === 0, noFetch: models === 0 }) } }
}

// --- measurement helpers (plan_reaction_hotkeys S0.1; S0.2 reuses them) ---

const SETTLE_S = 2
/** Per id: a cut to NEUTRAL (the scene is then built afresh), hold(), SETTLE_S s, then fn(id). One row per id,
 *  { id, ...fn's, s (wall s), load }; a scene that throws gives { id, error }, and the loop goes on with no mute and
 *  analyser ours (the state each scene ends in). */
async function eachScene(page, ids, fn) {
  const rows = []
  for (const id of ids) {
    console.error(`scene ${rows.length + 1}/${ids.length}: ${id}`)
    const t0 = Date.now()
    try {
      await hold(page, NEUTRAL)
      await hold(page, id)
      await page.waitForTimeout(SETTLE_S * 1000)
      rows.push({ id, ...(await fn(id)), s: r2((Date.now() - t0) / 1000), load: loadAvg() })
    } catch (e) {
      rows.push({ id, error: e.message ?? String(e) })
      await page.evaluate(() => __settings.patch({ mute: [], analyser: 'ours' })).catch(() => {})
    }
  }
  return rows
}

/** The app open (GPU only, the first compile done) with `file` looping: the rows outlast the track (45.6 s). */
async function looping(page, port, row, file) {
  await open(page, port)
  const renderer = await hardware(page, row)
  await page.waitForFunction(() => __run.store.getSnapshot().compiling !== null, null, { timeout: 10_000 }).catch(() => {}) // done already
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  await loadTrack(page, file)
  await page.evaluate(() => (__run.input.player.loop = true))
  return renderer
}

// The track loops, so a phase would hear groove, breakdown or drop by chance (S0.1 drift 3): each measured phase
// first seeks to DROP_S (lead fix 2026-12-16). WAV and WAV2: the breakdown 23.07–34.10 s, then the drop's 8 bars to
// 45.14 s (synth.ts arrangement: 1 s + 24 bars of 240/174 s), so SEEK_S + a 10 s phase fit in the drop.
const DROP_S = 34.2
const SEEK_S = 0.5 // the levels' release after the jump
async function seek(page) {
  await page.evaluate((t) => (__run.input.player.currentTime = t), DROP_S)
  await page.waitForFunction(() => !__run.input.player.seeking)
  await page.waitForTimeout(SEEK_S * 1000)
}

/** Per built-in, in builtin.ts order: id, its bindings as [input, source] (layers, nodes, the finish), its library
 *  groups (library.ts GROUPS) and `donor`: a binding that donorChain() changes (fx/syn.ts: the vs2 path). */
const builtins = (page) =>
  page.evaluate(async () => {
    const [{ BUILTIN }, { GROUPS }, { donorChain }] = await Promise.all(['/src/scenes/builtin.ts', '/src/library.ts', '/src/fx/syn.ts'].map((u) => import(u)))
    return BUILTIN.map((d) => {
      const nodes = [...d.layers.flatMap((l) => [l.gen, ...l.fx]), ...(d.post ? [d.post] : [])]
      const binds = [...d.layers.map((l) => l.bind), ...nodes.map((n) => n.bind)].flatMap((b) => Object.entries(b ?? {}))
      return {
        id: d.id,
        binds: binds.map(([k, b]) => [k, b.source]),
        donor: binds.some(([k, b]) => donorChain(k.split('.')[0], b)),
        ...Object.fromEntries(['ours', 'vs2', 'vs3', 'camera'].map((g) => [g, GROUPS[g](d)])),
      }
    })
  })
/** The built-ins with ≥ 1 binding whose source is in `ids`. */
const binders = async (page, ids) => (await builtins(page)).filter((d) => d.binds.some(([, s]) => ids.includes(s))).map((d) => d.id)

/** `patches` through __settings.patch (app.ts ?debug) in turn, one every `ms` for `seconds` (jump()'s timer), then the
 *  first again. Returns the set times in s on sample()'s clock (the page's), the closing one left out. */
const alternate = (page, patches, ms, seconds) =>
  page.evaluate(
    ({ patches, ms, seconds }) => {
      const at = []
      let n = 0
      const set = () => {
        __settings.patch(patches[n++ % patches.length])
        at.push(performance.now() / 1000)
      }
      set()
      return new Promise((done) => {
        const id = setInterval(() => {
          if (n * ms < seconds * 1000) return set()
          clearInterval(id)
          __settings.patch(patches[0])
          done(at)
        }, ms)
      })
    },
    { patches, ms, seconds },
  )

/** The built-ins of the vs3 group (library.ts GROUPS.vs3: a native/vs3- node, generator or filter, the same test as
 *  gl/engine.ts's for who hears the vs3 core), in builtin.ts order. */
const vs3Ids = (page) =>
  page.evaluate(async () => {
    const [{ BUILTIN }, { GROUPS }] = await Promise.all([import('/src/scenes/builtin.ts'), import('/src/library.ts')])
    return BUILTIN.filter((d) => GROUPS.vs3(d)).map((d) => d.id)
  })

// M-RG1 (design _response_j:8-11, a report, never a gate): the analyser switch ours ↔ vs3 on each vs3 built-in, WAV2
// looping, each phase from seek(). own = the larger maxSteps of two RG1_S holds, analyser ours then vs3, each
// after a SETTLE_S settle (no switch inside); sw = maxSteps over RG1_S while the analyser alternates ours / vs3 every
// --every s (0.5: the fastest the gate allows); n, nMax = the median and the largest steps() in the RG1_N s after each
// switch; luma and frameMs of the sw run. verdict (plan _f2's table): 'none' when every sw ≤ 3, else 'hold'. It
// replaces the runner's PASS / UNKNOWN in the JSON line: that is the exit code (0 every scene has its numbers, 3 one
// is missing). --limit n: the first n scenes.
const RG1_S = 10
const RG1_N = 0.4
async function mRg1({ page, port, opt }) {
  const every = Number(opt.every ?? 0.5)
  const renderer = await looping(page, port, 'm-rg1', WAV2)
  const ids = await vs3Ids(page)
  if (!ids.length) throw blocked('m-rg1: no vs3 built-in')
  const scenes = await eachScene(page, ids.slice(0, Number(opt.limit ?? ids.length)), async () => {
    let own = 0
    for (const analyser of ['ours', 'vs3']) {
      await page.evaluate((analyser) => __settings.patch({ analyser }), analyser)
      await page.waitForTimeout(SETTLE_S * 1000)
      await seek(page)
      own = Math.max(own, maxSteps(await sample(page, RG1_S)))
    }
    await seek(page)
    const [xs, at] = await Promise.all([sample(page, RG1_S), alternate(page, [{ analyser: 'ours' }, { analyser: 'vs3' }], every * 1000, RG1_S)])
    const per = at.filter((a) => a + RG1_N <= xs.at(-1).t).map((a) => steps(xs.filter((x) => x.t >= a && x.t <= a + RG1_N)))
    return { own, sw: maxSteps(xs), n: pct(per, 0.5), nMax: Math.max(...per), luma: r4(mean(xs)), frameMs: frameMs(xs) }
  })
  const done = scenes.filter((r) => [r.own, r.sw, r.n, r.nMax].every(Number.isFinite))
  return {
    renderer,
    every,
    ids,
    scenes,
    worst: done.reduce((w, r) => (w && w.sw >= r.sw ? w : r), null)?.id ?? null,
    verdict: done.some((r) => r.sw > 3) ? 'hold' : 'none',
    unknown: scenes.filter((r) => !done.includes(r)).map((r) => r.id),
    checks: {},
  }
}

/** One measured phase under `analyser`: its patch, __src.donorMix at its end (1 donor, else 0), seek(), then
 *  sample(page, seconds, key). */
async function phase(page, analyser, seconds, key) {
  await page.evaluate((analyser) => __settings.patch({ analyser }), analyser)
  await page.waitForFunction((w) => __src.donorMix === w, +(analyser === 'donor'))
  await seek(page)
  return sample(page, seconds, key)
}

// M-RG5 (design _response_j:13-15, _response_i:36-40; a report): the bass key's level link on today's code, WAV
// looping, analyser ours, each phase from seek(). Per built-in that binds a BASS_ROW id (RG5_FIRST first: RG7):
// held = |mean luma of the muted seconds − of the others| while mute alternates [] / BASS_ROW every 1 s for RG5_HELD
// s, each second read from RG5_SKIP s on; fast = maxSteps while it alternates every 0.125 s for RG1_S s (today's mute
// steps: RAMP = GAP = 0, the control's condition). pick = the largest held of the scenes with held ≥ 0.15 and fast > 3,
// else null. picks (matrix G4): ours = the first ours built-in (no camera) that binds kick; syn = the first vs2 port
// that binds syn_BassHits or syn_OnBeat (live.ts bindInto binds only an input its code reads). Each stays null unless
// its signal swings > 0.1 over RG5_PICK s (`check`): __src.kick in ours, __src.syn_BassHits in donor. Exit 0, or 3
// when a number is missing (as m-rg1).
const BASS_ROW = ['bass', 'sub', 'reese', 'wobble', 'wobbleDepth', 'reeseLevel', 'subBody', 'reeseBody', 'syn_BassLevel', 'syn_BassPresence'] // design _b §B1
const RG5_FIRST = 'builtin:flythrough' // builtin.ts:123, own/flythrough: glow ← sub (the designer's first candidate)
const RG5_HELD = 6
const RG5_SKIP = 0.3
const RG5_PICK = 4
async function mRg5({ page, port, opt }) {
  const renderer = await looping(page, port, 'm-rg5', WAV)
  const ids = (await binders(page, BASS_ROW)).sort((a, b) => (b === RG5_FIRST) - (a === RG5_FIRST))
  const mutes = [{ mute: [] }, { mute: BASS_ROW }]
  const scenes = await eachScene(page, ids.slice(0, Number(opt.limit ?? ids.length)), async () => {
    await seek(page)
    const [xs, at] = await Promise.all([sample(page, RG5_HELD), alternate(page, mutes, 1000, RG5_HELD)])
    const part = (k) => xs.filter((x) => at.some((a, i) => i % 2 === k && x.t >= a + RG5_SKIP && x.t < a + 1))
    await seek(page)
    const [ys] = await Promise.all([sample(page, RG1_S), alternate(page, mutes, 125, RG1_S)])
    return { held: r4(Math.abs(mean(part(1)) - mean(part(0)))), fast: maxSteps(ys), frameMs: frameMs(ys) }
  })
  const all = await builtins(page)
  const ours = all.find((d) => d.ours && !d.camera && d.binds.some(([, s]) => s === 'kick'))?.id
  const syn = all.find((d) => d.vs2 && d.binds.some(([k]) => /^syn_(BassHits|OnBeat)$/.test(k)))?.id
  const check = await eachScene(page, [ours, syn].filter(Boolean), async (id) => {
    const [analyser, key] = id === ours ? ['ours', 'kick'] : ['donor', 'syn_BassHits']
    const vs = (await phase(page, analyser, RG5_PICK, key)).map((x) => x.v)
    await page.evaluate(() => __settings.patch({ analyser: 'ours' }))
    return { key, swing: r4(Math.max(...vs) - Math.min(...vs)) }
  })
  const ok = (id) => (check.find((r) => r.id === id)?.swing > 0.1 ? id : null)
  const done = scenes.filter((r) => [r.held, r.fast].every(Number.isFinite))
  return {
    renderer,
    ids,
    scenes,
    pick: done.filter((r) => r.held >= 0.15 && r.fast > 3).reduce((p, r) => (p && p.held >= r.held ? p : r), null)?.id ?? null,
    picks: { ours: ok(ours), syn: ok(syn), check },
    unknown: [...scenes.filter((r) => !done.includes(r)), ...check.filter((r) => !Number.isFinite(r.swing))].map((r) => r.id),
    checks: {},
  }
}

// M-RG6 (N4, design _d:53; a report): ours vs vs2 stage luma on each vs2-capable built-in (a vs2 port, or a built-in
// with a binding that donorChain() changes), WAV looping. Pass A in ours, pass B in donor once __src.donorMix reads 1,
// each RG1_S s from seek(): the same track span. gap = the largest |yA − yB| over A's samples paired with B's nearest
// in track time (≤ PAIR_S apart; `pairs` of them); meanGap = |mean yA − mean yB|. max = the largest gap; lever = max <
// 0.67 (the mix line may go). Exit 0, or 3 when a number is missing (as m-rg1).
const PAIR_S = 0.02
async function mRg6({ page, port, opt }) {
  const renderer = await looping(page, port, 'm-rg6', WAV)
  const ids = (await builtins(page)).filter((d) => d.vs2 || d.donor).map((d) => d.id)
  const scenes = await eachScene(page, ids.slice(0, Number(opt.limit ?? ids.length)), async () => {
    const A = await phase(page, 'ours', RG1_S)
    const B = await phase(page, 'donor', RG1_S)
    await page.evaluate(() => __settings.patch({ analyser: 'ours' }))
    const near = (a) => B.reduce((m, x) => (Math.abs(x.a - a) < Math.abs(m.a - a) ? x : m)) // ponytail: O(n²), ≈ 600 × 600 a scene
    const d = A.map((x) => [x, near(x.a)]).filter(([x, y]) => Math.abs(x.a - y.a) <= PAIR_S).map(([x, y]) => Math.abs(x.y - y.y))
    return { gap: r4(Math.max(...d)), meanGap: r4(Math.abs(mean(A) - mean(B))), pairs: d.length, frameMs: frameMs(A) }
  })
  const done = scenes.filter((r) => [r.gap, r.meanGap].every(Number.isFinite))
  const max = done.length ? Math.max(...done.map((r) => r.gap)) : null
  return {
    renderer,
    ids,
    scenes,
    max,
    lever: max !== null && max < 0.67,
    unknown: scenes.filter((r) => !done.includes(r)).map((r) => r.id),
    checks: {},
  }
}

// S4.1 react-8hz-level (plan _m; design _response_i:36-40): B4's luma link on a real stage. LEVEL alone (the CP0 record's
// M-RG5 pick, plan _f2: muting the bass row moves its stage luma .21, 8 steps a second), no exposure jump, no camera; WAV
// looping, each phase from seek() as M-RG5 measured it; Digit2 (the bass reaction) every SWAP_MS for JUMP_S. PASS: rule (a)
// on the stage luma. --control: RX_MUTANT, so each press lands in a frame or two and the luma steps at the press rate:
// meterSees8Hz. Meter G is reported, not judged.
const LEVEL = 'builtin:myoplasm'
async function reactLevel({ page, port, control, dir }) {
  const served = control && (await mutant(page, ...RX_MUTANT))
  const renderer = await looping(page, port, 'react-8hz-level', WAV)
  const replaced = served ? served() : 0
  await hold(page, LEVEL)
  await page.waitForTimeout(SETTLE_S * 1000)
  await seek(page)
  const [xs, keys] = await Promise.all([sample(page, JUMP_S), presses(page, [{ key: 'Digit2', ms: SWAP_MS }], JUMP_S)])
  const max = maxSteps(xs)
  const starts = startsOf(xs, true)
  const g = gateMeter(starts, xs.map(({ t, mix }) => ({ t, v: mix })))
  writeFileSync(join(dir, `samples${control ? '.control' : ''}.json`), JSON.stringify(xs.map((x) => [r4(x.t - xs[0].t), r4(x.y)]))) // to read a failing window
  return {
    renderer,
    scene: LEVEL,
    keys,
    mutant: replaced,
    frames: xs.length,
    luma: r4(mean(xs)),
    maxStepsPerS: max,
    steps: steps(xs),
    g: gJson(starts, g, xs[0].t),
    frameMs: frameMs(xs),
    checks: control ? { meterSees8Hz: max > 3 } : { ruleA: max <= 3 },
  }
}

// S4.2 (plan _m2; design _g:7, _d:12). Both rows read the app's own state: __reactions (want, g), __settings (analyser),
// __lightGate (the gate) and the funnels' outputs; the keys go through the keyboard.
const LAND_MS = 800 // a key's whole effect: the gate's GAP .5 + RAMP .2 + a frame or two (reactions.ts)
/** `key` through the keyboard, noted in `log`. */
const tapper = (page, log) => async (key) => {
  log.push(key)
  await page.keyboard.press(key)
}
/** The light gate is open: GAP (.5) + .1 s since the last start, __lightGate.last on rAF's clock. The vs2 mix and a vs3 commit's HOLD
 *  hold it shut through the same record (lightGate.ts rule 3, reactions.ts HOLD). */
const gateOpen = (page) => page.waitForFunction((s) => performance.now() / 1000 - __lightGate.last >= s, 0.6, { timeout: 10_000 })

// react-reach (R1 on the three scene classes). WAV2 looping, each class from seek(): the ours scene in `ours`, the SYN scene
// in `donor` (once __src.donorMix reads 1), the vs3 scene in `vs3` (ids: the CP0 record, plan _f2). A probe is a value a
// funnel scales: ours __src.kick, and the tunnel's input `hit` (bound to kick; live().read, the panel's read path); vs2
// __src.syn_BassHits; vs3 vs3Live.s.kick (audio/vs3.ts). Per class: each probe swings > 0.1 over 2 s (else BLOCKED: a dead
// probe proves nothing); Digit1, and 1 s later its maximum over 1 s is ≤ its floor (its least value over both windows) + 0.02
// (quiet); Backquote, the rise, and each probe swings again (back). --control: funnel 2's factor removed in the served
// reactions.ts; the vs3 class alone runs, and its quiet must fail (vs3Caught). Reported, never judged: the stage luma's
// maxStepsPerS (the scene's own kicks mostly: no key presses at 8 Hz here), meter G over the class's reaction starts, frameMs.
const MANDALA = 'builtin:vs3-mandala' // the CP0 record's vs3 scene (plan _f2): the largest switch swing; react-reach and analyser-8hz
const REACH = [
  { name: 'ours', id: 'builtin:tunnel', analyser: 'ours', probes: ['kick', 'hit'] },
  { name: 'vs2', id: 'builtin:beats-in-4d', analyser: 'donor', probes: ['syn_BassHits'] },
  { name: 'vs3', id: MANDALA, analyser: 'vs3', probes: ['vs3kick'] },
]
const VS3_MUTANT = ['/src/reactions.ts', 'out[f] *= s.r[k].g', 'out[f] *= 1'] // the served text: funnel 2's factor
/** window.__probe, which sample() reads as `p`: the probes `names`, each a number (undefined when the app has none). */
const probeHook = (page, names) =>
  page.evaluate(
    async ({ names, tunnel }) => {
      const [{ vs3Live }, { live }] = await Promise.all([import('/src/audio/vs3.ts'), import('/src/gl/live.ts')])
      const read = { kick: () => __src.kick, syn_BassHits: () => __src.syn_BassHits, vs3kick: () => vs3Live.s?.kick, hit: () => live(tunnel).read({ layer: 0, node: 'gen' }, 'hit') }
      window.__probe = () => Object.fromEntries(names.map((k) => [k, read[k]()]))
    },
    { names, tunnel: REACH[0].id },
  )
/** The least and the largest value of probe `k` over samples xs (NaN when a sample has none: no check passes on it). */
const range = (xs, k) => [r4(Math.min(...xs.map((x) => x.p[k]))), r4(Math.max(...xs.map((x) => x.p[k])))]
const swing = ([lo, hi]) => hi - lo
async function reachClass(page, c) {
  await hold(page, c.id)
  await page.evaluate((analyser) => __settings.patch({ analyser }), c.analyser)
  await page.waitForFunction((w) => __src.donorMix === w, +(c.analyser === 'donor')) // the vs2 mix rests on its target
  await page.waitForTimeout(SETTLE_S * 1000) // the gate opens 0.3 s after the mix rests
  await probeHook(page, c.probes)
  await seek(page)
  const pre = await sample(page, 2)
  const dead = c.probes.filter((k) => !(swing(range(pre, k)) > 0.1)) // NaN: dead too
  if (dead.length) throw blocked(`react-reach: ${c.name}: probe ${dead} swings ≤ 0.1 over 2 s`)
  const keys = []
  const tap = tapper(page, keys)
  await tap('Digit1')
  await page.waitForTimeout(1000)
  const post = await sample(page, 1)
  await tap('Backquote')
  await page.waitForFunction(() => Object.values(__reactions.r).every((x) => x.g === 1 && !x.dir), null, { timeout: 4000 }).catch(() => {
    throw new Error(`react-reach: ${c.name}: Backquote brought no rise in 4 s`)
  })
  const back = await sample(page, 2)
  const probes = Object.fromEntries(
    c.probes.map((k) => {
      const [before, after, again] = [pre, post, back].map((xs) => range(xs, k))
      return [k, { before, after, back: again, quiet: after[1] <= Math.min(before[0], after[0]) + 0.02, returns: swing(again) > 0.1 }]
    }),
  )
  const xs = [...pre, ...post, ...back]
  const starts = startsOf(xs, true) // the analyser stays: no commit in these samples
  return {
    name: c.name,
    id: c.id,
    analyser: c.analyser,
    keys,
    probes,
    quiet: Object.values(probes).every((p) => p.quiet),
    returns: Object.values(probes).every((p) => p.returns),
    frames: xs.length,
    maxStepsPerS: Math.max(...[pre, post, back].map((w) => maxSteps(w))),
    g: gJson(starts, gateMeter(starts, xs.map(({ t, mix }) => ({ t, v: mix }))), pre[0].t),
    pre, // for the row's frameMs, dropped from the JSON
  }
}
async function reactReach({ page, port, control }) {
  const served = control && (await mutant(page, ...VS3_MUTANT))
  const renderer = await looping(page, port, 'react-reach', WAV2)
  const replaced = served ? served() : 0
  const classes = []
  for (const c of REACH.filter((c) => !control || c.name === 'vs3')) classes.push(await reachClass(page, c))
  return {
    renderer,
    track: basename(WAV2),
    keys: classes.flatMap((c) => c.keys),
    mutant: replaced,
    classes: classes.map(({ pre, ...c }) => ({ ...c, frameMs: frameMs(pre) })),
    maxStepsPerS: Math.max(...classes.map((c) => c.maxStepsPerS)),
    frameMs: frameMs(classes.flatMap((c) => c.pre)), // the 2 s windows joined: the gaps between classes are 2 of ~350, p50 and p95 do not see them
    checks: control ? { vs3Caught: !classes[0].quiet } : Object.fromEntries(classes.flatMap((c) => [[`${c.name}Quiet`, c.quiet], [`${c.name}Back`, c.returns]])),
  }
}

// react-keys (R3, R4, rule 6; the keys' state; K1 and K2 of plan _s). SCENE on WAV looping; the state is read from __reactions
// and __settings, the audio chip's text from the DOM. 1: Digit1–Digit4, one at a time: its `want` reads false at the press and
// its `g` 0 after LAND_MS; right after Digit1 the chip's text holds `−kick` (chip: S3.4, it names `want` at the press). 2:
// Backquote (R3): four `want` true, four `g` 1 after LAND_MS, and no `−kick` in the chip. 3: Digit9, Digit0, Digit8, each once
// the gate is open: the analyser reads donor, vs3, ours. 4: Digit1 (kick's g 0); KeyL: with the editor open kick's g reads 1
// (editorOn, rule 6); a Digit1 there changes no `want` (editorKey: the key handler's rule, app.ts); KeyL: g returns to 0
// (editorBack); Backquote.
// --control: ONE mutant per run, --mutant <name> (default editorOn); the mutants confound each other (a key mutant breaks
// editorBack too), so each is judged on its own caught flag: true only when its own check fails and the step before it held.
// editorOn (editorCaught): tick's editing term removed in the served reactions.ts; the editor was open and g stayed 0.
// editorKey (editorKeyCaught): the key handler's editor rule in app.ts never holds; the editor was open and the Digit1 there
// made kick's `want` true. editorBack (editorBackCaught): tick's editing term latches (the first editor makes it read on for
// good); the editor closed and kick's g stayed 1. chip (chipCaught): Overlay.tsx's audioSummary call without s.reactOff; the
// Digit1 made kick's `want` false and the chip did not say so. Reported: the stage luma's maxStepsPerS, meter G over the
// reaction starts only (a commit's time is the gate's less HOLD for vs3: analyser-8hz's, S4.3), frameMs.
const KEYS_S = 20 // the sample's span: the keys' script fits it (15 s on the M4)
/** react-keys' controls (ROWS `mutants`), the served text of each mutant; the first is the default. */
const KEY_MUTANTS = {
  editorOn: ['/src/reactions.ts', 'o.want || i.editing ? 1 : 0', 'o.want ? 1 : 0'], // tick's editing term (rule 6) removed
  editorKey: ['/src/app.ts', 'if ((editor || shader) && e.code !== "KeyL"', 'if (false && e.code !== "KeyL"'], // the key handler's editor rule never holds
  editorBack: ['/src/reactions.ts', 'o.want || i.editing ? 1 : 0', '(s.edited ||= i.editing) || o.want ? 1 : 0'], // tick's editing term latches: no return after the editor
  chip: ['/src/ui/Overlay.tsx', 's.sceneGenre, s.reactOff)', 's.sceneGenre)'], // the chip's wiring: audioSummary without the muted names
}
const KICK_OFF = '\u2212kick' // the chip's name for a muted kick (bar.ts audioSummary: U+2212, the design's minus sign)
async function reactKeys({ page, port, control, opt }) {
  const name = opt.mutant ?? 'editorOn' // main() checked it: with --control, a KEY_MUTANTS key
  const served = control && (await mutant(page, ...KEY_MUTANTS[name]))
  const renderer = await looping(page, port, 'react-keys', WAV)
  const replaced = served ? served() : 0
  await hold(page, SCENE)
  await page.waitForTimeout(SETTLE_S * 1000)
  const keys = []
  const tap = tapper(page, keys)
  const kick = () => page.evaluate(() => ({ want: __reactions.r.kick.want, g: __reactions.r.kick.g }))
  const all = () => page.evaluate(() => Object.values(__reactions.r).map((x) => ({ want: x.want, g: x.g })))
  /** The audio chip's text (Overlay.tsx: the `.name` span in the Audio group's button, bar.ts audioSummary); not in the DOM: BLOCKED. */
  const chipText = async () => {
    const t = await page.evaluate(() => document.querySelector('.group.audio > button .name')?.textContent)
    if (t == null) throw blocked('react-keys: the audio chip (.group.audio .name) is not in the DOM')
    return t
  }
  const chip = {}
  const script = async () => {
    const falls = {}
    for (const [i, k] of ['kick', 'bass', 'snare', 'lead'].entries()) {
      await gateOpen(page)
      await tap(`Digit${i + 1}`)
      const { want } = await page.evaluate((k) => ({ want: __reactions.r[k].want }), k)
      if (!i) chip.press = await chipText() // S3.4: the chip names `want` at the press, before any ramp
      await page.waitForTimeout(LAND_MS)
      falls[k] = { want, g: await page.evaluate((k) => __reactions.r[k].g, k) }
    }
    await tap('Backquote')
    const wants = (await all()).map((x) => x.want)
    chip.reset = await chipText()
    await page.waitForTimeout(LAND_MS)
    const reset = { want: wants, g: (await all()).map((x) => x.g) }
    const picks = {}
    for (const [key, analyser] of [['Digit9', 'donor'], ['Digit0', 'vs3'], ['Digit8', 'ours']]) {
      await gateOpen(page) // a pick waits for the gate: the vs2 mix and a vs3 commit's HOLD close it
      await tap(key)
      picks[analyser] = await page.waitForFunction((a) => __settings.get().analyser === a, analyser, { timeout: 5000 }).then(() => true, () => false)
    }
    await gateOpen(page)
    await tap('Digit1')
    await page.waitForTimeout(LAND_MS)
    const muted = (await kick()).g
    await tap('KeyL')
    await page.waitForTimeout(LAND_MS)
    const on = await page.evaluate(() => ({ open: __run.store.getSnapshot().editor, g: __reactions.r.kick.g }))
    await page.evaluate(() => document.activeElement?.blur()) // the editor's rule ignores the key, not a focused field
    await tap('Digit1')
    await page.waitForTimeout(LAND_MS)
    const key = await kick()
    await tap('KeyL')
    await page.waitForTimeout(LAND_MS)
    const off = await page.evaluate(() => ({ open: __run.store.getSnapshot().editor, g: __reactions.r.kick.g }))
    await tap('Backquote')
    await page.waitForTimeout(LAND_MS)
    return { falls, reset, picks, chip, editor: { muted, open: on.open, on: on.g, key, closed: !off.open, back: off.g }, end: await all() }
  }
  const [r, xs] = await Promise.all([script(), sample(page, KEYS_S)])
  const starts = startsOf(xs, true).filter((s) => s.who !== 'commit')
  const { editor } = r
  // control: the mutant's own check failed, and the step before it held (the editor open or closed, the key pressed)
  const caught = {
    editorOn: editor.open && editor.on === 0, // the editor opened and the muted reaction stayed muted
    editorKey: editor.open && editor.key.want === true, // the editor was open and the Digit1 there un-muted kick's `want`
    editorBack: editor.closed && editor.back === 1, // the editor closed and kick's g never fell back
    chip: r.falls.kick.want === false && !chip.press.includes(KICK_OFF), // kick's `want` is false and the chip does not name it
  }[name]
  return {
    renderer,
    scene: SCENE,
    track: basename(WAV),
    keys,
    mutant: replaced,
    ...r,
    frames: xs.length,
    luma: r4(mean(xs)),
    maxStepsPerS: maxSteps(xs),
    g: gJson(starts, gateMeter(starts, xs.map(({ t, mix }) => ({ t, v: mix }))), xs[0].t),
    frameMs: frameMs(xs),
    checks: control
      ? { [name === 'editorOn' ? 'editorCaught' : `${name}Caught`]: caught } // editorCaught: the name this control has always had
      : {
          falls: Object.values(r.falls).every((x) => x.want === false && x.g === 0),
          reset: r.reset.want.every((w) => w === true) && r.reset.g.every((g) => g === 1),
          chip: chip.press.includes(KICK_OFF) && !chip.reset.includes(KICK_OFF),
          pickDonor: r.picks.donor,
          pickVs3: r.picks.vs3,
          pickOurs: r.picks.ours,
          editorOpen: editor.open === true && editor.muted === 0,
          editorOn: editor.on === 1,
          editorKey: editor.key.want === false,
          editorBack: editor.closed && editor.back === 0,
          restored: r.end.every((x) => x.want === true && x.g === 1),
        },
  }
}

// analyser-8hz (R4; S4.3, plan _m2 with K10 of plan _s; design _response_j:36). The analyser keys on the vs3 scene MANDALA, WAV2
// looping, each phase from seek() (one track span). own: two no-press phases of JUMP_S s, the analyser ours, then vs3 (M-RG1's
// own), the larger maxSteps: what the scene shows with no switch at all (CP0: 4 per closed 1 s). Pattern A: Digit8 and Digit0
// (ours / vs3) in turn, a press every SWAP_MS for JUMP_S s. ruleA: maxSteps ≤ max(3, own) (the commits add no step beyond the
// scene's own light). Meter G over the commits, each at __lightGate.last less HOLD (a commit that turns vs3 on or off writes the
// gate HOLD late; HOLD is read from the app): g1, and reached (≥ 1 commit per 2 s, the CP0 record's HOLD line). Pattern B: Digit8
// and Digit9 (ours / donor) for B_S s: g3 (no commit while the vs2 mix moves, none ≤ 0.3 s after it rests); BLOCKED when the mix
// never moves, since g3 would pass over nothing. --control: tick's gate test bypassed for a pending pick in the served
// reactions.ts, so each press commits at once; pattern A alone, judged on gCaught (g1 fails). Meter L is reported there.
const GATE_MUTANT = ['/src/reactions.ts', 'now - gate.last >= GAP', 's.pick || now - gate.last >= GAP'] // the served text: tick's gate test
const KEYS_A = [{ key: 'Digit8', ms: 2 * SWAP_MS }, { key: 'Digit0', ms: 2 * SWAP_MS, offset: SWAP_MS }] // ours, vs3: a press every SWAP_MS
const KEYS_B = [{ key: 'Digit8', ms: 2 * SWAP_MS }, { key: 'Digit9', ms: 2 * SWAP_MS, offset: SWAP_MS }] // ours, donor
const B_S = 12
/** The scene at rest in `analyser` for the next phase: the last key's pick has committed or cleared, then the analyser is set
 *  directly (no key, no gate), SETTLE_S s, and seek(). */
async function rest(page, analyser) {
  await page.waitForFunction(() => __reactions.pick === null, null, { timeout: 10_000 })
  await page.evaluate((analyser) => __settings.patch({ analyser }), analyser)
  await page.waitForTimeout(SETTLE_S * 1000)
  await seek(page)
}
/** `keys` pressed for `seconds` from the analyser ours, the stage sampled meanwhile: the samples `xs`, the presses `n`, the
 *  commits `starts` (meter G, each less `holdS`), the vs2 mix `mix` and meter G `g` over them. */
async function pattern(page, keys, seconds, holdS) {
  await rest(page, 'ours')
  const [xs, n] = await Promise.all([sample(page, seconds), presses(page, keys, seconds)])
  const starts = startsOf(xs, true, holdS)
  const mix = xs.map(({ t, mix }) => ({ t, v: mix }))
  return { xs, n, starts, mix, g: gateMeter(starts, mix) }
}
async function analyser8hz({ page, port, control, dir }) {
  const served = control && (await mutant(page, ...GATE_MUTANT))
  const renderer = await looping(page, port, 'analyser-8hz', WAV2)
  const replaced = served ? served() : 0
  const holdS = await page.evaluate(async () => (await import('/src/reactions.ts')).HOLD)
  if (!(holdS > 0)) throw blocked('analyser-8hz: reactions.ts exports no HOLD (the CP0 verdict is HOLD, plan _f2)')
  await hold(page, MANDALA)
  await page.waitForFunction(() => __run.store.getSnapshot().compiling === null, null, { timeout: 120_000 })
  const ownBy = {}
  for (const a of control ? [] : ['ours', 'vs3']) {
    await rest(page, a)
    ownBy[a] = maxSteps(await sample(page, JUMP_S))
  }
  const own = control ? null : Math.max(...Object.values(ownBy))
  const A = await pattern(page, KEYS_A, JUMP_S, holdS)
  const B = control ? null : await pattern(page, KEYS_B, B_S, holdS)
  if (B && !B.mix.some((x, i) => i && x.v !== B.mix[i - 1].v)) throw blocked('analyser-8hz: pattern B: the vs2 mix never moved, so g3 proves nothing')
  const [t0, max] = [A.xs[0].t, maxSteps(A.xs)]
  const over = windows(A.xs).filter((x) => x.n > Math.max(3, own)) // ruleA's failing windows
  writeFileSync(join(dir, `samples${control ? '.control' : ''}.json`), JSON.stringify(A.xs.map((x) => [r4(x.t - t0), r4(x.y)]))) // pattern A, to read a failing window
  if (B) writeFileSync(join(dir, 'samples.b.json'), JSON.stringify(B.xs.map((x) => [r4(x.t - B.xs[0].t), x.mix, x.an]))) // pattern B: the vs2 mix and the analyser
  return {
    renderer,
    scene: MANDALA,
    track: basename(WAV2),
    hold: holdS,
    keys: { A: A.n, B: B?.n },
    mutant: replaced,
    own,
    ownBy,
    frames: A.xs.length,
    luma: r4(mean(A.xs)),
    maxStepsPerS: max,
    over: { windows: over.length, first: over.slice(0, 10).map((x) => [r4(x.t - t0), x.n]) },
    g: gJson(A.starts, A.g, t0),
    gB: B && gJson(B.starts, B.g, B.xs[0].t),
    frameMs: frameMs(A.xs),
    checks: control ? { gCaught: !A.g.g1 } : { ruleA: max <= Math.max(3, own), g1: A.g.g1, reached: A.g.perS.total >= 0.5, g3: B.g.g3 },
  }
}

// points-sum (S5.1, plan _n; design _response_f:28-31, _response_l:20): the overlay, the points and the reactions on ONE light-gate
// record. The toy held (toyOn), vjw.camPoints '1' before the page loads, the tracking fixture live (the real hand and face
// models), the camera picture hidden (L14: the meter reads the toy's points and the overlay, not the signer; so the overlay's look
// is WHITE with person 'off', which needs no picture, as overlay-8hz-off). The presses of react-8hz-sum for SUM_S, one whole loop of the
// fixture, so every hand and face that comes and goes does so once in the window. Meter L = the stage luma (ruleA). Meter G = the
// starts of the three features (g1, g2, g3, the mix as the react rows read it), and `reached`: each feature starts ≥ 1 run in the
// window. The points' starts = the distinct `at` of camera.ts `pts` slots (startsOf, who 'points'). --control: tick() called without the
// record in the served camera.ts, so the points keep a private gate (no YIELD, no write of gate.last): gCaught = g1 fails.
const SUM_S = PTS_ARM
const SUM_MUTANT = ['/src/camera/camera.ts', 'P.tick(pts, now / 1e3, gate)', 'P.tick(pts, now / 1e3)'] // the served text: Vite prints 1000 as 1e3
async function pointsSum({ page, port, mjpeg, control, dir }) {
  const served = control && (await mutant(page, ...SUM_MUTANT))
  await page.addInitScript(() => localStorage.setItem('vjw.camPoints', '1'))
  const patch = { ...WHITE, person: 'off' }
  await overlayOn(page, port, OV_LOOK, patch)
  const replaced = served ? served() : 0
  const renderer = await hardware(page, 'points-sum')
  await loadTrack(page, WAV)
  await page.evaluate(() => (__run.input.player.loop = true))
  const label = await toyOn(page, mjpeg)
  await page.evaluate(() => __run.camera.setVideo(false))
  const t = await page.evaluate(() => performance.now())
  if (!(await until(page, (t) => __run.camera.camPts.ts.at(-1) > t, t, FIRST_MS))) throw blocked(`points-sum: no points ${FIRST_MS} ms after the toy was held`)
  await page.waitForFunction(() => __run.overlay.camOverlayDrawn(), null, { timeout: 15_000 }).catch(() => {
    throw blocked('points-sum: no plate on stage in 15 s')
  })
  const [xs, keys] = await Promise.all([sample(page, SUM_S), presses(page, REACT['react-8hz-sum'].keys, SUM_S)])
  const t0 = xs[0].t
  const starts = startsOf(xs, true)
  const g = gateMeter(starts, xs.map(({ t, mix }) => ({ t, v: mix })))
  const n = Object.fromEntries(['overlay', 'points', 'react'].map((who) => [who, starts.filter((s) => s.who === who && s.t >= t0).length])) // the starts inside the window
  if (control && !n.points) throw blocked('points-sum --control: no points start in the window, so gCaught proves nothing')
  const max = maxSteps(xs)
  const over = windows(xs).filter((x) => x.n > 3) // rule (a)'s failing windows
  writeFileSync(join(dir, `samples${control ? '.control' : ''}.json`), JSON.stringify(xs.map((x) => [r4(x.t - t0), r4(x.y), x.on ? 1 : 0]))) // to read a failing window
  return {
    renderer,
    label,
    scene: TOY,
    video: false,
    look: OV_LOOK,
    patch,
    keys,
    g: gJson(starts, g, t0),
    starts: n,
    mutant: replaced,
    frames: xs.length,
    luma: r4(mean(xs)),
    maxStepsPerS: max,
    steps: steps(xs),
    over: { windows: over.length, first: over.slice(0, 10).map((x) => [r4(x.t - t0), x.n]) },
    frameMs: frameMs(xs),
    load: loadAvg(),
    checks: control ? { gCaught: !g.g1 } : { ruleA: max <= 3, g1: g.g1, g2: g.g2, g3: g.g3, reached: Object.values(n).every((c) => c >= 1) },
  }
}

const ROWS = {
  selftest: { run: selftest },
  smoke: { run: smoke, browser: true },
  'base-8hz': { run: base8hz, browser: true, control: true },
  pin: { run: pin, browser: true, control: true, capture: true },
  'overlay-8hz': { run: (o) => base8hz(o, WHITE), browser: true, control: true },
  'overlay-8hz-off': { run: (o) => base8hz(o, { ...WHITE, person: 'off' }), browser: true, control: true },
  'overlay-survive': { run: overlaySurvive, browser: true, control: true },
  'overlay-G': { run: overlayG, browser: true, control: true },
  'overlay-ctx': { run: overlayCtx, browser: true },
  'overlay-ctx-points': { run: (o) => overlayCtx(o, true), browser: true },
  'overlay-fail': { run: overlayFail, browser: true },
  'overlay-still-ai': { run: overlayStillAi, browser: true, control: true },
  'overlay-rec': { run: overlayRec, browser: true, control: true },
  'overlay-rows': { run: overlayRows, browser: true, control: true },
  'overlay-still': { run: overlayStill, browser: true, control: true },
  'overlay-cost': { run: overlayCost, browser: true },
  'overlay-g1': { run: overlayG1, browser: true },
  'lane-pin': { run: lanePin, browser: true, control: true, capture: true },
  'points-rate': { run: pointsRate, browser: true, control: true, fixture: tracking },
  'points-sweep': { run: pointsSweep, browser: true, control: true, fixture: tracking },
  'points-off': { run: pointsOff, browser: true, control: true, fixture: tracking },
  'm-rg1': { run: mRg1, browser: true },
  'm-rg5': { run: mRg5, browser: true },
  'm-rg6': { run: mRg6, browser: true },
  'react-8hz': { run: (o) => base8hz(o, null, REACT['react-8hz']), browser: true, control: true },
  'react-8hz-sum': { run: (o) => base8hz(o, WHITE, REACT['react-8hz-sum']), browser: true, control: true },
  'react-4pad': { run: (o) => base8hz(o, null, REACT['react-4pad']), browser: true },
  'react-8hz-level': { run: reactLevel, browser: true, control: true },
  'react-reach': { run: reactReach, browser: true, control: true },
  'react-keys': { run: reactKeys, browser: true, control: true, mutants: KEY_MUTANTS },
  'analyser-8hz': { run: analyser8hz, browser: true, control: true },
  'points-sum': { run: pointsSum, browser: true, control: true, fixture: tracking },
}

// The points worker's wasm prints this on stderr and Chrome reports it as a console error (tracking S3.3): not counted.
const XNNPACK = 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.'
/** A browser row: the fixtures, the Vite server (HMR off: one app instance), Chrome with the fake camera; all closed after. */
async function inBrowser(run, { root, port, dir, control, capture, sha, fixture = person, opt }) {
  const mjpeg = fixture()
  const server = await createServer({ root, cacheDir: join(OUT, 'vite-cache'), logLevel: 'warn', server: { port, strictPort: true, hmr: false } })
  const browsers = []
  try {
    await audio(server)
    await server.listen().catch((e) => {
      throw blocked(`port ${port}: ${e.message}`)
    })
    // The fake camera only: there is no launch without these flags, so the real camera is never opened.
    const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${mjpeg}`, '--disable-audio-output']
    const errors = []
    // Each page in its own Chrome: pin --capture's second pass then starts as cold as a compare run (one Chrome a run).
    const newPage = async () => {
      const browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch((e) => {
        throw blocked(`chrome: ${e.message}`)
      })
      browsers.push(browser)
      const page = await (await browser.newContext({ permissions: ['camera'] })).newPage()
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => m.type() === 'error' && m.text() !== XNNPACK && errors.push(m.text()))
      return page
    }
    return { ...(await run({ page: await newPage(), newPage, port, dir, mjpeg, control, capture, sha, opt })), errors: errors.slice(0, 5), errorCount: errors.length }
  } finally {
    for (const b of browsers) await b.close()
    await server.close()
  }
}

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { control: { type: 'boolean' }, mutant: { type: 'string' }, capture: { type: 'boolean' }, root: { type: 'string' }, port: { type: 'string' }, arm: { type: 'string' }, pin: { type: 'string' }, every: { type: 'string' }, limit: { type: 'string' } } })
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
  if (opt.capture && (!r.capture || opt.control)) throw blocked(`${row} has no --capture${opt.control ? ' with --control' : ''}`)
  const named = Object.keys(r.mutants ?? {})
  if (opt.mutant && !(opt.control && named.includes(opt.mutant))) throw blocked(`${row}: --mutant ${opt.mutant} needs --control and one of: ${named.join(', ') || '(none: this row has one control)'}`)
  mkdirSync(dir, { recursive: true })
  report = r.browser ? await inBrowser(r.run, { root, port, dir, control: !!opt.control, capture: !!opt.capture, sha, fixture: r.fixture, opt }) : await r.run()
  verdict = report.blocked ? 'BLOCKED' : !Object.values(report.checks).every(Boolean) ? 'FAIL' : report.unknown?.length ? 'UNKNOWN' : 'PASS'
} catch (e) {
  verdict = e.blocked || opt.control ? 'BLOCKED' : 'FAIL' // a --control that crashed proves nothing; its 1 = mutant not caught
  report.error = e.message ?? String(e)
}
const line = JSON.stringify({ row, verdict, sha, renderer: report.renderer ?? null, control: !!opt.control, capture: !!opt.capture, ...report })
if (existsSync(dir)) writeFileSync(join(dir, `${row}${opt.control ? `.control${opt.mutant ? `.${opt.mutant}` : ''}` : opt.capture ? '.capture' : ''}.json`), `${line}\n`)
console.log(line)
process.exit({ PASS: 0, FAIL: 1, BLOCKED: 2, UNKNOWN: 3 }[verdict])
