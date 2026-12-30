// From web/: OUT=/abs CLIP=/abs MJPEG=/abs WAV=/abs node scripts/camera-frames-runner.mjs T13 --duration 60
// Camera fixture: person.mp4 / person.mjpeg, T. Frei (CC BY-SA 4.0), as documented in overlay-runner.mjs.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const { positionals: [row], values } = parseArgs({ allowPositionals: true, options: {
  record: { type: 'boolean' }, duration: { type: 'string', default: '60' }, control: { type: 'boolean' },
} })
const { OUT: out, CLIP: clip, MJPEG: mjpeg, WAV: wav } = process.env
const duration = Number(values.duration)
const viewport = { width: 1152, height: 648 }
const scene = 'builtin:primitiv-logik'
const report = { row, status: 'UNKNOWN', sha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  dirty: !!execFileSync('git', ['status', '--porcelain', '--', 'scripts/camera-frames-runner.mjs'], { encoding: 'utf8' }).trim(),
  viewport, fixtures: { clip, mjpeg, wav }, errors: [] }
const fake = row === 'T12'
const control = row === 'T13' && values.control
const long = { timeout: 45000 }
const quantiles = xs => {
  const sorted = [...xs].sort((a, b) => a - b)
  return Object.fromEntries([50, 95, 99].map(p => [`p${p}`, sorted[Math.ceil(sorted.length * p / 100) - 1] ?? null]))
}
const gaps = stamps => stamps.slice(1).map((stamp, i) => stamp - stamps[i])
const png = (name, data) => {
  const bytes = Buffer.from(data, 'base64')
  assert(bytes.length > 1024, `${name} looks blank`)
  writeFileSync(join(out, name + '.png'), bytes)
}
const hook = (source, needle, extra) => {
  assert.equal(source.split(needle).length, 2, `Probe moved or ambiguous: ${needle}`)
  return source.replace(needle, extra)
}
let page, vite, browser, cacheDir
try {
  assert(out && isAbsolute(out), 'Set an absolute OUT path')
  mkdirSync(out, { recursive: true })
  assert(['T1', 'T3', 'T4', 'T6', 'T10', 'T11', 'T12', 'T13'].includes(row), 'Choose a Chrome row T1, T3, T4, T6, T10, T11, T12 or T13')
  assert(Number.isFinite(duration) && duration > 0, 'Duration must be a positive number')
  assert(!values.control || control, '--control is a T13 diagnostic only')
  for (const [key, file] of [['CLIP', clip], ['WAV', wav], ...(fake ? [['MJPEG', mjpeg]] : [])]) {
    assert(file && isAbsolute(file) && statSync(file).isFile(), `Set an absolute path for ${key}`)
  }
  cacheDir = mkdtempSync(join(tmpdir(), 'camera-frames-'))
  vite = await createServer({
    cacheDir, server: { host: '127.0.0.1', port: 0, hmr: false },
    plugins: [{ name: 'camera-frames-evidence', enforce: 'pre', transform(code, id) {
      const filename = id.split('?')[0]
      if (filename.endsWith('/src/app.ts')) {
        const meter = 'governor.frame(now, performance.now() - start, gpuMs.get(id))'
        const measured = hook(code, meter, `${meter}; window.__cfDraw?.(now, shot, performance.now() - start, gpuMs.get(id), f, src)`)
        if (row !== 'T10' && row !== 'T12' && row !== 'T4') return measured
        const light = 'lightFrame(lightGate, now / 1000, donorMix, donorOn, RAMP, camPoints, keys)'
        return hook(measured, light, 'window.__cfBeforeLight?.(now / 1000); ' + light)
      }
      if (row === 'T13' && filename.endsWith('/src/gl/engine.ts')) {
        // poll() precedes drawScene(). Track the exact first query before a scene has a rolling median.
        const submitted = hook(code, 't.flight.push(q)', `t.flight.push(q)
          if (window.cf?.measure && !gpuMs.has(id)) {
            window.cf.pending.set(q, { id, index: window.cf.samples.length })
          }`)
        const polled = hook(submitted, 'if (disjoint) continue', `const pending = window.cf?.pending.get(q)
          window.cf?.pending.delete(q)
          if (disjoint) continue`)
        return hook(polled, 'read = true', `read = true
          if (pending && pending.id === id) {
            const s = window.cf.samples[pending.index]
            if (s && (s.shot[1] ?? s.shot[0]) === id && s.gpu === undefined) s.resolvedGpu = t.ms.at(-1)
          }`)
      }
      if (filename.endsWith('/src/camera/camera.ts')) {
        const callback = 'camStat.captureTime ||= typeof meta.captureTime'
        const publish = 'pair = r.stamp'
        let measured = hook(hook(code, callback, 'window.__cfEvent?.("callback", meta.mediaTime); ' + callback),
          publish, publish + '; window.__cfEvent?.("publication", r.stamp)')
        if (row !== 'T12') return measured
        const reply = 'accept(l, h, m, performance.now())'
        measured = hook(measured, reply, 'if (!window.__cfMaskReply?.(m, () => ' + reply + ')) ' + reply)
        measured = hook(measured, 'rgb: pairing ? vf.clone() : undefined',
          'rgb: pairing ? (window.__cfRetain?.(vf.clone()) ?? vf.clone()) : undefined')
        measured = hook(measured, 'r?.rgb?.close()', 'window.__cfRelease?.(r?.rgb); r?.rgb?.close()')
        const upload = 'copyFrame(cam.tex, src, w, h, cam)'
        return hook(measured, upload, 'window.__cfBeforeUpload?.(); ' + upload)
      }
      if (filename.endsWith('/src/camera/overlay.ts') && row !== 'T13') {
        const plate = 'if (!sw.k) return copy({ uSrc: scene, uRes })'
        const measured = hook(code, plate, plate +
          '; window.__cfPlate?.(drawTime, sw.shown, person(sw.shown, applied), clipStatus())')
        if (row !== 'T10' && row !== 'T4') return measured
        const uniforms = 'uScene: scene, uCam: picture.tex, uMask: cam.mask, uRef: cam.ref,'
        return hook(measured, uniforms, 'uScene: scene, uCam: window.__cfRGB ?? picture.tex, uMask: window.__cfMatte ?? cam.mask, uRef: cam.ref,')
      }
    } }],
  })
  await vite.listen()
  const url = vite.resolvedUrls.local[0]
  const args = ['--mute-audio', '--disable-audio-output']
  if (fake) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${mjpeg}`)
  browser = await chromium.launch({ channel: 'chrome', headless: true, args })
  page = await browser.newPage({ viewport, deviceScaleFactor: 1, permissions: fake ? ['camera'] : [] })
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('console', m => {
    if (m.type() !== 'error' || m.text() === 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') return
    if (row === 'T12' && m.text().includes('cam: upload threw') && m.text().includes('CF injected RGB upload failure')) {
      report.uploadErrors = (report.uploadErrors ?? 0) + 1
    } else {
      report.errors.push(m.text())
    }
  })
  await page.addInitScript(allowFake => {
    window.deviceRequests = []
    const media = navigator.mediaDevices
    const getUserMedia = media.getUserMedia.bind(media)
    const enumerate = media.enumerateDevices.bind(media)
    media.enumerateDevices = async () => allowFake ? (await enumerate()).filter(d => d.kind === 'videoinput') : []
    media.getUserMedia = async constraints => {
      deviceRequests.push(constraints)
      if (allowFake && constraints.video && !constraints.audio) return getUserMedia(constraints)
      throw new Error('Device access forbidden in this Chrome row')
    }
  }, fake)
  await page.route('**/*', route => {
    const target = route.request().url()
    if (!target.startsWith(url)) {
      report.errors.push('Unexpected network request ' + target)
      return route.abort()
    }
    const path = new URL(target).pathname
    if (path === '/__marks') return route.fulfill({ json: null })
    if (path === '/__performer.mp4') return route.fulfill({ path: clip, contentType: 'video/mp4' })
    if (path === '/__audio.wav') return route.fulfill({ path: wav, contentType: 'audio/wav' })
    return route.continue()
  })
  await page.goto(url + (row === 'T13' || row === 'T3' ? '' : '?debug'))
  await connect()
  if (row === 'T1') await privacy()
  else if (row === 'T13') await performanceRow()
  else if (row === 'T3' || row === 'T4') await creative()
  else if (row === 'T6' || row === 'T11') await layout()
  else await stress()
  report.deviceRequests = await page.evaluate(() => deviceRequests)
  if (!fake) assert.deepEqual(report.deviceRequests, [])
  assert.deepEqual(report.errors, [])
  report.status = control ? 'CONTROL' : 'PASS'
} catch (error) {
  report.failure = error.stack ?? String(error)
  report.status = 'FAIL'
  console.error(report.failure)
  process.exitCode = 1
} finally {
  if (out && isAbsolute(out)) writeFileSync(join(out, control ? 'T13-control.json' : `${row}.json`), JSON.stringify(report, null, 2) + '\n')
  try { await browser?.close() } finally {
    try { await vite?.close() } finally { if (cacheDir) rmSync(cacheDir, { recursive: true, force: true }) }
  }
}

async function connect() {
  await page.evaluate(async () => {
    const [camera, overlay, { store }, app, engine, frames, audio] = await Promise.all(
      ['/src/camera/camera.ts', '/src/camera/overlay.ts', '/src/store.ts', '/src/app.ts',
        '/src/gl/engine.ts', '/src/camera/frameSettings.ts', '/src/audio/input.ts'].map(path => import(path)),
    )
    window.cf = { camera, overlay, store, app, engine, frames, audio, samples: [], events: [], pending: new Map() }
    window.__cfEvent = (type, data) => {
      if (cf.measure) cf.events.push({ type, t: performance.now(), data })
    }
    window.__cfPlate = (t, look, mode, stamp) => {
      if (cf.measure || cf.job) cf.plate = { t, look, mode, stamp }
    }
    window.__cfDraw = (t, shot, cpu, gpu, f, src) => {
      const c = cf
      if (!c.measure && !c.job) return
      const s = c.overlay.frameStatus()
      const drawn = c.overlay.camOverlayDrawn()
      const plate = c.plate?.t === f.time ? c.plate : null
      if (c.measure) {
        if (c.flashSeen) {
          const counts = new Map()
          for (const stamp of window.__flash) counts.set(stamp, (counts.get(stamp) ?? 0) + 1)
          for (const [stamp, n] of counts) c.flashSeen.set(stamp, Math.max(c.flashSeen.get(stamp) ?? 0, n))
        }
        const { drops, scale, gpuCostMs, webgpuMs } = c.app.governor
        c.samples.push({ t, cpu, gpu, gpuCostMs, webgpuMs, drops, scale, shot: [shot.from, shot.to], dt: f.dt,
          bass: src.bass, mid: src.mid, treb: src.treb, onset: src.onset, clipTime: c.camera.video.currentTime,
          k: s.k, drawn, pairId: s.pairId, rgbId: s.rgbId, ageMs: s.ageMs, ready: s.maskReady,
          revision: s.revision, appliedRevision: s.appliedRevision, applied: s.applied,
          start: c.overlay.camOverlaySwitch().started, dir: c.overlay.camOverlaySwitch().dir, gate: window.__lightGate?.last,
          reaction: window.__reactions ? Object.values(window.__reactions.r).map(r => r.at) : null,
          generation: s.generation, epoch: s.epoch, mode: c.store.getSnapshot().quality, plate })
      }
      if (c.job && !c.job.result && (!c.job.predicate || c.job.predicate(s, drawn, shot, plate))) {
        const { stage } = c.engine
        c.job.result = { ...s, drawn, plate, t, cpu, shot, width: stage.width, height: stage.height,
          rate: c.camera.video.playbackRate, png: stage.toDataURL('image/png').split(',')[1] }
      }
    }
  })
  if (await page.evaluate(() => cf.store.getSnapshot().needsStart)) await page.click('button.start')
  await page.waitForFunction(() => {
    const s = cf.store.getSnapshot()
    return !s.needsStart && s.compiling === null && s.edited !== ''
  }, null, { timeout: 120000 })
}

async function chooseScene(id = scene) {
  if (!await page.evaluate(() => cf.store.getSnapshot().hold)) await page.keyboard.press('Space')
  await page.evaluate(id => cf.app.cutTo(id, ''), id)
  await page.waitForFunction(id => {
    const s = cf.store.getSnapshot()
    return s.hold && s.edited === id && s.compiling === null
  }, id, long)
}

async function fileInput(time) {
  await page.evaluate(async time => {
    const blob = await (await fetch('/__performer.mp4')).blob()
    await cf.camera.selectCamera(new File([blob], 'person.mp4', { type: 'video/mp4' }))
    cf.camera.setVideo(true)
    cf.camera.video.playbackRate = 1
    if (time) cf.camera.video.currentTime = time
  }, time)
  await page.waitForFunction(() => cf.camera.camSource.kind === 'clip' && cf.overlay.frameStatus().videoReady, null, long)
}

async function audioInput() {
  await page.evaluate(async () => {
    const blob = await (await fetch('/__audio.wav')).blob()
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([blob], 'synthetic.wav', { type: 'audio/wav' }))
    document.dispatchEvent(new DragEvent('drop', { dataTransfer }))
    cf.audio.player.loop = true
  })
  await page.waitForFunction(() => cf.audio.player.currentTime > 0 &&
    !cf.audio.player.paused && cf.store.getSnapshot().source?.kind === 'file', null, long)
}

async function configure(look, frame) {
  await page.evaluate(() => cf.overlay.setCamOverlay(false))
  await page.waitForFunction(() => cf.overlay.frameStatus().k === 0, null, long)
  await page.evaluate(({ look, frame }) => {
    cf.overlay.setCamLook(look)
    if (frame) cf.overlay.setFrame(frame)
    cf.overlay.setCamOverlay(true)
  }, { look, frame })
}

async function live() {
  await page.waitForFunction(() => {
    const s = cf.overlay.frameStatus()
    return s.k === 1 && s.look === s.shown && s.revision === s.appliedRevision && cf.overlay.camOverlayDrawn() &&
      (s.needsMask ? s.maskReady && s.pairId === s.rgbId : s.videoReady)
  }, null, long)
}

function inspector() {
  return page.getByRole('complementary', { name: 'Camera frame' })
}

async function openEditor() {
  await page.mouse.move(200, 60)
  await page.getByRole('button', { name: 'Edit camera frame' }).click()
  await inspector().waitFor()
}

async function closeEditor() {
  await inspector().getByRole('button', { name: 'Close camera frame' }).click()
  await inspector().waitFor({ state: 'detached' })
  assert.equal(await page.locator('.cf-guides').count(), 0)
}

function status() {
  return page.evaluate(() => cf.overlay.frameStatus())
}

function portrait() {
  return { x: .333, y: .52, width: .31, height: .72, shape: 'rounded', radius: .2, feather: .008,
    zoom: 1, panX: -.96, panY: .15, background: 'color', swatch: '#12454A', edge: -.06, softness: .11 }
}

async function privacy() {
  const initial = await status()
  assert(!initial.on && !initial.videoReady && initial.k === 0)
  await openEditor()
  assert.equal(await inspector().getByRole('status').textContent(), 'Camera off')
  const select = inspector().getByRole('combobox', { name: 'Look' })
  const picks = await select.locator('option').evaluateAll(nodes => nodes.map(n => n.value))
  assert.deepEqual(picks, ['DJ', 'corner', 'card', 'window', 'half', 'cutout', 'custom'])
  for (const pick of picks) {
    await select.selectOption(pick)
    await closeEditor()
    const closed = await status()
    assert.equal(closed.look, pick)
    assert(!closed.on && closed.k === 0 && !closed.videoReady)
    await openEditor()
    assert.equal(await select.inputValue(), pick)
  }
  await closeEditor()
  assert.deepEqual(await page.evaluate(() => deviceRequests), [])
  await fileInput(67)
  await configure('custom', portrait())
  await live()
  await page.evaluate(() => cf.camera.setVideo(false))
  await openEditor()
  await inspector().getByText('Picture hidden', { exact: true }).waitFor()
  const hidden = await status()
  assert(hidden.on && !hidden.videoReady && !hidden.maskReady && hidden.k === 0)
  assert(!await page.evaluate(() => cf.overlay.camOverlayDrawn()))
  report.hiddenResetStage = await stagePng('hidden-before-reset', { hidden: true })
  await inspector().getByRole('button', { name: 'Reset custom' }).click()
  assert.deepEqual((await status()).requested, await page.evaluate(() => cf.frames.defaults))
  await closeEditor()
  assert((await status()).on)
  await page.evaluate(frame => cf.overlay.setFrame(frame), portrait())
  await chooseScene('builtin:tunnel')
  assert.deepEqual((await status()).requested, portrait())
  assert.deepEqual(await page.evaluate(() => deviceRequests), [])
  await page.reload()
  await connect()
  const reloaded = await status()
  assert.deepEqual(reloaded.requested, portrait())
  assert.equal(reloaded.look, 'custom')
  assert(reloaded.on && !reloaded.videoReady && !reloaded.maskReady && reloaded.k === 0)
  assert.equal(await page.evaluate(() => cf.camera.camSource.kind), 'off')
  report.privacy = { initial, picks, hidden, reloaded }
  report.privacy.hiddenStage = await stagePng('reloaded-hidden', { hidden: true })
}

async function performanceRow() {
  assert.equal(duration, 60, 'T13 requires a 60-second sample')
  await audioInput()
  await fileInput(4)
  // Keep FILE and the identical live-camera playlist. Only the masked overlay is absent in the diagnostic arm.
  if (control) {
    report.control = 'FILE, no overlay'
    assert(!(await status()).on && !await inspector().count())
  } else {
    await configure('custom', portrait())
    await live()
  }
  await page.waitForFunction(() => cf.camera.video.currentTime >= 8 && !cf.camera.video.seeking, null, long)
  report.defaults = await page.evaluate(() => {
    const s = cf.store.getSnapshot()
    return { quality: s.quality, profile: s.profile, picked: s.profilePicked, autopilot: s.autopilot, hold: s.hold,
      rates: [cf.camera.video.playbackRate, cf.audio.player.playbackRate], output: [cf.engine.stage.width, cf.engine.stage.height] }
  })
  assert.equal(report.defaults.quality, '60-adaptive')
  assert.equal(report.defaults.autopilot.mode, 'bars')
  assert(!report.defaults.hold && !report.defaults.picked)
  assert.deepEqual(report.defaults.rates, [1, 1])
  await page.evaluate(() => {
    cf.postedBefore = cf.camera.camMask.frames
    cf.measure = true
  })
  await page.waitForFunction(ms => cf.samples.length > 1 && cf.samples.at(-1).t - cf.samples[0].t >= ms,
    duration * 1000, { timeout: (duration + 15) * 1000, polling: 250 })
  const data = await page.evaluate(async () => {
    cf.measure = false
    const posted = cf.camera.camMask.frames - cf.postedBefore
    for (let i = 0; i < 16 && cf.pending.size; i++) await new Promise(requestAnimationFrame)
    return { samples: cf.samples, events: cf.events, replies: cf.camera.camMask.ts, posted }
  })
  const { samples, events, replies, posted } = data
  const from = samples[0].t, to = samples.at(-1).t
  const seconds = (to - from) / 1000
  const inside = t => t >= from && t <= to
  const pub = events.filter(e => e.type === 'publication' && inside(e.t))
  const distinct = new Set(pub.map(e => e.data.id))
  const lit = samples.filter(s => s.drawn && s.k > 0)
  const displayed = new Set(lit.map(s => s.pairId))
  const incoming = samples.map(s => s.shot[1] || s.shot[0])
  // Retain the governor's real-time reading. Replace only its no-median GL zero with that draw's resolved query.
  const billed = samples.map(s => s.gpu == null ? s.resolvedGpu + s.webgpuMs : s.gpuCostMs)
  report.timing = { seconds, posted, callback: events.filter(e => e.type === 'callback' && inside(e.t)).length,
    replies: replies.filter(inside).length, publications: distinct.size, publishedHz: distinct.size / seconds,
    displayed: displayed.size, displayedHz: displayed.size / seconds, draws: samples.length,
    intervalMs: quantiles(gaps(samples.map(s => s.t))), cpuMs: quantiles(samples.map(s => s.cpu)),
    governorGpuMs: quantiles(samples.map(s => s.gpuCostMs)), missingGpu: samples.filter(s => !Number.isFinite(s.gpu)).length,
    billedGpuMs: quantiles(billed), unresolvedGpu: billed.filter((ms, i) =>
      !Number.isFinite(ms) || !Number.isFinite(samples[i].gpuCostMs) || !Number.isFinite(samples[i].gpu ?? samples[i].resolvedGpu)).length,
    late: samples.at(-1).drops - samples[0].drops,
    lateEvents: samples.flatMap((s, i) => i > 0 && s.drops > samples[i - 1].drops ?
      [{ t: s.t, sinceStartMs: s.t - from, intervalMs: s.t - samples[i - 1].t, shot: s.shot }] : []),
    scenes: [...new Set(incoming)], lit: lit.length,
    invalidLit: lit.filter(s => !s.ready || s.pairId <= 0 || s.pairId !== s.rgbId || s.ageMs < 0 || s.ageMs >= 250).length,
    onsetDraws: samples.filter(s => s.onset > 0).length,
    bandRanges: Object.fromEntries(['bass', 'mid', 'treb'].map(b => {
      const v = samples.map(s => s[b])
      return [b, Math.max(...v) - Math.min(...v)]
    })) }
  report.samples = samples
  report.events = events
  const t = report.timing
  assert(t.callback > 0, 'Missing FILE callbacks')
  assert(t.invalidLit === 0 && t.scenes.length > 0 && t.onsetDraws > 0 &&
    Object.values(t.bandRanges).every(v => v > 0), 'Pairing, autopilot or audio probe failed')
  assert(samples.every(s => s.mode === '60-adaptive') && samples.at(-1).clipTime - samples[0].clipTime >= duration - 1,
    'Timed interval requires adaptive output and real-time clip movement')
  if (control) {
    assert(!t.lit && !t.publications && !t.unresolvedGpu && samples.every(s => !s.drawn && s.k === 0))
    return
  }
  assert(t.posted > 0 && t.replies > 0 && t.publications > 0 && t.displayed > 0, 'Missing camera probe activity')
  assert(t.unresolvedGpu === 0 && t.late === 0 && t.billedGpuMs.p95 <= 5 && t.publishedHz >= 24,
    'T13 exceeded the late/billed budget or missed the 24 Hz publication floor')
  const selectQuality = async mode => {
    await page.keyboard.press('KeyQ')
    await page.waitForFunction(mode => cf.store.getSnapshot().quality === mode, mode, long)
  }
  for (const mode of ['60-full', '30', '60-adaptive']) await selectQuality(mode)
  await page.evaluate(() => cf.app.switchProfile())
  report.profileSwitch = await page.evaluate(() => {
    const { profile, profilePicked } = cf.store.getSnapshot()
    return { profile, profilePicked }
  })
  assert(report.profileSwitch.profile !== report.defaults.profile && report.profileSwitch.profilePicked)
  await page.evaluate(() => cf.app.switchProfile())
  const autopilot = page.locator('[popovertarget="pop-auto"]')
  await autopilot.click()
  const secondsField = page.locator('#pop-auto').getByRole('spinbutton', { name: 'Seconds' })
  await secondsField.fill('10')
  await secondsField.press('Enter')
  await page.keyboard.press('Escape')
  report.autopilot = await page.evaluate(() => {
    const { edited, autopilot, hold } = cf.store.getSnapshot()
    return { edited, autopilot, hold }
  })
  assert.equal(report.autopilot.autopilot.mode, 'seconds')
  assert.equal(report.autopilot.autopilot.seconds, 10)
  assert(!report.autopilot.hold)
  await page.waitForFunction(id => cf.store.getSnapshot().edited !== id, report.autopilot.edited, { timeout: 20000 })
  report.autopilot.after = await page.evaluate(() => cf.store.getSnapshot().edited)
}

async function stagePng(name, criteria) {
  await page.evaluate(criteria => {
    cf.job = {
      predicate(s, drawn, shot, plate) {
        const { video } = cf.camera
        if (criteria.hidden) return !drawn && !plate && s.k === 0 && !s.maskReady
        if (criteria.scene && (shot.from !== criteria.scene || shot.to !== null)) return false
        return drawn && plate && s.k === 1 && s.look === s.shown && s.revision === s.appliedRevision && !video.seeking &&
          (s.needsMask ? s.maskReady && s.pairId === s.rgbId : s.videoReady) &&
          (criteria.time === undefined || Math.abs(s.mediaTime - criteria.time) <= criteria.tolerance)
      },
    }
  }, criteria)
  await page.waitForFunction(criteria => cf.job.result || (criteria.time !== undefined && !cf.camera.video.seeking &&
    cf.camera.video.currentTime > criteria.time + .5), criteria, long)
  const result = await page.evaluate(() => {
    const result = cf.job.result
    cf.job = null
    return result
  })
  if (!result) return null
  const { png: bytes, ...capture } = result
  png(name, bytes)
  return capture
}

async function captureAt(name, time, exact = false) {
  if (exact) time = Math.round(time * 30) / 30
  for (const rate of exact ? [.5, .35, .25, .2] : [1, .5, .35]) {
    await page.evaluate(async ({ time, rate }) => {
      const { video } = cf.camera
      video.playbackRate = rate
      video.currentTime = Math.max(.01, time - 1.55)
      await video.play()
    }, { time, rate })
    const capture = await stagePng(name, { scene, time, tolerance: exact ? .012 : .19 })
    if (capture) {
      report.captures[name] = { target: time, ...capture }
      return capture
    }
  }
  assert.fail(`No completed ${name} draw near ${time}s`)
}

function sheet(names, graph, name) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
    ...names.flatMap(n => ['-i', join(out, n + '.png')]), '-filter_complex', graph,
    '-frames:v', '1', '-threads', '1', join(out, name + '.png')])
}

async function creative() {
  report.captures = {}
  await chooseScene()
  await fileInput()
  const p = portrait()
  const band = { ...p, x: .5, y: .5, width: .8, height: .22, shape: 'rect', feather: 0,
    panX: 0, panY: -.24, background: 'camera' }
  const free = { ...p, x: .5, y: .5, width: 1, height: 1, shape: 'rect', feather: 0,
    zoom: 1, panX: 0, panY: 0, background: 'scene', edge: -.38, softness: .14 }
  await configure('custom', p)
  await openEditor()
  await live()
  await captureAt('A-stage', 2.5)
  await inspector().getByText('Live', { exact: true }).waitFor()
  // T4 needs the debug light probes later. Omit their meters only for the editor still.
  await page.screenshot({ path: join(out, 'A-editor.png'), style: '.debug { display: none !important }' })
  assert.equal(await inspector().getByRole('status').textContent(), 'Live')
  await closeEditor()
  await configure('custom', band)
  await captureAt('B-camera-band', 107)
  await configure('custom', { ...free, x: .42, y: .42, width: .84, height: .84 })
  await captureAt('C-scene-cutout', 2.55)
  assert.deepEqual(['A-stage', 'B-camera-band', 'C-scene-cutout'].map(n => report.captures[n].applied.background),
    ['color', 'camera', 'scene'])
  sheet(['A-editor', 'B-camera-band', 'C-scene-cutout'],
    '[0:v]scale=576:324[a];[1:v]scale=576:324[b];[2:v]scale=576:324[c];[a][b][c]xstack=inputs=3:layout=0_162|576_0|576_324:fill=0x101110', 'ABC-contact')

  const frames = []
  for (const [pose, time] of [['rest', 76.77], ['reach', 71.7], ['travel', 71.37]]) {
    const legacy = `D-${pose}-legacy`, custom = `D-${pose}-custom`
    await configure('cutout')
    const a = await captureAt(legacy, time, true)
    await configure('custom', free)
    const b = await captureAt(custom, time, true)
    assert.equal(a.mediaTime, b.mediaTime, `Matched media time for ${pose}`)
    assert.deepEqual([a.width, a.height], [b.width, b.height], `Matched canvas for ${pose}`)
    frames.push(legacy, custom)
  }
  const positions = frames.map((_, i) => `${(i % 2) * 576}_${Math.floor(i / 2) * 324}`)
  sheet(frames, frames.map((_, i) => `[${i}:v]scale=576:324[v${i}]`).join(';') + ';' +
    frames.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=6:layout=${positions.join('|')}`, 'D-contact')
  // Five matching 1:1 samples per pose. Keep the full stills to inspect outside the sample regions.
  // Centers in the matched 1152×648 stage images, in detailRows order.
  for (const [pose, points] of [
    ['rest', [[192, 96], [278, 214], [250, 350], [260, 498], [302, 332]]],
    ['reach', [[196, 104], [364, 228], [328, 328], [588, 484], [770, 446]]],
    ['travel', [[176, 96], [350, 214], [310, 314], [520, 474], [672, 428]]],
  ]) {
    const { width, height } = report.captures[`D-${pose}-custom`]
    assert.deepEqual([width, height], [1152, 648])
    const filters = [0, 1].map(i => `[${i}:v]split=5` + points.map((_, j) => `[p${i}-${j}]`).join(''))
    const inputs = [], layout = []
    for (const [j, [x, y]] of points.entries()) {
      for (const i of [0, 1]) {
        const tag = `[c${i}-${j}]`
        filters.push(`[p${i}-${j}]crop=256:192:${x - 128}:${y - 96}${tag}`)
        inputs.push(tag)
        layout.push(`${256 * i}_${192 * j}`)
      }
    }
    sheet([`D-${pose}-legacy`, `D-${pose}-custom`], filters.join(';') + ';' + inputs.join('') +
      `xstack=inputs=10:layout=${layout.join('|')}`, `D-${pose}-details`)
  }
  report.detailRows = ['hair and piano lid', 'nose', 'shoulder', 'sleeve', 'fingertips']
  report.projection = await page.evaluate(() => {
    const { camera, engine: { stage }, overlay, frames } = cf
    const { w, h } = camera.cam
    const legacy = overlay.plateUniforms(overlay.LOOKS.cutout, 1, { w: stage.width, h: stage.height }, { w, h, mirror: false }).uXf
    const custom = frames.transform(overlay.frameStatus().applied, stage.width, stage.height, w / h)
    return { legacy, custom }
  })
  assert(report.projection.legacy.every((v, i) => Math.abs(v - report.projection.custom[i]) < 1e-7))
  await page.evaluate(() => cf.camera.setVideo(false))
  report.hidden = await stagePng('hidden-stage', { hidden: true })
  assert(report.hidden.on && !report.hidden.drawn && !report.hidden.videoReady)
  if (row === 'T4') {
    await page.evaluate(() => cf.camera.setVideo(true))
    await pixelControl()
    await rapidEdits()
  }
}

