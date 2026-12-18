// CP2 Chrome evidence for spec_world3d.md §1 R5–R6. Run from web via world.mjs storage.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { arch, cpus, tmpdir, totalmem } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const MiB = 1024 * 1024
const viewport = { width: 1280, height: 720 }
const flat = {
  v: 1, id: 'old', name: 'Legacy', star: false,
  layers: [{ gen: { ref: 'native/tunnel' }, fx: [], opacity: 1, speed: 1, res: 1, blend: 'normal' }],
}

async function fixture(page) {
  await page.evaluate(async (flat) => {
    const { createLibrary } = await import('/src/library.ts')
    const { createSceneDb } = await import('/src/worldAssets.ts')
    const { nightShift } = await import('/src/world/night.ts')
    const { spec, bytes } = await nightShift()
    const db = createSceneDb()
    const lib = createLibrary(db, localStorage, () => {})
    const key = spec.assets[0]
    const scene = (id, digest = key) => ({
      ...flat, id, name: id, layers: [{
        ...flat.layers[0], gen: { ref: 'native/world' },
        world: { ...spec, assets: [digest], instances: spec.instances.map(item => ({ ...item, digest })) },
      }],
    })
    const capped = async (n) => {
      // Extend the bundled CC0 GLB's BIN chunk. The extra bytes are unused by the model.
      const source = new DataView(bytes)
      const jsonSize = source.getUint32(12, true)
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonSize)))
      // Keep the JSON prefix stable while updating the buffer length and GLB chunk lengths.
      const start = 28 + jsonSize + 16
      json.buffers[0].byteLength = 8 * 1024 * 1024 - start
      const text = new TextEncoder().encode(JSON.stringify(json))
      if (text.length > start - 28) throw Error('Fixture JSON no longer fits the GLB header')
      const data = new Uint8Array(8 * 1024 * 1024)
      data.set(new Uint8Array(bytes, 0, 20))
      data.fill(32, 20, start - 8)
      data.set(text, 20)
      data.set(new Uint8Array(bytes, jsonSize + 20), start - 8)
      const header = new DataView(data.buffer)
      header.setUint32(8, data.length, true)
      header.setUint32(12, start - 28, true)
      header.setUint32(start - 8, data.length - start, true)
      for (let offset = bytes.byteLength + 16; offset < data.length; offset += 65536)
        crypto.getRandomValues(data.subarray(offset, offset + 65536))
      data[data.length - 1] = n
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), b => b.toString(16).padStart(2, '0')).join('')
      return [digest, new Blob([data], { type: 'model/gltf-binary' })]
    }
    const request = (r) => new Promise((resolve, reject) => {
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    Object.assign(window, { worldStorage: { lib, db, key, scene, capped, request, flat, blobs: new Map([[key, new Blob([bytes])]]) } })
  }, flat)
}

function pulse() {
  const rate = 16000
  const pcm = Buffer.alloc(44 + 2 * rate * 75)
  pcm.write('RIFF', 0)
  pcm.writeUInt32LE(pcm.length - 8, 4)
  pcm.write('WAVEfmt ', 8)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(1, 22)
  pcm.writeUInt32LE(rate, 24)
  pcm.writeUInt32LE(2 * rate, 28)
  pcm.writeUInt16LE(2, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(pcm.length - 44, 40)
  for (let i = 0; i < (pcm.length - 44) / 2; i++) {
    const t = i / rate
    pcm.writeInt16LE(5000 * Math.sin(t * Math.PI * 130) * Math.exp(-12 * (t % .5)), 44 + i * 2)
  }
  return pcm
}

function rssBytes(profile) {
  const processes = execFileSync('ps', ['-axo', 'pid,ppid,rss,command'], { encoding: 'utf8' }).split('\n').slice(1).flatMap(line => {
    const row = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.+)/)
    return row ? [{ pid: +row[1], parent: +row[2], bytes: +row[3] * 1024, command: row[4] }] : []
  })
  const chrome = processes.find(p => p.command.includes(`--user-data-dir=${profile}`) && p.command.includes('--remote-debugging-pipe'))
  if (!chrome) return null
  const tree = [chrome]
  for (const process of tree) tree.push(...processes.filter(p => p.parent === process.pid))
  return tree.reduce((bytes, p) => bytes + p.bytes, 0)
}

async function openPlayback(page, origin, wav) {
  await page.route('**/__w3track', (r) => r.fulfill({ body: wav, contentType: 'audio/wav' }))
  await page.goto(origin + '/?debug')
  await page.waitForFunction(() => window.__src)
  await page.evaluate(async () => {
    const { director } = await import('/src/app.ts')
    const { library } = await import('/src/library.ts')
    const { store } = await import('/src/store.ts')
    const id = 'builtin:tunnel'
    library.playlist = () => [id]
    director.setPlaylist([id])
    director.setHold(true)
    store.patch({ hold: true })
    director.cut(id)
  })
  const start = page.locator('button.start')
  if (await start.isVisible()) await start.click()
  await page.evaluate(async () => {
    const dt = new DataTransfer()
    dt.items.add(new File([await (await fetch('/__w3track')).blob()], 'pulse.wav', { type: 'audio/wav' }))
    document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
    window.fixtureInput = await import('/src/audio/input.ts')
  })
  await page.waitForFunction(async () => {
    const { store } = await import('/src/store.ts')
    const { edited, compiling } = store.getSnapshot()
    const { player } = window.fixtureInput
    return edited === 'builtin:tunnel' && !compiling && !player.paused && player.currentTime > .5
  })
}

