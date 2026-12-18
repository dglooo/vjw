// Chrome drives the real editor. Only the clock and music cues are controlled during capture.
import assert from 'node:assert/strict'
import { join } from 'node:path'

import { readFileSync } from 'node:fs'

export function mapped() {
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

export async function open(page, origin, out) {
  await page.goto(origin)
  page.setDefaultTimeout(15000)
  const snap = name => page.screenshot({ path: join(out, name + '.png') })
  const btn = name => page.getByRole('button', { name, exact: true })
  const field = name => page.getByLabel(name, { exact: true })
  const click = name => btn(name).click()
  const set = async (name, x) => {
    const box = field(name)
    await box.fill(String(x))
    await box.press('Enter')
    assert.equal(await box.inputValue(), String(x))
  }
  const state = () => page.evaluate(() => window.world())
  const setup = (start = false) =>
    page.evaluate(async start => {
      const { director, aiPaused } = await import('/src/app.ts')
      const { panel, live } = await import('/src/gl/live.ts')
      const { store } = await import('/src/store.ts')
      const source = start ? panel.newScene() : null
      if (start) director.cut(source)
      director.setHold(true)
      window.source = source
      window.edited = () => store.getSnapshot().edited
      window.live = () => live(window.edited())
      window.ctrl = () => window.live().world(1)
      window.world = () => window.live().doc.layers[1]?.world
      window.panel = panel
      window.paused = aiPaused
      window.sourceName = () => store.getSnapshot().source
      window.drops = 0
      document.addEventListener('drop', () => window.drops++)
    }, start)
  await setup(true)
  await page.waitForFunction(() => window.edited() === window.source)
  await page.keyboard.press('g')
  await field('Shader code').waitFor()
  await page.waitForFunction(() => window.edited() !== window.source)
  return { state, btn, field, click, snap, set, setup }
}

export async function imports(page, origin, out, mapped, withLook = false) {
  const { state, btn, field, click, snap, set, setup } = await open(page, origin, out)
  const glb = { name: 'Wolf.glb', mimeType: 'model/gltf-binary', buffer: mapped }
  await page.route('**/mapped.glb', r => r.fulfill({ body: mapped, contentType: glb.mimeType }))
  const picker = async (name, data) => {
    const event = page.waitForEvent('filechooser')
    await click(name)
    await (await event).setFiles(data)
  }
  const controls = page.locator('.world')
  const dropped = async (mode, scope = controls) => {
    await scope.evaluate(async (target, mode) => {
      const dt = new DataTransfer()
      let buf
      if (mode === 'invalid') buf = new Uint8Array(40)
      else {
        buf = new Uint8Array(await (await fetch('/mapped.glb')).arrayBuffer())
        if (mode === 'changed' || mode === 'shared') {
          const json = new TextDecoder().decode(buf.subarray(20, 20 + new DataView(buf.buffer).getUint32(12, true)))
          const marker = json.match(/"generator"\s*:\s*"/)
          buf[20 + marker.index + marker[0].length] = mode === 'shared' ? 89 : 88
        }
      }
      dt.items.add(new File([buf], mode + '.glb'))
      for (const name of ['dragover', 'drop']) {
        const e = new DragEvent(name, { dataTransfer: dt, bubbles: true, cancelable: true })
        if (target.dispatchEvent(e)) throw Error(name + ' not handled')
      }
    }, mode)
  }
  await click('+ World')
  await picker('Add GLB', glb)
  await page.waitForFunction(() => window.world()?.instances.length === 1)
  const first = await state()
  assert.notEqual(first.shots[0].radius, 6)
  await field('Clip').selectOption('3')
  if (withLook) {
    await field('Finish').selectOption('obsidian')
    await field('Ground').selectOption('wet')
    await click('Close')
    await page.keyboard.press('l')
    await set('Ground roughness', .53)
    await page.keyboard.press('g')
    await field('Finish').waitFor()
  }
  assert.equal(await page.evaluate(() => window.panel.save()), null)
  const sourceID = await page.evaluate(() => window.edited())
  await page.evaluate(() => {
    const rt = window.ctrl().runtime
    const actor = window.world().instances[0]
    const before = rt.clips(actor.id)
    window.playing = () => !!before && rt.clips(actor.id) === before
  })
  await dropped('invalid')
  await controls.getByText(/invalid.glb.*Re-export/).waitFor()
  await dropped('wolf')
  await page.waitForFunction(() => window.world()?.instances.length === 2)
  assert.equal((await state()).assets.length, 1)
  if (withLook) await field('Finish').selectOption('copper')
  await set('Position X', 1.4)
  const second = await state()
  await picker('Replace', { name: 'broken.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('not a GLB') })
  await controls.getByText(/broken.glb.*Re-export/).waitFor()
  assert.deepEqual(await state(), second)
  await snap('rollback')
  const start = performance.now()
  await dropped('changed')
  await page.waitForFunction(() => window.world().assets.length === 2)
  const replacementWallMs = performance.now() - start
  await click('Undo')
  await page.waitForFunction(() => window.world().assets.length === 1 && !window.ctrl().pending)
  await click('Redo')
  await page.waitForFunction(() => window.world().assets.length === 2 && !window.ctrl().pending)
  await field('Clip').selectOption('11')
  await set('Lens °', 53)
  const draft = await state()
  if (withLook) {
    assert.deepEqual(draft.instances.map(i => i.finish?.kind), ['obsidian','copper'])
    assert.deepEqual(draft.ground, {mode:'wet',roughness:.53,strength:.87})
  }
  assert.equal(draft.instances[1].translation[0], 1.4)
  assert.equal(draft.instances[1].id, second.instances[1].id)
  assert(await page.evaluate(() => window.playing() && window.drops === 0 && !window.sourceName()))
  const reload = page.waitForEvent('framenavigated', frame => frame === page.mainFrame())
  await page.evaluate(() => document.querySelector('#stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await reload
  await btn('Recover World draft').waitFor()
  await setup()
  assert(await page.evaluate(id => window.edited() !== id && !window.world() && window.paused(), sourceID))
  await click('Recover World draft')
  await btn('Relink').waitFor()
  await page.waitForFunction(() => window.ctrl()?.pending === false)
  assert.deepEqual(await state(), draft)
  assert(
    await page.evaluate(
      id =>
        window.edited() !== id &&
        window.paused() &&
        window.ctrl().runtime.clips(window.world().instances[0].id) &&
        window.ctrl().issues.size === 1,
      sourceID,
    ),
  )
  await click('OK, resume remote AI')
  await controls.getByText(/missing.*Relink the original GLB/).waitFor()
  assert.match(await page.evaluate(() => window.panel.save()), /missing.*Relink/)
  await snap('missing')
  await picker('Relink', glb)
  await controls.getByText(/Wolf.glb does not match.*Relink/).waitFor()
  assert.deepEqual(await state(), draft)
  await dropped('changed')
  await page.waitForFunction(() => window.ctrl().issues.size === 0 && !window.ctrl().pending)
  assert.deepEqual(await state(), draft)
  assert(await page.evaluate(() => window.drops === 0 && window.world().instances.every(i => window.ctrl().runtime.clips(i.id)?.length)))
  assert.equal(await page.evaluate(() => window.panel.save()), null)
  await snap('relinked')
  await click('Remove')
  await page.waitForFunction(() => window.ctrl().pending === false)
  await picker('Replace', glb)
  await controls.getByText('1 / 2 models').waitFor()
  await dropped('shared', btn('Replace'))
  await page.waitForFunction(key => window.world().assets[0] !== key && !window.ctrl().pending, first.assets[0])
  await click('Duplicate')
  await page.waitForFunction(() => window.world().instances.length === 2)
  const pair = await state()
  assert.equal(pair.assets.length, 1)
  const again = page.waitForEvent('framenavigated', frame => frame === page.mainFrame())
  await page.evaluate(() => document.querySelector('#stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await again
  await btn('Recover World draft').waitFor()
  await setup()
  await click('OK, resume remote AI')
  await page.waitForFunction(() => window.edited())
  await page.keyboard.press('g')
  await click('Recover World draft')
  await btn('Relink').waitFor()
  assert(await page.evaluate(() => window.ctrl().issues.size === 2))
  await dropped('shared')
  await page.waitForFunction(() => window.ctrl().issues.size === 0 && !window.ctrl().pending)
  assert(await page.evaluate(() => window.world().instances.every(i => window.ctrl().runtime.clips(i.id)?.length)))
  assert.deepEqual(await state(), pair)
  return {
    replacementWallMs, ...(withLook ? { draft, pair } : {}),
    picker: true,
    drop: true,
    rollback: true,
    forcedLoss: true,
    matchedDraft: true,
    originalPlaying: true,
    wrongRelinkRefused: true,
    correctRelinkSaved: true,
    sharedRelink: true,
    ackFirst: true,
  }
}

export async function controls(page, origin, out) {
  const { state, btn, field, click, snap, set } = await open(page, origin, out)
  await page.evaluate(async () => {
    const src = await (await fetch('/src/scenes/world.ts')).text()
    const T = await import(src.match(/from ["']([^"']*three\.js[^"']*)["']/)[1])
    const old = T.AnimationMixer.prototype.stopAllAction
    window.stops = 0
    T.AnimationMixer.prototype.stopAllAction = function () {
      window.stops++
      return old.call(this)
    }
  })
  const code = await field('Shader code').inputValue()
  // Existing authored grades must survive adding a World.
  const before = await page.evaluate(() => {
    window.panel.setPost(true)
    window.panel.setValue({ layer: 0, node: 'post' }, 'bloom', 0.27)
    return window.live().doc.post
  })
  await click('Night Shift')
  await page.waitForFunction(() => window.ctrl()?.pending === false)
  assert.deepEqual(await page.evaluate(() => window.live().doc.post), before)
  await snap('G')
  assert.equal((await state()).stage, 'night-shift')
  await page.evaluate(() => {
    if (window.stops < 2) throw Error('unverified mixer probe')
    window.stops = 0
    const rt = window.ctrl().runtime
    const clips = rt.clips('runner')
    window.continues = () => window.ctrl().runtime === rt && rt.clips('runner') === clips
  })
  await click('Runner')
  await set('Position X', 1.2)
  await set('Rotate ° Y', 18)
  await set('Scale', 0.87)
  await click('Hide')
  assert.equal((await state()).instances[1].visible, false)
  await click('Show')
  await set('Orbit °', 34)
  await set('Lens °', 44)
  await set('Key', 7.8)
  await set('Fill', 1.3)
  await set('Key axis Y', 4)
  await field('Key color').fill('#fefef0')
  await field('Fill color').fill('#8899aa')
  await field('Travel trigger').selectOption('manual')
  await click('Shader')
  assert.equal(await field('Shader code').inputValue(), code)
  await click('World')
  await click('Close')
  await page.keyboard.press('l')
  await field('Lens °').waitFor()
  assert.equal(await field('Lens °').inputValue(), '44')
  await snap('L')
  await field('Scale').click()
  assert(await field('Scale').evaluate(el => el === document.activeElement))
  await field('Scale').press('Enter')
  const lens = field('Lens ° slider')
  const rect = await lens.boundingBox()
  await page.mouse.move(rect.x + rect.width * 0.38, rect.y + rect.height / 2)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.61, rect.y + rect.height / 2, { steps: 5 })
  await page.mouse.up()
  const moved = (await state()).shots[0].fov
  assert(moved > 57)
  await page.keyboard.press('Control+z')
  assert.equal((await state()).shots[0].fov, 44)
  await page.keyboard.press('Control+Shift+z')
  assert.equal((await state()).shots[0].fov, moved)
  await page.keyboard.press('Control+z')
  await click('Travel to B')
  await page.waitForFunction(() => window.ctrl().runtime.traveling)
  await page.waitForFunction(() => !window.ctrl().runtime.traveling)
  await btn('Travel to A').waitFor()
  await click('Frame')
  assert((await state()).shots[1].radius > 3)
  await click('Store A')
  const framed = await state()
  assert.deepEqual(framed.shots[0], framed.shots[1])
  assert.equal(framed.lights.key.color, '#fefef0')
  assert.equal(framed.lights.fill.color, '#8899aa')
  assert.equal(framed.lights.key.direction[1], 4)
  assert.equal(framed.lights.key.intensity, 7.8)
  assert.equal(framed.lights.fill.intensity, 1.3)
  assert.equal(framed.trigger, 'manual')
  assert.equal(framed.instances[1].scale, 0.87)
  assert(await page.evaluate(() => window.continues() && window.stops === 0))
  await field('Clip').selectOption('3')
  assert.equal((await state()).instances[0].clip, 3)
  assert.equal(await page.evaluate(() => window.stops), 1)
  await click('Hide')
  assert.equal(await page.evaluate(() => window.panel.save()), null)
  const persisted = await page.evaluate(async () => (await import('/src/library.ts')).library.get(window.edited()).layers[1].world)
  assert.deepEqual(persisted, await state())
  await click('Remove')
  await click('Duplicate')
  await page.waitForFunction(() => window.world()?.instances.length === 2)
  const dup = await state()
  assert.equal(dup.assets.length, 1)
  assert.notEqual(dup.instances[0].id, dup.instances[1].id)
  await page.keyboard.press('g')
  await field('Lens °').waitFor()
  await click('Undo')
  assert.equal((await state()).instances.length, 1)
  await click('Redo')
  assert.equal((await state()).instances.length, 2)
  await page.keyboard.press('l')
  await page.locator('.layer.on [aria-label="Remove layer"]').click()
  await page.keyboard.press('g')
  await click('+ World')
  await field('Lens °').waitFor()
  assert.equal((await state()).instances.length, 0)
  await click('Undo')
  assert.equal(await field('Shader code').inputValue(), code)
  return { moved, existingPost: before, mixerRestarts: 0, shared: true, duplicate: true, travel: true, persisted }
}

export async function history(page, origin) {
  await page.goto(origin)
  return page.evaluate(async () => {
    const { director } = await import('/src/app.ts')
    const { library, sceneDb } = await import('/src/library.ts')
    const { store } = await import('/src/store.ts')
    const { edits } = await import('/src/undo.ts')
    const { panel, live, tile, gpu } = await import('/src/gl/live.ts')
    const { gl } = await import('/src/gl/engine.ts')
    const { dirty, docs } = await import('/src/edit.ts')
    const { draftAssets } = await import('/src/world/session.ts')
    const { nightShift } = await import('/src/world/night.ts')
    const { spec, bytes } = await nightShift()
    const {
      assets: [key],
    } = spec
    const blob = new Blob([bytes])
    const assert = (v, why) => {
      if (!v) throw Error(why)
    }
    const wait = async (test, why) => {
      for (let i = 0; i < 300; i++) {
        await new Promise(requestAnimationFrame)
        if (await test()) return
      }
      throw Error('Timeout: ' + why)
    }
    const { ring } = await import('/src/scenes/history.ts')
    const warm = ring(gl, [32, 32], 2)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, warm.tex)
    const { glState, restore } = await import('/src/gl/glstate.ts')
    const previous = glState(gl, ['unit3.TEXTURE_2D_ARRAY'])
    warm.dispose()
    restore(gl, previous)
    assert(gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY) !== warm.tex, 'stale ring')
    gl.activeTexture(gl.TEXTURE0)
    const source = panel.newScene()
    director.cut(source)
    await wait(() => store.getSnapshot().edited === source, 'new scene')
    director.setHold(true)
    assert(panel.addWorld(spec, new Map([[key, blob]])), 'add')
    assert(!panel.addWorld(), 'duplicate World')
    const w = live(source).world(1)
    await wait(() => !w.pending, 'initial')
    assert(!w.issues.size, JSON.stringify([...w.issues]))
    const clips = w.runtime.clips('runner')
    assert(clips.length > 3, 'clip')
    const world = () => live(source).doc.layers[1].world
    const lens = fov => {
      const d = structuredClone(world())
      d.shots[0].fov = fov
      panel.setWorld(1, d, '0/fov')
    }
    lens(41)
    lens(42)
    assert(edits.undo() && world().shots[0].fov === spec.shots[0].fov, 'undo')
    assert(edits.redo() && world().shots[0].fov === 42 && w.runtime.clips('runner') === clips, 'no reparse')
    const bundle = async () => {
      const doc = live(source).doc
      return JSON.parse(await (await library.bundle(doc, draftAssets(doc))).text())
    }
    assert((await bundle()).worldAssets.length === 1, 'draft export')
    const race = async as => {
      const real = sceneDb.commit
      let unblock
      sceneDb.commit = async (...args) => {
        await new Promise(r => (unblock = r))
        return real(...args)
      }
      const before = world().shots[0].fov
      const promise = as ? panel.saveAs('copy', 'copy') : panel.save()
      await wait(() => unblock, 'commit')
      lens(before + 1)
      unblock()
      const status = await promise
      sceneDb.commit = real
      assert((as ? status?.includes('Newer edits') : status === null) && dirty.has(source), 'dirty after race ' + status)
      assert(library.get(as ? 'copy' : source).layers[1].world.shots[0].fov === before && world().shots[0].fov === before + 1, 'snapshot')
    }
    await race(false)
    await race(true)
    // The bundled GLB's JSON has a string property that can change without changing the scene.
    const changed = new Uint8Array(bytes.slice(0))
    const json = new TextDecoder().decode(changed.subarray(20, 20 + new DataView(bytes).getUint32(12, true)))
    const marker = json.match(/"generator"\s*:\s*"/)
    assert(marker, 'generator')
    changed[20 + marker.index + marker[0].length] = 88
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', changed)), b => b.toString(16).padStart(2, '0')).join('')
    const replacement = { ...world().instances[0], digest: hash }
    assert(await panel.loadWorld(1, replacement, new Blob([changed]), 'changed.glb'), 'replace')
    assert(world().instances[0].digest === hash && (await bundle()).worldAssets.length === 2, 'unsaved replacement')
    edits.undo()
    await wait(() => !w.pending, 'restore old')
    assert(world().instances[0].digest === key && w.runtime.clips('lead') && w.runtime.clips('runner') === clips, 'old restored')
    edits.redo()
    await wait(() => !w.pending, 'redo new')
    assert(world().instances[0].digest === hash && w.runtime.clips('lead') && !w.issues.size, 'redo from history')
    assert((await panel.save()) === null && !dirty.has(source), 'save')
    const tileLive = tile(library.get(source), 320, 180)
    assert(tileLive.world(1) !== w, 'tile')
    tileLive.dispose()
    const locks = async () => (await navigator.locks.query()).held.filter(l => l.name.startsWith('vjw:world:')).length
    assert((await locks()) === 2, 'shared locks')
    director.setPlaylist([source, 'copy'])
    director.next()
    await wait(() => store.getSnapshot().edited === 'copy', 'transition')
    assert(!edits.undo() && !edits.redo(), 'clear')
    const other = live('copy').world(1)
    assert(other !== w && w.runtime.clips('lead'), 'outgoing')
    await wait(() => !other.pending, 'copy')
    assert(other.runtime.clips('lead') && other.runtime.clips('runner'), 'copy actors')
    const missing = structuredClone(library.get('copy'))
    missing.id = 'missing'
    missing.layers[1].world.instances[0].digest = 'b'.repeat(64)
    missing.layers[1].world.assets.push('b'.repeat(64))
    docs.set('missing', missing)
    director.cut('missing')
    await wait(() => store.getSnapshot().edited === 'missing' && !live('missing').loadingWorld(), 'missing')
    const m = live('missing').world(1)
    assert(m.issues.get('lead')?.includes('Relink') && m.runtime.clips('runner'), 'partial')
    const err = gl.getError()
    assert(!gpu.ended() && !err, 'GL ' + err)
    return { transition: true, dirtyRaces: 2, history: true, clips: clips.length, partial: [...m.issues], tile: true }
  })
}

export async function stage(page, origin, out) {
  await page.setViewportSize({ width: 1280, height: 720 })
  const { click, snap } = await open(page, origin, out)
  await page.evaluate(() => {
    const target = window.live(),
      render = target.render
    target.render = (...args) => {
      const start = performance.now()
      render(...args)
      if (target.world(1)?.runtime?.clips('runner')) {
        window.firstPairSubmitMs = performance.now() - start
        target.render = render
      }
    }
  })
  const start = performance.now()
  await click('Night Shift')
  await page.waitForFunction(() => window.ctrl()?.pending === false)
  const castWallMs = performance.now() - start
  await snap('Night-Shift')
  // Hand off the same live layer from app.frame to the deterministic frame driver.
  await page.evaluate(async () => {
    const native = requestAnimationFrame
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('app.frame not running')), 3000)
      window.requestAnimationFrame = cb => {
        if (cb.name !== 'frame') return native(cb)
        clearTimeout(timer)
        window.requestAnimationFrame = native
        native(resolve)
        return 0
      }
    })
  })
  const firstPairSubmitMs = await page.evaluate(() => window.firstPairSubmitMs)
  assert(Number.isFinite(firstPairSubmitMs))
  return { castWallMs, firstPairSubmitMs }
}