async function geometry(name) {
  await page.waitForFunction(() => {
    const guide = document.querySelector('.cf-guides')?.getBoundingClientRect()
    const stage = cf.engine.stage.getBoundingClientRect()
    if (!guide) return false
    const k = Math.min(stage.width / cf.engine.stage.width, stage.height / cf.engine.stage.height)
    return Math.abs(guide.width - cf.engine.stage.width * k) <= 1 &&
      Math.abs(guide.height - cf.engine.stage.height * k) <= 1
  }, null, long)
  const result = await page.evaluate(() => {
    const { stage } = cf.engine
    const b = stage.getBoundingClientRect()
    const k = Math.min(b.width / stage.width, b.height / stage.height)
    const width = k * stage.width, height = k * stage.height
    const x = b.x + (b.width - width) / 2, y = b.y + (b.height - height) / 2
    const f = cf.overlay.frameStatus().requested
    const { width: fw } = cf.frames.project(f, width / height, cf.camera.cam.w / cf.camera.cam.h)
    const corners = ['nw', 'ne', 'sw', 'se'].map(h => {
      const rect = document.querySelector(`.cf-box [data-handle="${h}"]`).getBoundingClientRect()
      const ex = x + width * (f.x + fw / 2 * (h.endsWith('e') ? 1 : -1))
      const ey = y + height * (1 - f.y + f.height / 2 * (h.startsWith('s') ? 1 : -1))
      return { h, error: Math.hypot(rect.x + rect.width / 2 - ex, rect.y + rect.height / 2 - ey) }
    })
    const bars = []
    if (x - b.x > 4) bars.push([b.x + (x - b.x) / 2, y + height / 2])
    if (y - b.y > 4) bars.push([x + width / 2, b.y + (y - b.y) / 2])
    return { corners, bars, output: [stage.width, stage.height], stage: { x, y, width, height },
      box: document.querySelector('.cf-box').getBoundingClientRect().toJSON() }
  })
  report.layout[name] = result
  assert(result.corners.every(c => c.error <= 1), name + ' guide corner drift')
  const revision = (await status()).revision
  for (const [x, y] of result.bars) {
    const target = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.cf-box'), [x, y])
    assert(!target, name + ' inner bar hit a guide')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 20, y + 15)
    await page.mouse.up()
  }
  assert.equal((await status()).revision, revision, name + ' inner bar changed the frame')
  return result
}