async function seed(page, count) {
  return page.evaluate(async count => {
    const { lib, flat, capped, scene } = worldStorage
    const docs = [], models = new Map()
    for (let i = 0; i < count; i++) {
      const [digest, blob] = await capped(i)
      models.set(digest, blob)
      docs.push(scene('capped-' + i, digest))
    }
    await lib.putMany(docs.length ? docs : [flat], models)
    return [...models.values()].reduce((sum, model) => sum + model.size, 0)
  }, count)
}

async function measure(page) {
  return page.evaluate(async () => {
    const { lib, db } = worldStorage
    const { governor } = await import('/src/app.ts')
    const { gl, stage } = await import('/src/gl/engine.ts')
    const { store } = await import('/src/store.ts')
    const { player } = window.fixtureInput
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
    const rows = {}, frames = [], gpu = [], tasks = []
    const wait = () => new Promise(requestAnimationFrame)
    const originalQuery = gl.getQueryParameter
    gl.getQueryParameter = function (query, parameter) {
      const result = originalQuery.call(this, query, parameter)
      if (parameter === this.QUERY_RESULT) gpu.push(result / 1e6)
      return result
    }
    let previous
    const originalFrame = governor.frame
    governor.frame = (now, cpu, billed) => {
      if (previous !== undefined) frames.push({ interval: now - previous, cpu, billed })
      previous = now
      originalFrame(now, cpu, billed)
    }
    const observer = new PerformanceObserver((list) => tasks.push(...list.getEntries()))
    observer.observe({ type: 'longtask' })
    async function phase(name, run) {
      const frameAt = frames.length, gpuAt = gpu.length, start = performance.now()
      const audioStart = player.currentTime, dropped = governor.drops
      const result = await run()
      const wallMs = performance.now() - start
      for (let i = 0; i < 12; i++) await wait()
      rows[name] = {
        wallMs, audioAdvance: player.currentTime - audioStart, late: governor.drops - dropped,
        frames: frames.slice(frameAt), gpu: gpu.slice(gpuAt), heapBytes: performance.memory?.usedJSHeapSize,
        longTasks: tasks.filter(task => task.startTime >= start).map(task => task.duration),
      }
      return result
    }
    try {
      for (let i = 0; i < 130; i++) await wait()
      await phase('playback', () => new Promise(resolve => setTimeout(resolve, 1500)))
      // The timed library here is a fresh instance, independently of the app's startup scan.
      const openedBytes = await phase('coldReopen', async () => {
        await lib.load()
        const keys = lib.all().flatMap(doc => doc.layers.flatMap(layer => layer.world?.assets ?? []))
        return keys.length ? (await db.asset(keys[0])).byteLength : 0
      })
      const edited = await phase('edit', () => {
        const doc = structuredClone(lib.all()[0])
        if (doc.layers[0].world) doc.layers[0].world.shots[0].fov = 52
        else doc.layers[0].opacity = .75
        return doc
      })
      await phase('save', () => lib.put(edited))
      const bundle = await phase('export', () => lib.bundle())
      const expected = JSON.stringify(lib.all())
      const ids = lib.all().map(doc => doc.id)
      for (const id of ids) await lib.del(id)
      await db.prune()
      const empty = (await db.all()).length === 0
      const error = await phase('import', () => lib.importFile(new File([bundle], 'world.json')))
      const equivalent = expected === JSON.stringify(lib.all())
      const keys = new Set(lib.all().flatMap(doc => doc.layers.flatMap(layer => layer.world?.assets ?? [])))
      let restoredBytes = 0
      for (const key of keys) restoredBytes += (await db.blob(key)).size
      const { scale, quality, edited: active } = store.getSnapshot()
      return {
        renderer, quality, scale, active, canvas: [stage.width, stage.height], refreshMs: governor.refreshMs,
        openedBytes, bundleBytes: bundle.size, error, empty, equivalent, restoredBytes, rows,
      }
    } finally {
      observer.disconnect()
      governor.frame = originalFrame
      gl.getQueryParameter = originalQuery
    }
  })
}

function stats(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  return sorted.length ? { n: sorted.length, p50: sorted[Math.floor(sorted.length * .5)],
    p95: sorted[Math.floor(sorted.length * .95)], max: sorted.at(-1) } : null
}

function summarize({ frames, gpu, longTasks, ...phase }) {
  return {
    ...phase, frameMs: stats(frames.map(frame => frame.interval)), cpuMs: stats(frames.map(frame => frame.cpu)),
    billedMs: stats(frames.map(frame => frame.billed)), gpuMs: stats(gpu),
    longestFrameMs: Math.max(...frames.map(frame => frame.interval)), longestLongTaskMs: Math.max(0, ...longTasks),
  }
}

