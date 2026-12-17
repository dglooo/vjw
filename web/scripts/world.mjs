import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { cpus, arch, totalmem } from 'node:os'

const mode = process.argv[2]
if (mode === 'storage' || mode === 'loss') {
  const { runStorage } = await import('./world3d-storage.mjs')
  await runStorage(mode)
  process.exit(0)
}

// Run editor (or the historical demo) from web next to:
// npm run dev -- --host 127.0.0.1 --port 5288 --strictPort
// storage and loss launch their own isolated Vite servers. T9–11 still need human review.
const editor = mode === 'editor'
assert(editor || mode === 'demo', 'Expected editor, loss, storage or demo')
const out = process.env.WORLD_OUT ?? (editor ? '../scratchpad/world3d/s6/editor' : '../scratchpad/world3d/s5/15')
mkdirSync(out, { recursive: true })
const save = (name, data) => writeFileSync(out + '/' + name + '.json', JSON.stringify(data, null, 2))
const base = new URL(process.env.WORLD_URL ?? 'http://127.0.0.1:5288').origin
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
function mapped() {
  // Test-only variant of bundled CC0 Wolf with two PNG maps and UVs.
  const src = readFileSync('public/models/Wolf.glb')
  const n = src.readUInt32LE(12),
    json = JSON.parse(src.subarray(20, n + 20))
  const parts = [src.subarray(n + 28)]
  function add(bytes) {
    const byteOffset = json.buffers[0].byteLength
    const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4)
    parts.push(bytes, padding)
    json.buffers[0].byteLength += bytes.length + padding.length
    return json.bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length }) - 1
  }
  const p = json.meshes[0].primitives[0],
    count = json.accessors[p.attributes.POSITION].count
  p.attributes.TEXCOORD_0 =
    json.accessors.push({ bufferView: add(Buffer.alloc(8 * count)), componentType: 5126, count, type: 'VEC2' }) - 1
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAFElEQVR4nGP8+/cvAwywMCAB3BwAld4DBcDnDcoAAAAASUVORK5CYII=',
    'base64',
  )
  json.images = [0, 1].map(() => ({ mimeType: 'image/png', bufferView: add(png) }))
  json.textures = [{ source: 0 }, { source: 1 }]
  const mat = json.materials[p.material].pbrMetallicRoughness
  mat.baseColorTexture = { index: 0 }
  mat.metallicRoughnessTexture = { index: 1 }
  const raw = Buffer.from(JSON.stringify(json))
  const text = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)])
  const hd = Buffer.from(src.subarray(0, 20)),
    bin = Buffer.from(src.subarray(n + 20, n + 28))
  bin.writeUInt32LE(json.buffers[0].byteLength)
  hd.writeUInt32LE(text.length, 12)
  hd.writeUInt32LE(28 + text.length + json.buffers[0].byteLength, 8)
  return Buffer.concat([hd, text, bin, ...parts])
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.route(/^https?:/, route => {
    const req = route.request(), url = new URL(req.url())
    if (url.origin !== base) return route.abort()
    if (url.pathname === '/__marks') return route.fulfill({contentType: 'application/json', body: 'null'})
    return req.method() === 'GET' ? route.continue() : route.abort()
  })
  await page.addInitScript(() => {
    localStorage.setItem('vjw.quality', '60-full')
    localStorage.setItem('vjw.profile', 'full')
  })
  const fixture = base + '/world-stage-fixture'
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('request', r => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== base) errors.push(r.url())
  })
  page.on('console', m => { if (m.type() === 'error') {console.error(m.text()); errors.push(m.text())} })
  await page.route(fixture, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas id="stage"></canvas>' }))
  await page.route(base + '/mapped.glb', route => route.fulfill({ contentType: 'model/gltf-binary', body: mapped() }))
  await page.goto(fixture)
  await page.evaluate(async () => {
    const { parse, releaseTrees, worldStage, ground, three, glState, diff, KEYS, gl, stage, render, setOutput, scenes,
      catalog, docs, live, prepare, ZERO_SYNC, MODEL_SPIKE } = await import('/scripts/world-fixture.js')
    Object.assign(scenes, { catalog, live })
    setOutput(1280,720,1)
    docs.set('flat', {
      v:1, id:'flat', name:'Tunnel', star:false,
      layers:[{gen:{ref:'native/tunnel'},fx:[],blend:'normal',opacity:1,speed:1,res:1}],
    })
    const level = { bass:0,mid:0,treb:0 }
    function flat() {
      prepare([])
      render({from:'flat',to:null,mix:0},{
        energy:{bands:new Float32Array(32),level,att:level},sync:ZERO_SYNC,onsets:[],lastOnset:null,
        time:1/60,audioNow:1/60,dt:1/60,width:1280,height:720,
      },{},null,{gain:1,flash:0})
      return stage.toDataURL()
    }
    const bytes = await (await fetch('/mapped.glb')).arrayBuffer()
    const rigs = await Promise.all([parse(bytes), parse(bytes)])
    const actors = rigs.map(({scene},i) => {
      const actor = ground(scene)
      actor.model.position.x = (i-.5)*2
      return actor
    })
    const skin = rigs[0].scene.getObjectByProperty('isSkinnedMesh',true)
    const mat = skin.material
    const maps = [mat.map.image.width, mat.roughnessMap.image.width]
    const shot = {target:[0,1.5,0], yaw:10, pitch:0, radius:7, fov:45}
    const bounds = {min:[-4,0,-4], max:[4,4,4]}
    const lights = {fill:{color:'#91cdff', intensity:.9},key:{color:'#ffb56d',intensity:8.5,direction:[-4,3,1.22]}}
    let layer, R
    function probe(mode) {
      const active = gl.activeTexture, clear = gl.clear
      const units = new Set(), clears = []
      const before = glState(gl)
      gl.activeTexture = function(slot){ units.add(slot-this.TEXTURE0);active.call(this,slot) }
      gl.clear = function(mask){clears.push(mask);clear.call(this,mask)}
      let error, texture, resetCount = 0, draws = 0
      let target, bind, reset, render, result
      try {
        layer ??= worldStage(gl, MODEL_SPIKE, 'night-shift')
        R ??= three(gl,MODEL_SPIKE).R
        if (!actors[0].model.parent) layer.scene.add(...actors.map(a => a.model))
        bind = R.setRenderTarget
        reset = R.resetState
        render = R.render
        R.setRenderTarget = function(rt) {
          bind.call(this,rt)
          target = [rt.width,rt.height,rt.depthBuffer]
          if(mode==='bind') throw Error('bind')
        }
        R.render = function(scene, camera) {draws++; render.call(this,scene,camera)}
        R.resetState = function() {
          if (++resetCount===2 && mode==='reset') throw Error('reset')
          reset.call(this)
        }
        const scale = mode==='resize' ? .5 : 1
        texture = layer.draw(1280*scale,720*scale,shot,bounds,lights)
      } catch(e) { error=e.message } finally {
        if (bind) Object.assign(R, {setRenderTarget:bind,resetState:reset,render})
        gl.activeTexture=active
        gl.clear=clear
      }
      result = {mode, maps, skin:!!skin?.skeleton.boneTexture, fields:before.size, expected:KEYS.length,
        diff:Object.keys(diff(before, glState(gl))), units:[...units], texture:!!texture, target,
        resetCount, draws, clears, error, glError:gl.getError(), entry:MODEL_SPIKE.entry}
      if(texture){
        const fb=gl.createFramebuffer()
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
        const pixels=new Float32Array(64*64*4)
        gl.readPixels(target[0]/2,target[1]/2,64,64,gl.RGBA,gl.FLOAT,pixels)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,before.get('READ_FRAMEBUFFER_BINDING'))
        gl.deleteFramebuffer(fb)
        result.min = Math.min(...pixels)
        result.max = Math.max(...pixels.filter((v,i)=>i%4!==3))
        result.readError=gl.getError()
      }
      return result
    }
    Object.assign(window,{flat,probe,disposeGuard(){
      layer.guard('guard-release', () => releaseTrees(actors.map(a => a.model)))
      layer.dispose()
    }})
  })
  const flat = async () => createHash('sha256').update(await page.evaluate(() => window.flat())).digest('hex')
  const hash = await flat()
  console.log(JSON.stringify({sha,chrome:browser.version(),base,hash}))
  const guard = []
  for(const mode of ['bind','mapped','reset','resize','warm']) {
    const result=await page.evaluate(mode=>window.probe(mode),mode)
    result.flat=await flat()
    guard.push(result)
    console.log(JSON.stringify(result))
    assert.ok(result.fields > 100 && result.fields === result.expected)
    assert.deepEqual(result.diff, [])
    assert.deepEqual(result.maps,[4,4])
    assert.equal(result.glError,0)
    assert.equal(result.entry,0)
    assert.equal(result.flat, hash)
    assert.ok(Math.max(...result.units)<=15)
    assert.equal(result.error,['bind','reset'].includes(mode) ? mode : undefined)
    assert.deepEqual(result.target,mode==='resize' ? [640,360,true]:[1280,720,true])
    if(mode==='bind') continue
    assert.ok(result.skin)
    assert.equal(result.draws,1)
    assert.equal(result.clears.length,1)
    assert.equal(result.clears[0]&0x4100,0x4100)
    if(mode==='reset') continue
    assert.ok(result.texture && Number.isFinite(result.min) && Number.isFinite(result.max) && result.max>0)
    assert.equal(result.readError,0)
  }
  save('guard', { sha, guard })
  await page.evaluate(() => disposeGuard())
  const checks = {}
  if (editor) {
    const { controls, history, imports, stage } = await import('./world3d-editor.mjs')
    await page.setViewportSize({width:1440,height:900})
    for (const [ids, run] of [['T1 T2 T3 T13',controls], ['T5 T6 T13',history], ['T4 T5 T6',imports]]) {
      checks[ids] = await run(page, base, out, mapped())
      console.log(ids, checks[ids])
      save('controls', { sha, checks })
      assert.deepEqual(errors, [])
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
    }
    checks.firstDraw = await stage(page, base, out)
  }
  const report = await page.evaluate(async editor => {
    const { worldStage, createWorld, nightShift, gl, stage, render, setOutput, catalog, docs, prepare, flashOnsets,
      ZERO_SYNC, MODEL_SPIKE } = await import('/scripts/world-fixture.js')
    const { spec, bytes } = await nightShift()
    const night = editor ? window.edited() : 'night'
    setOutput(1280,720,1)
    const wait = () => new Promise(requestAnimationFrame)
    const level = { bass: 0, mid: 0, treb: 0 }
    const energy = { bands: new Float32Array(32), level, att: level }
    let clock = 0
    const draw = (dt, from = 'night', sync = ZERO_SYNC, src = {}) => {
      clock += dt
      render({ from: from === 'night' ? night : from, to: null, mix: 0 }, {
        time: clock, audioNow: clock, dt, width: stage.width, height: stage.height, sync, energy, onsets: [], lastOnset: null,
      }, src, null, { gain: 1, flash: 0 })
    }
    let runtime, layer
    const controls = {}
    if (editor) {
      const { live, three } = await import('/scripts/world-fixture.js')
      runtime = window.ctrl().runtime
      if (!runtime.clips('lead') || !runtime.clips('runner')) throw Error('Incomplete editor cast')
      const { R } = three(gl, MODEL_SPIKE)
      const original = R.render
      R.render = function(scene, camera, ...args) {
        layer ??= { scene, camera }
        return original.call(this, scene, camera, ...args)
      }
      draw(0)
      R.render = original
      controls.document = window.live().doc
      const ids = {flat:'native/tunnel', model:'native/model', vs3:'native/vs3-mandala'}
      for (const [id, ref] of Object.entries(ids)) {
        await catalog.get(ref).warm?.()
        docs.set(id, {id, v:1, name:id, star:false, layers:[
          {gen:{ref},fx:[],blend:'normal',opacity:1,speed:1,res:1},
        ]})
        for (let i = 0; i < 180; i++) {
          await wait()
          draw(1/60, id)
          if (!live(id).hidden()) break
        }
        if (live(id).hidden() || live(id).errors.length) throw Error('Legacy load: ' + ref)
        const data = new Uint8Array(1280 * 720 * 4)
        gl.readPixels(0, 0, 1280,720,gl.RGBA,gl.UNSIGNED_BYTE,data)
        if (gl.getError() || !data.some((x,i) => i%4 !== 3 && x > 12)) throw Error('Legacy blank: ' + ref)
        controls[id] = ref
      }
      const tail = structuredClone(window.live().doc)
      tail.id = 'tail'
      tail.layers[1].fx.push({ ref:'own/flash', bind: {
        flash: { source: 'kick', amount: 1, attack: 0, release: 0, min: 0, max: .9 },
      } })
      docs.set('tail', tail)
      prepare([night,'flat','tail','model','vs3'])
      const other = live('tail').world(1)
      for (let i = 0; other.pending && i < 180; i++) { await wait(); draw(0,'tail') }
      if (other.pending || other.issues.size) throw Error('Flash tail failed to load')
      const item = spec.instances[0]
      const stale = other.runtime.load(item,bytes)
      const startReplacement = performance.now()
      const replacement = other.runtime.load(item,bytes)
      if (await stale) throw Error('Stale decode won')
      let done = false
      replacement.then(() => { done = true })
      for (let i = 0; !done && i < 180; i++) { await wait(); draw(0,'tail') }
      if (!done || !await replacement) throw Error('Replacement stalled')
      controls.replacementMs = performance.now() - startReplacement
    } else {
      const runtimes = new Map()
      for (const id of ['night', 'tail']) {
        const ref = 'native/' + id
        catalog.set(ref, {
          id: ref, kind: 'generator', name: 'Night Shift', credit: 'Wolf · Quaternius CC0', inputs: [],
          create() {
            const layer = worldStage(gl, MODEL_SPIKE, spec.stage)
            const runtime = createWorld(layer, spec)
            runtimes.set(id, { runtime, layer })
            return runtime
          },
        })
        const fx = id === 'tail' ? [{ ref: 'own/flash', bind: {
          flash: { source: 'kick', amount: 1, attack: 0, release: 0, min: 0, max: .9 },
        } }] : []
        docs.set(id, {
          id, v: 1, name: 'Night Shift', star: false,
          layers: [{ gen: { ref }, fx, blend: 'normal', opacity: 1, speed: 1, res: 1 }],
          post: { ref: 'native/finish', values: { bloom: .18, vignette: .43, saturation: 1.08, contrast: 1.07 } },
        })
      }
      const ready = async (id, stale = false) => {
        const { runtime } = runtimes.get(id)
        for (const item of spec.instances) {
          const superseded = stale && runtime.load(item, bytes)
          let done = false
          const result = runtime.load(item, bytes).finally(() => { done = true })
          if (superseded && await superseded) throw Error('Stale decode won')
          for (let frame = 0; !done && frame < 120; frame++) {
            await wait()
            draw(0, id)
          }
          if (!done || !await result) throw Error('Cast stalled')
        }
        draw(0, id)
      }
      prepare(['night', 'flat', 'tail'])
      await ready('night')
      await ready('tail', true)
      ;({ runtime, layer } = runtimes.get('night'))
    }
    const lights = () => layer.scene.children.filter(o => o.isLight)
      .map(o => [o.type, o.intensity, o.color.getHex(), ...o.position.toArray()])
    function sample() {
      const camera = layer.camera
      const [lead, runner] = layer.scene.children.filter(o => o.isGroup)
      const yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]) * 180 / Math.PI
      return { yaw, fov: camera.fov, lead: lead.position.toArray(), runner: runner.position.toArray() }
    }
    const rises = []
    for (let i = 0; i < 180; i++) {
      draw(1 / 60, 'tail', ZERO_SYNC, { kick: Number(i % 6 === 0) })
      if (flashOnsets.length && flashOnsets.at(-1) !== rises.at(-1)) rises.push(flashOnsets.at(-1))
    }
    Object.assign(window, { test: { gl, setOutput, wait, draw, runtime, sample, lights, prepare } })
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return { renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER), lights: lights(), rises, controls,
      canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight], scale:1 }
  }, editor)
  Object.assign(report, { sha, chrome: browser.version(), checks, hardware:{cpu:cpus()[0].model,arch:arch(),bytes:totalmem()},
    tier: (editor ? 'Editor' : 'CP1') + ' fixed 1x, single sample, full KEYS', viewport: [1280,720] })
  assert.deepEqual(report.canvas,[1280,720])
  report.tests = editor ? ['T1','T2','T3','T4','T5','T6','T7','T9','T10','T11','T13'] : ['demo']
  console.log(report)
  assert(report.rises.length >= 6 && report.rises.every((t,i,all) => i < 3 || t - all[i-3] > 1))
  const positions = { A: 0, B: .407, C: .655, D: 1 }
  let last = 0
  report.views = {}
  for (const [id, t] of Object.entries(positions)) {
    const seconds = t === 0 ? 0 : t === 1 ? 6 : .175 + t * 5.575
    const result = await page.evaluate(({dt, id}) => {
      const { gl, draw, runtime, sample } = test
      if (id === 'A') runtime.manual()
      draw(dt)
      const data = new Uint8Array(1280 * 720 * 4)
      gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, data)
      if (gl.getError() || !data.some((x, i) => i % 4 !== 3 && x > 130)) throw Error('GL error or blank frame')
      return { view: sample(), png: gl.canvas.toDataURL() }
    }, {dt: seconds - last, id})
    last = seconds
    report.views[id] = result.view
    writeFileSync(out + '/' + id + '.png', Buffer.from(result.png.split(',')[1], 'base64'))
  }
  console.log(report.views)
  const { A, B, C, D } = report.views
  assert(A.fov === 48 && D.fov === 30 && B.yaw === C.yaw && B.fov === C.fov)
  assert(B.runner[2] < B.lead[2] && C.runner[2] > C.lead[2])
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', ...Object.keys(positions).flatMap(x => ['-i', out + '/' + x + '.png']),
    '-filter_complex', '[0:v][1:v]hstack[top];[2:v][3:v]hstack[bottom];[top][bottom]vstack,scale=1200:-1',
    '-frames:v', '1', out + '/sheet.png',
  ])
  assert.deepEqual(errors, [])
  save(mode, report)
  for (const [kind, seconds] of [['travel', 30], ['switch', 60]]) {
    const data = await page.evaluate(async ({kind, seconds}) => {
      const { gl, draw, setOutput, runtime, wait, lights, sample } = test
      const baseline = JSON.stringify(lights())
      const gpu = [], trace = []
      const original = gl.getQueryParameter
      gl.getQueryParameter = function (q, param) {
        const value = original.call(this, q, param)
        if (param === this.QUERY_RESULT) gpu.push(value / 1e6)
        return value
      }
      const ids = ['night', 'flat', 'tail', 'night', 'flat', 'night']
      for (let i = 0; i < 100; i++) {
        await wait()
        draw(1/60, ids[i % ids.length])
      }
      gpu.length = 0
      const t0 = await wait()
      let last = t0, scene, swaps = 0, resizes = 0
      while (last - t0 < seconds * 1000) {
        const now = await wait(), dt = now - last, s = (now - t0) / 1000
        last = now
        const cycle = Math.floor(s / 10), local = s - cycle * 10
        const manual = cycle !== 1
        const sync = {
          bpm: manual ? 0 : 120, confidence: manual || local > 1 ? 0 : .9,
          beat: 31 + 2 * local, bar: 7.75 + .5 * local,
        }
        let id = 'night'
        const start = performance.now()
        if (kind === 'switch') {
          const index = Math.floor(s * 2)
          id = ids[index % ids.length]
          if (scene !== id) { scene = id; swaps++ }
          const w = index % 16 === 3 ? 960 : 1280
          if (gl.canvas.width !== w) {
            setOutput(w, w * 9 / 16, 1)
            resizes++
          }
        }
        if ((manual && local > .5 && local < .65) || (local > 1.5 && local < 1.6)) runtime.manual()
        draw(dt / 1000, id, sync, { bass: manual ? 0 : .72, drop: Number(!manual && local > 4 && local < 4.1) })
        const cpu = performance.now() - start
        if (baseline !== JSON.stringify(lights())) throw Error('Audio modified shared lights')
        trace.push({ s, dt, id, cpu, cycle, ...sample() })
      }
      gl.getQueryParameter = original
      return { gpu, trace, swaps, resizes, error: gl.getError() }
    }, { kind, seconds })
    save(kind, { sha, ...data })
    const stats = x => {
      if (!x.length) return null
      x.sort((a, b) => a - b)
      return { n: x.length, p50: x[Math.floor(x.length * .5)], p95: x[Math.floor(x.length * .95)], max: x.at(-1) }
    }
    const intervals = data.trace.map(r => r.dt)
    report[kind] = {
      seconds, dropped: intervals.reduce((n,dt) => n + Math.max(0, Math.round(dt * .06) - 1), 0), late: intervals.filter(x => x > 25).length, swaps: data.swaps, resizes: data.resizes,
      intervals: stats(intervals), cpuSubmit: stats(data.trace.map(r => r.cpu)), gpu: stats(data.gpu),
    }
    console.log(kind, report[kind])
    save('metrics', report)
    assert.equal(data.error, 0)
    if (kind === 'travel') {
      // Stills left the stage at D. Manual D→A, controlled A→D with lock lost, then silent D→A.
      for (let k = 0; k < 3; k++) {
        const rows = data.trace.filter(x => x.cycle === k)
        assert.equal(rows[0].fov, k === 1 ? 48 : 30)
        assert.equal(rows.at(-1).fov, k === 1 ? 30 : 48)
        const moving = rows.filter(r => r.fov > 30 && r.fov < 48)
        assert(Math.abs(moving.at(-1).s - moving[0].s - (k === 1 ? 8 : 6)) < .1)
        assert(rows.every((r,i) => !i || (r.yaw - rows[i-1].yaw) * (k === 1 ? -1 : 1) >= -1e-6))
        assert(rows.every((r,i) => !i || Math.abs(r.yaw - rows[i-1].yaw) <= .04 * r.dt))
        assert.equal(rows.find(r => r.fov === 38).yaw, 0)
        assert(rows.some(r => r.fov === 38 && r.runner[2] < 0))
        assert(rows.some(r => r.fov === 38 && r.runner[2] > 0))
      }
    }
    assert.deepEqual(errors, [])
  }
  const disposed = await page.evaluate(() => {
    const { prepare, runtime, gl } = test
    prepare([])
    prepare([])
    return { clips: !!(runtime.clips('lead') || runtime.clips('runner')), glError: gl.getError() }
  })
  assert.deepEqual(disposed, { clips:false, glError:0 })
  assert.deepEqual(errors, [])
  assert(report.switch.swaps >= 99 && report.switch.resizes >= 14)
  assert.equal(report.switch.late, 0, 'T7 late frames in 60s')
} finally { await browser.close() }