async function dragFrame(crop) {
  const box = await page.locator('.cf-box').boundingBox()
  const before = await status()
  const x = box.x + box.width / 2, y = box.y + box.height / 2, dx = crop ? -18 : 24
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 3 })
  const during = await page.locator('.cf-box').boundingBox()
  assert.equal((await status()).revision, before.revision, 'Drag committed before release')
  await page.mouse.up()
  const after = await status()
  assert.equal(after.revision, before.revision + 1, 'Drag must commit one revision')
  if (crop) {
    assert(Object.keys(box).every(key => Math.abs(box[key] - during[key]) <= 1))
    assert(after.requested.panX > before.requested.panX && after.requested.x === before.requested.x)
  } else {
    assert(during.x >= box.x + 20 && after.requested.x > before.requested.x)
  }
  return { before, after, box, during }
}

async function layout() {
  report.layout = {}
  await chooseScene()
  await fileInput(67)
  await configure('custom', portrait())
  await live()
  await openEditor()
  await geometry('wide')
  report.move = await dragFrame(false)
  await inspector().getByRole('button', { name: 'Move picture' }).click()
  report.crop = await dragFrame(true)
  await inspector().getByRole('button', { name: 'Move frame' }).click()
  await page.setViewportSize({ width: 560, height: 810 })
  await geometry('narrow')
  await page.setViewportSize(viewport)
  await page.waitForFunction(() => cf.engine.stage.width === 1152 && cf.engine.stage.height === 648)
  await shortcuts()
  if (row === 'T6' || values.record) await recording()
}