async function transactions(session, origin) {
  const { browser, page: a } = session
  const b = await browser.newPage()
  for (const page of [a, b]) {
    await page.goto(origin + '/__w3fixture')
    await fixture(page)
  }
  await a.evaluate(async () => {
    const { request, flat } = worldStorage
    const open = indexedDB.open('vjw', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('scenes', { keyPath: 'id' })
    window.legacy = await request(open)
    const tx = window.legacy.transaction('scenes', 'readwrite')
    tx.objectStore('scenes').put(flat)
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error) })
  })
  const blocked = await b.evaluate(() => worldStorage.lib.load().then(() => '', e => e.message))
  assert.match(blocked, /Close other/)
  await a.evaluate(() => window.legacy.close())
  const upgrade = await b.evaluate(async () => {
    const { lib, request } = worldStorage
    await lib.load()
    const conn = await request(indexedDB.open('vjw'))
    conn.close()
    return { version: conn.version, docs: lib.all() }
  })
  assert.equal(upgrade.version, 2)
  assert.deepEqual(upgrade.docs, [flat])
  await a.evaluate(() => {
    const { lib, scene, blobs } = worldStorage
    return lib.putMany([scene('a'), scene('b')], blobs)
  })
  const state = () => a.evaluate(async () => {
    const { db, key, request } = worldStorage
    const connection = await request(indexedDB.open('vjw'))
    try {
      const count = await request(connection.transaction('assets').objectStore('assets').count())
      return { count, rows: (await db.all()).map(row => row.id), bytes: (await db.blob(key))?.size ?? 0 }
    } finally { connection.close() }
  })
  const dedup = await state()
  assert.equal(dedup.count, 1)
  assert.deepEqual(dedup.rows, ['a', 'b', 'old'])
  await b.evaluate(async () => {
    const { db, key } = worldStorage
    window.undo = await db.lease(key)
    window.draft = await db.lease(key)
  })
  await Promise.all([
    a.evaluate(() => worldStorage.lib.del('b')),
    b.evaluate(() => worldStorage.lib.put(worldStorage.scene('c'))),
  ])
  await b.evaluate(() => window.draft())
  await a.evaluate(async () => {
    const { db, lib } = worldStorage
    await lib.del('a')
    await lib.del('c')
    await db.prune()
  })
  const leased = await state()
  assert.deepEqual(leased, { count: 1, rows: ['old'], bytes: dedup.bytes })
  await b.evaluate(() => window.undo())
  const released = await state()
  assert.deepEqual(released, { count: 0, rows: ['old'], bytes: 0 })
  await a.evaluate(() => worldStorage.lib.put(worldStorage.scene('closing'), worldStorage.blobs))
  await b.evaluate(async () => { window.undo = await worldStorage.db.lease(worldStorage.key) })
  await a.evaluate(() => worldStorage.lib.del('closing'))
  assert.equal((await state()).count, 1)
  await b.close()
  await a.evaluate(() => worldStorage.db.prune())
  const closed = await state()
  assert.equal(closed.count, 0)
  const missing = await a.evaluate(async () => {
    const { db, key, lib, scene, blobs, request } = worldStorage
    const doc = scene('broken')
    await lib.put(doc, blobs)
    const conn = await request(indexedDB.open('vjw'))
    try {
      const tx = conn.transaction('assets', 'readwrite')
      tx.objectStore('assets').delete(key)
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error) })
    } finally { conn.close() }
    const errors = await Promise.all([db.asset(key), lib.bundle(doc), lib.put({ ...doc, name: 'edited' })]
      .map(p => p.then(() => '', e => e.message)))
    const preserved = (await db.all()).find(row => row.id === doc.id)?.name
    await lib.del(doc.id)
    return { errors, preserved }
  })
  assert(missing.errors.every(e => /missing.+Relink/.test(e)))
  assert.equal(missing.preserved, 'broken')
  const rejectedImports = await a.evaluate(async () => {
    const { db, lib, scene, blobs, key, capped } = worldStorage
    const bundled = await lib.bundle(scene('portable'), blobs)
    const tampered = JSON.parse(await bundled.text())
    const encoded = tampered.worldAssets[0][1]
    tampered.worldAssets[0][1] = (encoded[0] === 'A' ? 'B' : 'A') + encoded.slice(1)
    const before = JSON.stringify(await db.all())
    const [, model] = await capped(0)
    const oversize = new File([...Array(16).fill(model), ' '], 'oversize.json')
    const oversized = await lib.importFile(oversize)
    const digest = await lib.importFile(new File([JSON.stringify(tampered)], 'tampered.json'))
    return { oversized, digest, unchanged: before === JSON.stringify(await db.all()) && !await db.blob(key) }
  })
  assert.match(rejectedImports.oversized, /128 MiB/)
  assert.match(rejectedImports.digest, /SHA-256/)
  assert(rejectedImports.unchanged)
  return { blocked, upgrade, dedup, leased, released, closed, missing, rejectedImports }
}