async function shortcuts() {
  const before = await status()
  const x = inspector().getByRole('spinbutton', { name: 'X', exact: true })
  await x.focus()
  for (const key of ['KeyC', 'KeyE', 'KeyL', 'KeyG', 'Space']) await page.keyboard.press(key)
  assert(await inspector().isVisible() && (await status()).on === before.on, 'Hotkey escaped a focused field')
  assert(await page.evaluate(() => {
    const s = cf.store.getSnapshot()
    return s.hold && !s.panel && !s.editor && !s.shader
  }))
  await page.keyboard.press('Escape')
  assert(await inspector().isVisible(), 'Escape from a number field should cancel that edit')
  await page.keyboard.press('KeyC')
  assert.equal((await status()).on, !before.on)
  await page.keyboard.press('KeyC')
  assert.equal((await status()).on, before.on)
  for (const [key, flag] of [['KeyE', 'panel'], ['KeyL', 'editor'], ['KeyG', 'shader']]) {
    if (!await inspector().isVisible()) await openEditor()
    await page.evaluate(() => document.activeElement.blur())
    await page.keyboard.press(key)
    await page.waitForFunction(flag => cf.store.getSnapshot()[flag] && !document.querySelector('.cf-stage'), flag, long)
    if (flag !== 'panel') await page.waitForFunction(() => !cf.overlay.camOverlayDrawn(), null, long)
    await page.evaluate(() => document.activeElement.blur())
    await page.keyboard.press(key)
    await page.waitForFunction(flag => !cf.store.getSnapshot()[flag], flag, long)
  }
  await page.evaluate(() => {
    window.cfMidi = { name: 'Synthetic pad', state: 'connected', onmidimessage: null }
    navigator.requestMIDIAccess = async () => ({ inputs: [cfMidi], onstatechange: null })
  })
  await page.locator('[popovertarget="pop-midi"]').click()
  const menu = page.locator('#pop-midi')
  await menu.getByRole('button', { name: 'MIDI off' }).click()
  await menu.getByRole('button', { name: 'learn', exact: true }).click()
  await menu.getByRole('button', { name: 'camera overlay on/off' }).click()
  const pad = () => page.evaluate(() => cfMidi.onmidimessage({ data: Uint8Array.of(0x90, 36, 127) }))
  await pad()
  await menu.getByRole('button', { name: 'learn', exact: true }).click()
  await page.keyboard.press('Escape')
  await openEditor()
  await pad()
  assert.equal((await status()).on, !before.on)
  await pad()
  assert.equal((await status()).on, before.on)
  assert(await inspector().isVisible())
  report.shortcuts = { guardedField: true, keyboard: 'C E L G', fakeMidiPad: 36 }
}

function ffmpeg(...args) {
  return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { maxBuffer: 32 * 1024 * 1024 })
}

function pixelBounds(rgb, test) {
  const width = 160, height = 90
  let count = 0, left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 3 * (y * width + x)
      if (!test(rgb[i], rgb[i + 1], rgb[i + 2])) continue
      count++
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  return { count, left, top, right, bottom }
}

async function recording() {
  await audioInput()
  // Wide piano shot with a full-height swatch margin beyond the performer's reach.
  await page.evaluate(frame => cf.overlay.setFrame(frame), {
    ...portrait(), x: .4, width: .64, shape: 'rect', panX: -1, swatch: '#ff00ff',
  })
  await live()
  await page.evaluate(() => { cf.camera.video.currentTime = 71 })
  await page.waitForFunction(() => {
    const s = cf.overlay.frameStatus()
    return !cf.camera.video.seeking && s.maskReady && s.mediaTime >= 71 && s.mediaTime < 72
  }, null, long)
  await live()
  await page.evaluate(() => {
    document.activeElement.blur()
    const marker = document.createElement('div')
    marker.id = 'dom-recording-control'
    marker.style.cssText = 'position:fixed;inset:0 0 auto auto;width:80px;height:80px;background:#00ff00;z-index:99999'
    document.body.append(marker)
  })
  const reference = await stagePng('stage-reference', {})
  assert(reference.drawn && reference.k === 1)
  await page.screenshot({ path: join(out, 'with-dom-control.png') })
  const download = page.waitForEvent('download', { timeout: 30000 })
  await page.keyboard.press('KeyR')
  await page.waitForFunction(() => cf.store.getSnapshot().recording)
  await page.setViewportSize({ width: 560, height: 810 })
  const g = await geometry('recording-letterbox')
  assert.deepEqual(g.output, [1152, 648])
  assert(g.bars.length > 0, 'Recording fixture did not create an inner bar')
  await page.screenshot({ path: join(out, 'REC-letterbox.png') })
  await page.waitForTimeout(2500)
  await page.keyboard.press('KeyR')
  const dl = await download
  const file = join(out, dl.suggestedFilename())
  await dl.saveAs(file)

  const readPixels = (...args) => ffmpeg(...args, '-an', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-threads', '1', '-')
  const magenta = (r, g, b) => r >= 218 && g <= 30 && b >= 218
  const green = (r, g, b) => r < 20 && g > 230 && b < 20
  const ref = pixelBounds(readPixels('-i', join(out, 'stage-reference.png'), '-vf', 'scale=160:90'), magenta)
  const ui = pixelBounds(readPixels('-i', join(out, 'with-dom-control.png'), '-vf', 'scale=160:90'), green)
  const rgb = readPixels('-i', file, '-vf', 'fps=10,scale=160:90')
  const frameBytes = 160 * 90 * 3
  const decoded = []
  for (let i = 0; i + frameBytes <= rgb.length; i += frameBytes) {
    const frame = rgb.subarray(i, i + frameBytes)
    decoded.push({ swatch: pixelBounds(frame, magenta), dom: pixelBounds(frame, green).count })
  }
  const pcm = ffmpeg('-i', file, '-map', '0:a:0', '-t', '3', '-ac', '1', '-ar', '8000', '-f', 's16le', '-')
  let peak = 0
  for (let i = 0; i < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)) / 32768)
  report.recording = { file, ref, ui, decoded, audioSamples: pcm.length / 2, peak }
  assert(ref.count > 40 && ui.count > 25 && decoded.length >= 20 && pcm.length > 16000 && peak > .001)
  const matched = decoded.filter(({ swatch: s }) => s.count > 35 && ['left', 'right', 'top', 'bottom'].every(k => Math.abs(ref[k] - s[k]) <= 8))
  assert(matched.length >= .9 * decoded.length && decoded.every(f => f.dom === 0), 'Recorded composite misplaced the plate or included DOM')
}