async function quota({ page, cdp }, origin) {
  await cdp.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 1 })
  try {
    await page.goto(origin + '/__w3fixture')
    await fixture(page)
    const proof = await page.evaluate(async () => {
      const { lib, db, capped, scene } = worldStorage
      await lib.load()
      const before = JSON.stringify(await db.all())
      const [digest, blob] = await capped(0)
      const draft = { ...scene('quota', digest), name: 'Unsaved edit' }
      const revision = JSON.stringify(draft)
      const error = await lib.putMany([{ ...lib.get('old'), name: 'Changed' }, draft], new Map([[digest, blob]]))
        .then(() => '', e => e.name)
      return {
        error, unchanged: before === JSON.stringify(await db.all()), unchangedDraft: revision === JSON.stringify(draft),
        unchangedLibrary: lib.get('old')?.name === 'Legacy' && !lib.get('quota'), noOrphan: !(await db.blob(digest)),
        quota: (await navigator.storage.estimate()).quota,
      }
    })
    assert.equal(proof.error, 'QuotaExceededError')
    assert(proof.unchanged && proof.unchangedDraft && proof.unchangedLibrary && proof.noOrphan)
    return proof
  } finally {
    await cdp.send('Storage.overrideQuotaForOrigin', { origin })
  }
}

export async function runStorage(mode) {
  const out = process.env.WORLD_OUT ?? '../scratchpad/world3d/s6/' + mode
  mkdirSync(out, { recursive: true })
  const work = mkdtempSync(join(tmpdir(), 'world-storage-'))
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const report = { sha, viewport, tests: mode === 'loss' ? ['T6'] : ['T5','T6','T8','T12'], hardware: { cpu: cpus()[0]?.model, arch: arch(), ramBytes: totalmem() }, counts: [], errors: [] }
  const write = (name, data) => writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2) + '\n')
  const wav = pulse()
  let server, relayServer
  const sockets = new Set()
  async function withChrome(profile, run) {
    const browser = await chromium.launchPersistentContext(profile, {
      channel: 'chrome', headless: true, viewport, deviceScaleFactor: 1, serviceWorkers: 'block',
      args: ['--autoplay-policy=user-gesture-required', '--enable-precise-memory-info', '--disable-background-networking', '--mute-audio'],
    })
    try {
      await browser.route(/^https?:\/\//, (route) => {
        const request = route.request()
        const target = new URL(request.url())
        if (target.origin === origin && target.pathname === '/__marks')
          return route.fulfill({ contentType: 'application/json', body: '{}' })
        if (target.origin === origin && (request.method() === 'GET' || target.pathname === '/__ai/result')) return route.continue()
        report.errors.push(`Blocked request: ${request.url()}`)
        return route.abort()
      })
      const watch = page => page.on('pageerror', error => report.errors.push(error.stack ?? error.message))
      browser.on('page', watch)
      const page = browser.pages()[0]
      watch(page)
      await page.addInitScript(() => {
        localStorage.setItem('vjw.quality', '60-full')
        localStorage.setItem('vjw.profile', 'full')
      })
      const cdp = await browser.newCDPSession(page)
      report.chrome = browser.browser().version()
      return await run({ browser, page, cdp })
    } finally { await browser.close() }
  }

  let origin
  try {
    const remote = await aiFixture()
    relayServer = remote.relayServer
    server = await createServer({ cacheDir: join(work, 'vite'), server: { host: '127.0.0.1', port: 0 }, plugins: [remote.plugin] })
    server.httpServer.on('connection', socket => {
      sockets.add(socket)
      socket.once('close', () => sockets.delete(socket))
    })
    await server.listen()
    origin = 'http://127.0.0.1:' + server.httpServer.address().port
    if (mode === 'loss') {
      report.T6 = {}
      for (const storage of ['local', 'fail', 'session', 'url', 'wet']) {
        report.T6[storage] = await withChrome(join(work, storage), ({page}) => checkLoss(page, origin, storage))
        console.log('T6 forced replacement loss', storage, report.T6[storage])
      }
      assert.deepEqual(report.errors, [])
      return
    }
    const checks = join(work, 'checks')
    report.transactions = await withChrome(checks, chrome => transactions(chrome, origin))
    report.quota = await withChrome(checks, chrome => quota(chrome, origin))
    console.log('T5 upgrade, missing model, quota rollback and concurrent leases passed')
    for (const count of [0, 1, 10]) {
      const profile = join(work, 'profile-' + count)
      await withChrome(profile, async ({ page }) => {
        await page.goto(origin + '/__w3fixture')
        await fixture(page)
        assert.equal(await seed(page, count), count * 8 * MiB)
      })
      await withChrome(profile, async ({ page, cdp }) => {
        await page.goto(origin + '/__w3fixture')
        await fixture(page)
        const boot = await page.evaluate(async () => {
          const start = performance.now()
          await worldStorage.lib.load()
          return { wallMs: performance.now() - start, docs: worldStorage.lib.all().length }
        })
        assert.equal(boot.docs, count || 1)
        let workers = 0
        page.on('worker', worker => { if (worker.url().includes('portable.worker')) workers++ })
        await openPlayback(page, origin, wav)
        await fixture(page)
        const rss = []
        const sample = () => {
          const bytes = rssBytes(profile)
          if (bytes !== null) rss.push({ wall: Date.now(), bytes })
        }
        const before = await cdp.send('Storage.getUsageAndQuota', { origin })
        sample()
        const interval = setInterval(sample, 100)
        let raw
        try { raw = await measure(page) } finally { clearInterval(interval); sample() }
        const after = await cdp.send('Storage.getUsageAndQuota', { origin })
        const { rows, ...data } = raw
        const summary = {
          count, ...data, boot, workers, rows: Object.fromEntries(Object.entries(rows).map(([name, phase]) => [name, summarize(phase)])),
          rssBytes: { first: rss[0]?.bytes, peak: Math.max(...rss.map(s => s.bytes)), last: rss.at(-1)?.bytes },
          originUsageBytes: { before: before.usage, after: after.usage },
        }
        report.counts.push(summary)
        write('count-' + count, { sha, ...summary, trace: { rows, rss } })
        console.log('T8', JSON.stringify(summary))
        assert.equal(data.error, null)
        assert(data.empty && data.equivalent)
        assert.equal(data.openedBytes, count ? 8 * MiB : 0)
        assert.equal(data.restoredBytes, count * 8 * MiB)
        assert.equal(workers, 2)
        assert.deepEqual(data.canvas, [viewport.width, viewport.height])
        assert.equal(data.active, 'builtin:tunnel')
        assert.equal(data.scale, 1)
        assert(rss.length > 1)
        assert(Object.values(summary.rows).every(row => row.frameMs && row.audioAdvance > 0))
      })
    }
    report.remote = await withChrome(join(work, 'ai'), chrome => remoteChecks(chrome.page, origin, remote))
    report.loss = await withChrome(join(work, 'loss'), chrome => checkLoss(chrome.page, origin))
    assert.deepEqual(report.errors, [])
  } finally {
    write('report', report)
    for (const socket of sockets) socket.destroy()
    await server?.close()
    if (relayServer) await new Promise(resolve => relayServer.close(resolve))
    rmSync(work, { recursive: true, force: true })
  }
}