function centerPixel(name) {
  const rgb = ffmpeg('-i', join(out, name + '.png'), '-vf', 'scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-threads', '1', '-')
  const i = (45 * 160 + 80) * 3
  return [...rgb.subarray(i, i + 3)]
}

async function pixelControl() {
  await page.evaluate(() => {
    const { gl } = cf.engine
    const make = (width, pixels) => {
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from(pixels))
      return tex
    }
    window.__cfMatte = make(1, [128, 128, 128, 255])
    window.__cfRGB = make(4, [220, 20, 20, 255, 180, 60, 20, 255, 20, 180, 30, 255, 20, 130, 70, 255])
  })
  const base = { ...portrait(), x: .5, y: .5, width: 1, height: 1, shape: 'rect', feather: 0,
    zoom: 4, panX: -1, panY: 0, swatch: '#ff00ff', softness: .01 }
  const stills = {}
  for (const [name, change] of [['trim', { edge: -.09 }], ['expand', { edge: .09 }],
    ['pan', { edge: .09, panX: 1 }], ['camera', { edge: -.09, background: 'camera' }],
    ['scene', { edge: -.09, background: 'scene' }]]) {
    await configure('custom', { ...base, ...change })
    await live()
    stills[name] = { capture: await stagePng('probe-' + name, {}), pixel: centerPixel('probe-' + name) }
  }
  report.maskPixel = stills
  const { trim, expand, pan, camera, scene: scenePixel } = stills
  assert(trim.pixel[0] > 220 && trim.pixel[1] < 30 && trim.pixel[2] > 220, 'Trim did not reject a .5 mask')
  assert(expand.pixel[0] > expand.pixel[1] * 2 && expand.pixel[2] < 80, 'Expand did not accept a .5 mask')
  assert(pan.pixel[1] > pan.pixel[0] * 2 && pan.pixel[1] > 60, 'Striped crop did not move with pan')
  assert(camera.pixel[0] > camera.pixel[1] * 2 && camera.pixel[2] < 80, 'Camera used the mask instead of original RGB')
  assert(scenePixel.pixel.some((x, i) => Math.abs(x - trim.pixel[i]) > 30), 'Scene and Color probes matched')
  await page.evaluate(() => {
    cf.engine.gl.deleteTexture(__cfMatte)
    cf.engine.gl.deleteTexture(__cfRGB)
    delete window.__cfMatte
    delete window.__cfRGB
  })
}