async function aiFixture() {
  const { relay } = await import('../../deploy/ai-relay.mjs')
  const token = 'world-fixture-local-only'
  const relayServer = relay({ token, log: () => {} }).listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    relayServer.once('listening', resolve)
    relayServer.once('error', reject)
  })
  const relayURL = 'http://127.0.0.1:' + relayServer.address().port
  const plugin = {
    name: 'world-storage-fixture',
    enforce: 'pre',
    configureServer({ middlewares }) {
      middlewares.use((req, res, next) => {
        if (req.url === '/__w3fixture') return res.end('<!doctype html><title>World storage fixture</title>')
        if (/^\/__ai\/(events|result)(\?|$)/.test(req.url ?? '')) relayServer.emit('request', req, res)
        else next()
      })
    },
    transform(code, id) {
      if (!id.endsWith('/editor/Shader.tsx')) return
      // Connect the real relay client alongside the real HMR channel in one local dev page.
      const devDefault = "if (import.meta.env.DEV) return { token: '', room: '', on: true }"
      assert(code.includes(devDefault))
      return code.replace(devDefault, '')
    },
  }
  return { token, relayURL, relayServer, plugin }
}

async function remoteChecks(page, origin, { token, relayURL }) {
  await page.addInitScript(token => localStorage.setItem('vjw.ai', JSON.stringify({ token, room: 'worldfixture' })), token)
  await page.goto(origin + '/?debug')
  await page.waitForFunction(() => window.__src)
  const ready = page.waitForResponse(response => response.url().includes('/__ai/events') && response.ok())
  await page.keyboard.press('KeyG')
  await ready
  await fixture(page)
  const expected = { ok: false, error: 'World scenes are unsupported on this channel' }
  const results = []
  for (const [transport, url] of [['hmr', origin + '/__ai/call'], ['relay', relayURL + '/__ai/call?room=worldfixture']]) {
    const ask = async (what, args = {}) => {
      const response = await fetch(url, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
        body: JSON.stringify({ what, ...args }), signal: AbortSignal.timeout(10000),
      })
      assert.equal(response.status, 200)
      const body = await response.text()
      return [JSON.parse(body), body]
    }
    const [control] = await ask('scene.get')
    assert(control.ok && control.scene.layers.some(({gen}) => gen.ref.startsWith('toy/')), JSON.stringify(control))
    for (const bytes of [32, 8 * MiB]) {
      const marker = 'WORLD-MODEL-' + bytes
      const id = transport + '-' + bytes
      const version = await page.evaluate(async ({ bytes, marker, id }) => {
        const { scene, blobs } = worldStorage
        const { library } = await import('/src/library.ts')
        const { live } = await import('/src/gl/live.ts')
        const { store } = await import('/src/store.ts')
        const { dirty, rev } = await import('/src/edit.ts')
        const current = () => live(store.getSnapshot().edited).doc
        const doc = current()
        const layer = scene(id).layers[0]
        await library.put(scene(id), blobs)
        const saved = library.get(id)
        const { ring } = await import('/src/aidb.ts')
        const get = ring.get
        if (!library.get(doc.id)) await library.putAi(doc) // the editor now reads this draft’s version ring
        const version = await ring.save(doc.id, saved)
        const wasDirty = dirty.has(doc.id)
        const payload = marker.padEnd(bytes, 'W')
        let reads = 0
        const sentinel = { configurable: true, enumerable: true, get() { reads++; return payload } }
        Object.defineProperty(saved, 'fixtureAsset', sentinel)
        ring.get = async (id, n) => {
          const scene = await get(id, n)
          return scene && Object.defineProperty(scene, 'fixtureAsset', sentinel)
        }
        Object.assign(window, {
          remoteState: () => ({ id: current().id, sameDoc: current() === doc, sameSaved: library.get(id) === saved,
            hasWorld: doc.layers.at(-1) === layer, rev: rev(), dirty: dirty.has(doc.id), reads }),
          enterWorld() { doc.layers.push(layer); dirty.add(doc.id); Object.defineProperty(doc, 'fixtureAsset', sentinel) },
          leaveWorld() {
            ring.get = get
            doc.layers.pop()
            if (!wasDirty) dirty.delete(doc.id)
            delete doc.fixtureAsset
            delete saved.fixtureAsset
          },
        })
        return version
      }, { bytes, marker, id })
      const initial = await page.evaluate(() => window.remoteState())
      const refused = []
      const refuse = async (what, args = {}) => {
        const [reply, body] = await ask(what, { base: control.rev, ...args })
        assert.deepEqual(reply, { ...expected, id: reply.id }, transport + ' ' + what)
        assert(!body.includes(marker))
        refused.push({ what, bytes: Buffer.byteLength(body), sentinelBytes: 0 })
      }
      const incoming = { layers: [{ gen: { ref: 'native/world' } }] }
      await refuse('scene.open', { sceneId: id })
      await refuse('scene.put', { scene: incoming })
      await refuse('scene.check', { scene: incoming })
      await refuse('version.restore', { n:version })
      assert.deepEqual(await page.evaluate(() => window.remoteState()), initial)
      await page.evaluate(() => window.enterWorld())
      await refuse('scene.open', { sceneId:'builtin:tunnel' })
      await refuse('scene.put', { scene:control.scene })
      for (const what of ['scene.get', 'scene.save', 'version.save', 'version.restore', 'push']) await refuse(what)
      const [listed, body] = await ask('scene.list', { mine:true })
      assert(listed.ok && !body.includes(marker))
      const entry = listed.scenes.find(scene => scene.id === id)
      assert.deepEqual(entry, {id, name:id, star:false, created:entry.created})
      const state = await page.evaluate(() => window.remoteState())
      assert.deepEqual(state, { ...initial, hasWorld: true, dirty: true, reads: 0 })
      await page.evaluate(() => window.leaveWorld())
      assert.deepEqual(await page.evaluate(() => window.remoteState()), initial)
      results.push({ transport, bytes, refused, state, entry })
    }
  }
  console.log('C4', results.reduce((n, row) => n + row.refused.length, 0), 'refusals with zero sentinel bytes or reads')
  return results
}

async function checkLoss(page, origin, mode) {
  await page.addInitScript(() => {
    const test = new URLSearchParams(location.search).get('case')
    const marker = localStorage.getItem('vjw.lost') ?? sessionStorage.getItem('vjw.lost')
    window.marker = JSON.parse(marker ?? 'null')
    window.local = !!localStorage.getItem('vjw.lost')
    window.safeFlag = new URLSearchParams(location.search).get('vjw-safe')
    window.snapshot = JSON.parse(sessionStorage.getItem('vjw.lost.draft') ?? 'null')
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function(k, v) {
      if (k === 'vjw.lost' && (test === 'url' || (this === localStorage && (test === 'session' || v.length > 256))))
        throw new DOMException('Only IDs fit', 'QuotaExceededError')
      if (location.search.includes('fail') && k === 'vjw.lost.draft')
        throw new DOMException('No draft storage', 'QuotaExceededError')
      set.call(this, k, v)
    }
  })
  const runs = []
  for (const name of mode ? [mode] : ['local','fail']) {
    const fail = name === 'fail'
    await page.goto(origin + '/?case=' + name)
    await fixture(page)
    const reloaded = page.waitForEvent('framenavigated', frame => frame === page.mainFrame()).catch(() => null)
    await page.evaluate(async () => {
      const { director } = await import('/src/app.ts')
      const { library } = await import('/src/library.ts')
      const { store } = await import('/src/store.ts')
      const { dirty, docs, newLayer } = await import('/src/edit.ts')
      const { gpu, tile } = await import('/src/gl/live.ts')
      const { gl, renderTarget } = await import('/src/gl/engine.ts')
      const { MODEL_SPIKE, three, ZERO_SYNC } = await import('/scripts/world-fixture.js')
      const ext = gl.getExtension('WEBGL_lose_context')
      if (!ext) throw Error('Cannot force loss')
      const ids = ['stage-a','stage-b','offstage']
      const flat = id => ({ id, v:1, name:id, star:true, layers:[newLayer({ref:'native/tunnel'})] })
      for (const id of ids.slice(0,2)) await library.put(flat(id))
      const [key,blob] = await worldStorage.capped(1)
      const [replacement,candidate] = await worldStorage.capped(2)
      const draft = worldStorage.scene(ids[2], key)
      draft.layers.unshift(newLayer({ref:'native/tunnel'}))
      await library.put(structuredClone(draft), new Map([[key,blob]]))
      const world = draft.layers[1].world
      world.instances[0].translation = [1,2,3]
      world.shots[0].fov = 53
      const wet = new URLSearchParams(location.search).get('case') === 'wet'
      if (wet) {
        world.ground = {mode:'wet',strength:.8,roughness:.25}
        world.instances[0].finish = {kind:'chrome',strength:1,roughness:.2}
      }
      dirty.add(draft.id)
      docs.set(draft.id, draft)
      const off = tile(draft, 320,180), ctrl = off.world(1)
      const out = renderTarget()
      out.fit(320,180)
      const draw = () => off.render({time:1,dt:1/60,sync:ZERO_SYNC,energy:{bands:new Float32Array(32),att:{bass:0},level:{treb:0}},width:320,height:180}, {}, out)
      const wait = () => new Promise(requestAnimationFrame)
      for (let i = 0; i < 180 && ctrl.pending; i++) { await wait(); draw() }
      if (ctrl.pending || ctrl.issues.size || !ctrl.runtime.clips('lead')) throw Error('Offstage restore failed')
      const { R } = three(gl, MODEL_SPIKE)
      const original = R.render
      let cast
      R.render = function(scene, ...args) {
        cast = new Set(scene.children)
        return original.call(this, scene, ...args)
      }
      draw()
      R.render = original
      director.setPlaylist(ids.slice(0,2))
      director.cut(ids[0])
      director.next()
      for (let i = 0; i < 120 && store.getSnapshot().edited !== ids[1]; i++) await wait()
      if (store.getSnapshot().edited !== ids[1]) throw Error('No two-scene transition')
      // The first upload of a new actor, never an old frame while the replacement is decoding.
      const item = { ...world.instances[0], digest:replacement }
      void ctrl.load(item, candidate, 'replacement.glb')
      gpu.signal.addEventListener('abort', () => sessionStorage.setItem('aborted',gpu.flight))
      R.render = function(scene, ...args) {
        const result = original.call(this, scene, ...args)
        const added = scene.children.find(o => o.isGroup && !cast.has(o))
        if (gpu.flight === draft.id && added) {
          R.render = original
          sessionStorage.setItem('replacementBytes', String(candidate.size))
          if (wet) {
            let coated = false
            added.traverse(o => { if ([o.material].flat().some(m => m?.envMap)) coated = true })
            sessionStorage.setItem('coatedMirror', String(coated && args[0].position.y < 0))
          }
          ext.loseContext()
          // Record any GL work between forced loss and reload, including guard cleanup.
          for (const [key, {value: method}] of Object.entries(Object.getOwnPropertyDescriptors(WebGL2RenderingContext.prototype))) {
            if (key === 'constructor' || key === 'isContextLost' || typeof method !== 'function') continue
            gl[key] = function(...args) {
              sessionStorage.firstLostCall ??= key
              return method.apply(this, args)
            }
          }
        }
        return result
      }
      const fire = () => {
        draw()
        if (!gpu.ended()) requestAnimationFrame(fire)
      }
      requestAnimationFrame(fire)
    })
    assert(await reloaded, 'Expected reload during replacement')
    await page.waitForFunction(() => window.marker || window.safeFlag)
    const evidence = await page.evaluate(() => ({
      local:window.local, flag:window.safeFlag, owner:sessionStorage.aborted, marker:window.marker,
      replacementBytes:+sessionStorage.replacementBytes, draft:window.snapshot?.draft,
      firstLostCall:sessionStorage.firstLostCall, coatedMirror:sessionStorage.coatedMirror,
      token:window.snapshot?.token,
    }))
    assert.equal(evidence.owner, 'offstage')
    assert.equal(evidence.replacementBytes, 8 * MiB)
    assert.equal(evidence.firstLostCall, undefined)
    if (name === 'wet') {
      assert.equal(evidence.coatedMirror, 'true')
      assert.equal(evidence.draft.layers[1].world.ground.mode, 'wet')
      assert.equal(evidence.draft.layers[1].world.instances[0].finish.kind, 'chrome')
    }
    if (name === 'url') {
      assert.equal(evidence.flag,'draft')
      assert.equal(evidence.marker,null)
      assert.equal(evidence.draft,undefined)
      runs.push(evidence)
      break
    }
    assert.equal(evidence.local,name !== 'session')
    assert.ok(JSON.stringify(evidence.marker).length <= 256)
    assert.deepEqual(Object.keys(evidence.marker).sort(),['flight','stage','token'])
    if (fail) assert.equal(evidence.draft,undefined)
    else assert.equal(evidence.token,evidence.marker.token)
    assert.equal(evidence.marker.flight, 'offstage')
    await page.locator('.notice').waitFor({ state: 'attached' })
    const result = await page.evaluate(async () => {
      const { aiPaused, director } = await import('/src/app.ts')
      const { aidb } = await import('/src/aidb.ts')
      const { library } = await import('/src/library.ts')
      const { store } = await import('/src/store.ts')
      const { tiles } = await import('/src/editor/tiles.ts')
      const { gpu } = await import('/src/gl/live.ts')
      const ids = [...window.marker.stage,window.marker.flight]
      const parked = await aidb.parked()
      library.setView('rework')
      const marked = ids.filter(id => library.marks().rework.has(id))
      for (const id of ids) library.mark('rework',id,false)
      const seen = []
      const run = gpu.run
      gpu.run = (id, work) => { if (ids.includes(id)) seen.push(id); return run(id,work) }
      tiles.want(ids.map(id => ({id,scene:library.get(id)})))
      for (const id of ids) tiles.hover(id)
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const { edited, notice, compiling } = store.getSnapshot()
      return {marker:window.marker, marked, seen, edited, notice, compiling, next:director.peek(),
        rotated:library.playlist().filter(id => ids.includes(id)),paused:aiPaused(),
        parked:parked.length, draft:parked[0]?.layers[1].world.instances[0].translation}
    })
    const ids = ['stage-a','stage-b','offstage']
    assert.deepEqual(result.marker.stage,ids.slice(0,2))
    assert.equal(result.marker.flight,ids[2])
    assert.deepEqual(result.marked,ids)
    assert.equal(result.paused,true)
    assert.equal(result.parked,fail && mode ? 0 : 1)
    if (!fail) {
      assert.deepEqual(result.draft,[1,2,3])
      await page.getByRole('button',{ name:'Recover World draft' }).click()
      const recovered = await page.evaluate(async () => {
        const { live } = await import('/src/gl/live.ts')
        const { store } = await import('/src/store.ts')
        const { aiPaused } = await import('/src/app.ts')
        let id, layer
        for (let i=0; i<240; i++) {
          await new Promise(requestAnimationFrame)
          id = store.getSnapshot().edited
          layer = id && live(id).world(1)
          if (layer && !layer.pending && layer.runtime) break
        }
        return {id, world:live(id).doc.layers[1].world, paused:aiPaused(), issues:[...layer.issues],
          clips:['lead','runner'].map(key => layer.runtime?.clips(key)?.length)}
      })
      assert(!ids.includes(recovered.id) && recovered.paused && recovered.clips.every(n => n > 0))
      assert.deepEqual(recovered.issues,[])
      assert.deepEqual(recovered.world,evidence.draft.layers[1].world)
      result.recovered = recovered
    } else assert.equal(await page.getByRole('button',{ name:'Recover World draft' }).count(),0)
    result.replacementBytes = evidence.replacementBytes
    result.owner = evidence.owner
    result.markerStore = evidence.local ? 'local' : 'session'
    assert.match(result.notice,fail ? /Не удалось восстановить черновик/ : /Черновик отложен/)
    assert.deepEqual(result.seen,[])
    assert.deepEqual(result.rotated,[])
    assert.ok(result.edited && !ids.includes(result.edited) && !ids.includes(result.next))
    assert.equal(result.compiling,null)
    await page.getByRole('button',{name:'OK, resume remote AI'}).click()
    assert.equal(await page.evaluate(async () => (await import('/src/app.ts')).aiPaused()),false)
    runs.push(result)
  }
  if (mode && mode !== 'url') return runs[0]
  if (!mode) await page.goto(origin + '/?vjw-safe=1')
  else await page.locator('.notice').filter({ hasText:/Не удалось восстановить черновик/ }).waitFor()
  const choice = page.getByLabel('Choose a scene manually')
  await choice.waitFor()
  await page.locator('.notice').waitFor({ state:'attached' })
  const safe = await page.evaluate(async () => {
    const { store } = await import('/src/store.ts')
    const { builds } = await import('/src/gl/live.ts')
    const { aiPaused } = await import('/src/app.ts')
    await new Promise(requestAnimationFrame)
    const { edited, compiling } = store.getSnapshot()
    return { edited, compiling, builds: builds(), paused: aiPaused() }
  })
  assert.deepEqual(safe,{ edited:'', compiling:null, builds:0, paused:true })
  await choice.selectOption('stage-a')
  await page.evaluate(async () => { window.safeStore = (await import('/src/store.ts')).store })
  await page.waitForFunction(() => window.safeStore.getSnapshot().edited === 'stage-a')
  console.log('T6 quarantine and safe boot passed')
  return { runs, safe }
}