function lightAudit(samples) {
  const starts = [...new Set(samples.flatMap(s => [s.start, ...(s.reaction ?? [])]).filter(Number.isFinite))].sort((a, b) => a - b)
  const gates = [...new Set(samples.map(s => s.gate).filter(Number.isFinite))].sort((a, b) => a - b)
  return { starts, gates, minGap: gaps(starts).length ? Math.min(...gaps(starts)) : null,
    maxInSecond: Math.max(0, ...starts.map(a => starts.filter(b => b >= a && b < a + 1).length)) }
}

async function rapidEdits() {
  await configure('custom', portrait())
  await live()
  const data = await page.evaluate(async () => {
    cf.events.length = cf.samples.length = 0
    cf.measure = true
    const commits = []
    const start = performance.now()
    for (let i = 0; i < 32; i++) {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, start + i * 125 - performance.now())))
      cf.overlay.setFrame({ swatch: i % 2 ? '#ff00ff' : '#06332a', panX: i % 2 ? -1 : 1 })
      const { revision, requested } = cf.overlay.frameStatus()
      commits.push({ revision, requested, t: performance.now() })
    }
    return commits
  })
  await live()
  const { samples, events } = await page.evaluate(() => {
    cf.measure = false
    return { samples: cf.samples, events: cf.events }
  })
  const expected = new Map(data.map(c => [c.revision, c.requested]))
  const lit = samples.filter(s => s.drawn && s.k > 0)
  const audit = lightAudit(samples)
  report.rapid = { commits: data, samples, events, audit }
  assert(data.at(-1).t - data[0].t >= 3800 && data.at(-1).t - data[0].t <= 4100)
  assert(events.filter(e => e.type === 'publication').length > 10 && lit.length > 10)
  for (const s of lit) {
    assert(s.ready && s.pairId === s.rgbId && s.ageMs < 250)
    if (expected.has(s.appliedRevision)) assert.deepEqual(s.applied, expected.get(s.appliedRevision), 'Mixed lit revision')
  }
  assert.equal(samples.at(-1).appliedRevision, data.at(-1).revision)
  assert(audit.starts.length > 1 && audit.minGap >= .499 && audit.maxInSecond <= 3)
}

async function vetoAt(delay) {
  await configure('custom', { ...portrait(), background: 'camera' })
  const result = await page.evaluate(delay => new Promise((resolve, reject) => {
    const abort = setTimeout(() => reject(new Error('Veto probe missed the raw rise')), 10000)
    cf.events.length = cf.samples.length = 0
    cf.measure = true
    window.__cfBeforeLight = t => {
      const s = cf.overlay.frameStatus()
      const sw = cf.overlay.camOverlaySwitch()
      if (s.applied.background !== 'camera' || sw.k <= 0 || t - sw.started < delay) return
      delete window.__cfBeforeLight
      clearTimeout(abort)
      cf.overlay.setFrame({ background: 'scene' })
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' }))
      resolve({ at: t, age: t - sw.started, previousStart: sw.started, previousGate: __lightGate.last })
    }
  }), delay)
  await page.waitForFunction(t => cf.samples.at(-1)?.t / 1000 >= t + .85, result.at, long)
  const samples = await page.evaluate(() => {
    cf.measure = false
    return cf.samples
  })
  const post = samples.filter(s => s.t / 1000 >= result.at)
  const first = post[0]
  const blocked = post.filter(s => s.t / 1000 - result.at < .499)
  const rising = post.find(s => s.start > result.at && s.dir === 1)
  report.veto ??= []
  report.veto.push({ delay, ...result, first, blocked, rising, audit: lightAudit(samples) })
  assert(result.age < delay + .05, 'Veto missed its target phase')
  assert(first.k === 0 && !first.drawn && first.gate === result.at)
  assert(blocked.length >= 10 && blocked.every(s => s.gate === result.at && s.start === result.at && !s.drawn),
    'Veto charged more than once or the gate reopened early')
  if (rising) assert(rising.start - result.at >= .499)
  await live()
}

async function fakeCamera() {
  const device = await page.evaluate(async name => {
    const d = (await cf.camera.listCameras()).find(d => d.label === name)
    return d && { id: d.deviceId, label: d.label }
  }, mjpeg)
  assert(device, 'Chrome did not expose the exact MJPEG fake device')
  await page.evaluate(id => cf.camera.selectCamera(id), device.id)
  await page.waitForFunction(() => cf.camera.camSource.kind === 'camera' && cf.camera.cam.live, null, long)
  return device
}

async function lifecycle() {
  report.lifecycle = {}
  await page.evaluate(() => {
    cf.companions = new Set()
    cf.flashSeen = new Map()
    cf.retained = cf.closed = 0
    window.__cfRetain = frame => {
      cf.companions.add(frame)
      cf.retained++
      return frame
    }
    window.__cfRelease = frame => {
      if (frame && !cf.companions.delete(frame)) throw new Error('Unowned VideoFrame companion')
      if (frame) cf.closed++
    }
    window.__cfMaskReply = (msg, deliver) => {
      if (msg.type !== 'mask') return false
      if (cf.zero) {
        msg.data.fill(0)
        msg.stats = { area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] }
      }
      if (!cf.holdReply) return false
      cf.delayed = { deliver, id: msg.id, callbacks: cf.events.filter(e => e.type === 'callback').length }
      return true
    }
    cf.measure = true
  })
  await configure('custom', portrait())
  await live()
  const lease = await page.evaluate(async () => {
    const users = await import('/src/camera/users.ts')
    const before = users.count()
    cf.releaseExtra = users.use(true)
    return [before, users.count()]
  })
  report.lifecycle.lease = lease
  assert.deepEqual(lease, [1, 2], 'Overlay should hold exactly one mask lease')
  await page.evaluate(() => { cf.holdReply = true })
  await page.waitForFunction(() => cf.delayed && cf.events.filter(e => e.type === 'callback').length - cf.delayed.callbacks >= 7, null, long)
  await page.waitForFunction(() => !cf.overlay.camOverlayDrawn(), null, long)
  const stalled = await stagePng('stalled', { hidden: true })
  report.lifecycle.stalled = stalled
  assert(!stalled.drawn && stalled.k === 0 && stalled.ageMs >= 250, 'Stall leaked an expired pair')
  await page.evaluate(() => { cf.staleFileReply = cf.delayed })
  report.fake = await fakeCamera()
  const replay = await page.evaluate(() => {
    const before = cf.camera.clipStatus()
    cf.staleFileReply.deliver()
    const after = cf.camera.clipStatus()
    const id = cf.staleFileReply.id
    cf.staleFileReply = null
    cf.delayed?.deliver()
    cf.holdReply = false
    cf.delayed = null
    return { before, after, id }
  })
  report.lifecycle.replay = replay
  assert(replay.after.generation > stalled.generation && replay.after.pairId === 0,
    'A delayed FILE reply survived the fake-device generation change')
  await live()
  await page.evaluate(() => {
    window.__cfBeforeUpload = () => {
      delete window.__cfBeforeUpload
      cf.injectionAt = performance.now()
      cf.holdReply = true
      throw new Error('CF injected RGB upload failure')
    }
  })
  await page.waitForFunction(() => Number.isFinite(cf.injectionAt), null, long)
  const uploadFailure = await stagePng('upload-failure', { hidden: true })
  report.lifecycle.uploadFailure = uploadFailure
  assert.equal(report.uploadErrors, 1, 'Injected RGB failure did not reach upload recovery')
  assert(!uploadFailure.drawn && uploadFailure.k === 0)
  await page.evaluate(() => {
    cf.holdReply = false
    cf.delayed?.deliver()
    cf.delayed = null
  })
  await live()
  await page.evaluate(() => {
    cf.camera.setVideo(false)
    cf.zero = true
  })
  const hidden = await stagePng('device-hidden', { hidden: true })
  report.lifecycle.hidden = hidden
  await page.waitForFunction(() => !cf.overlay.camOverlaySwitch().held, null, long)
  const competingLease = await page.evaluate(async () => {
    const { count } = await import('/src/camera/users.ts')
    const stillClaimed = count()
    cf.releaseExtra()
    return [stillClaimed, count()]
  })
  report.lifecycle.competingLease = competingLease
  assert.deepEqual(competingLease, [1, 0], 'Hiding the overlay released another client’s lease')
  await page.waitForFunction(() => cf.camera.lanesIdle().every(Boolean), null, long)
  await page.evaluate(() => cf.camera.setVideo(true))
  await live()
  const zero = await page.evaluate(() => {
    const { w, h, data } = cf.camera.readMask()
    const s = cf.overlay.frameStatus()
    return { w, h, nonzero: data.reduce((n, x) => n + (x !== 0), 0), s, glError: cf.engine.gl.getError() }
  })
  report.lifecycle.zero = zero
  assert(zero.w > 0 && zero.h > 0 && zero.nonzero === 0 && zero.glError === 0 && zero.s.maskReady && zero.s.pairId > 0,
    'All-zero mask did not publish safely')
  await page.evaluate(() => { cf.zero = false })
  assert(!hidden.drawn && !hidden.videoReady)
  await page.evaluate(() => cf.camera.selectCamera('off'))
  await page.waitForFunction(() => cf.camera.lanesIdle().every(Boolean) && cf.companions.size === 0, null, long)
  const finished = await page.evaluate(async () => {
    cf.measure = false
    const { count } = await import('/src/camera/users.ts')
    return { retained: cf.retained, closed: cf.closed, liveCompanions: cf.companions.size, leases: count(),
      samples: cf.samples, events: cf.events, flash: [...cf.flashSeen].flatMap(([t, n]) => Array(n).fill(t)) }
  })
  Object.assign(report.lifecycle, finished)
  assert(finished.retained > 0 && finished.retained === finished.closed && finished.liveCompanions === 0 && finished.leases === 0)
  assert(finished.samples.filter(s => s.drawn).every(s => s.plate?.mode === 'cut' && s.ready && s.pairId > 0 && s.pairId === s.rgbId &&
    s.pairId === s.plate.stamp.pairId && s.ageMs < 250))
  assert(finished.flash.length > 0, 'Flash-bound scene produced no flash-budget samples')
  assert(finished.flash.every(a => finished.flash.filter(b => b >= a && b <= a + 1).length <= 3), 'Flash budget exceeded')
  await contextRecovery()
}

async function contextRecovery() {
  await fakeCamera()
  await page.evaluate(() => {
    cf.camera.setVideo(true)
    cf.overlay.setCamOverlay(true)
  })
  await live()
  const load = page.waitForEvent('load', { timeout: 30000 })
  await page.evaluate(() => {
    window.cfOldContext = true
    const ext = cf.engine.gl.getExtension('WEBGL_lose_context')
    if (!ext) throw new Error('WEBGL_lose_context unavailable')
    ext.loseContext()
  })
  await load
  assert(!await page.evaluate(() => window.cfOldContext))
  await connect()
  const id = report.fake.id
  await page.waitForFunction(id => cf.camera.camSource.kind === 'camera' &&
    deviceRequests.some(r => r.video?.deviceId?.exact === id), id, long)
  await live()
  const restored = await status()
  assert(restored.on && restored.look === 'custom' && restored.pairId === restored.rgbId)
  report.contextRecovery = restored
}

async function stress() {
  await chooseScene()
  await fileInput(67)
  if (row === 'T10') {
    await pixelControl()
    await rapidEdits()
    await vetoAt(.10)
    await vetoAt(.49)
  } else {
    await audioInput()
    await chooseScene('builtin:vhs-tunnel')
    await configure('custom', portrait())
    await live()
    await openEditor()
    await shortcuts()
    await closeEditor()
    await chooseScene('builtin:vhs-tunnel')
    // Start companion accounting with a new demand, before it creates the first retained frame.
    await page.evaluate(() => cf.overlay.setCamOverlay(false))
    await page.waitForFunction(() => !cf.overlay.camOverlaySwitch().held, null, long)
    await lifecycle()
  }
}
