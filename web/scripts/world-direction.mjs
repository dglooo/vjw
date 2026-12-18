// From web/, set WORLD_URL and WORLD_OUT. Use a clean Vite dev server for the editor's module graph.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { open, imports, mapped } from './world3d-editor.mjs'

const mode = process.argv[2]
assert(['looks','editor','recovery'].includes(mode))
const url = new URL(process.env.WORLD_URL)
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname) && url.protocol==='http:')
const base = url.origin, out = process.env.WORLD_OUT
mkdirSync(out,{recursive:true})
const viewport = mode==='editor' ? {width:1440,height:900} : {width:1280,height:720}
const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const browser = await chromium.launch({channel:'chrome',headless:true})
const errors = []
const report = {sha,base,viewport,scale:1,chrome:browser.version(),command:'node scripts/world-direction.mjs '+mode,errors}
async function fresh() {
  const page = await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
  await page.route(/^https?:/, route=>{
    const req = route.request(), u = new URL(req.url())
    if (u.origin!==base) return route.abort()
    if (u.pathname==='/__marks') return route.fulfill({contentType:'application/json',body:'null'})
    if (req.method()!=='GET') return route.abort()
    if (u.pathname==='/wd') return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="stage"></canvas>'})
    if (u.pathname==='/favicon.ico') return route.fulfill({status:204})
    return route.continue()
  })
  await page.addInitScript(()=>{
    localStorage.setItem('vjw.quality','60-full')
    localStorage.setItem('vjw.profile','full')
  })
  return page
}
try {
  const page = await fresh()
  if (mode==='editor') await editor(page)
  else await fixture(page)
  assert.deepEqual(errors,[])
} finally {
  writeFileSync(out+'/'+mode+'.json',JSON.stringify(report,null,2))
  await browser.close()
}

async function editor(page) {
  const {click,field,set,state,snap} = await open(page,base,out)
  await click('Night Shift')
  await page.waitForFunction(()=>window.ctrl()?.pending===false && window.ctrl().runtime?.clips('runner'))
  const stock = await state()
  const finish = field('Finish'), ground = field('Ground')
  await finish.selectOption('chrome')
  await ground.selectOption('wet')
  assert.deepEqual((await state()).instances[0].finish,{kind:'chrome',roughness:.12,strength:.62})
  await finish.selectOption('')
  await ground.selectOption('')
  assert.deepEqual(await state(),stock)
  await finish.selectOption('chrome')
  await set('Finish strength',1.28)
  await click('Runner')
  await finish.selectOption('copper')
  await ground.selectOption('wet')
  await snap('G-look')
  await click('Close')
  await page.keyboard.press('l')
  await set('Ground roughness',.35)
  const slider = field('Ground strength slider')
  await slider.scrollIntoViewIfNeeded()
  const rect = await slider.boundingBox()
  async function drag(from,to) {
    const y = rect.y + rect.height/2
    await page.mouse.move(rect.x+rect.width*from,y)
    await page.mouse.down()
    await page.mouse.move(rect.x+rect.width*to,y,{steps:4})
    await page.mouse.up()
    return (await state()).ground.strength
  }
  const a = await drag(.8,.5)
  const t = performance.now()
  const b = await drag(.5,.24)
  report.drags = {a,b,separationUpperMs:performance.now()-t}
  assert(a>b && a<.87 && report.drags.separationUpperMs<1000)
  for (const [key,expected] of [['z',a],['z',.87],['Shift+z',a],['Shift+z',b]]) {
    await page.keyboard.press('Control+'+key)
    assert.equal((await state()).ground.strength,expected)
  }
  await ground.selectOption('reduced')
  await snap('L-look')
  await page.keyboard.press('g')
  await ground.waitFor()
  // Force one failed allocation. The fallback is runtime status, never an undo step.
  await page.evaluate(async ()=>{
    const {three,gl,MODEL_SPIKE} = await import('/scripts/world-fixture.js')
    const {R} = three(gl,MODEL_SPIKE)
    const check = gl.checkFramebufferStatus
    gl.checkFramebufferStatus = function(target) {
      const t = R.getRenderTarget()
      if (t?.width<=640 && t.height<=360) {
        gl.checkFramebufferStatus = check
        return gl.FRAMEBUFFER_UNSUPPORTED
      }
      return check.call(this,target)
    }
  })
  await ground.selectOption('wet')
  const fallback = page.locator('.world [role=status]')
  await fallback.waitFor()
  report.fallback = await fallback.innerText()
  assert.match(report.fallback,/Reduced ground/)
  await snap('fallback')
  await click('Undo')
  assert.equal((await state()).ground.mode,'reduced')
  await fallback.waitFor({state:'hidden'})
  await click('Redo')
  const look = report.look = await state()
  assert.equal(look.ground.mode,'wet')
  assert.equal(look.ground.strength,b)
  assert.equal(look.instances[0].finish.strength,1.28)
  assert.deepEqual(look.instances[1].finish,{kind:'copper',roughness:.30,strength:.64})
  const {bundle,id,...saved} = await page.evaluate(async ()=>{
    const {library} = await import('/src/library.ts')
    const {edits} = await import('/src/undo.ts')
    const {renderer} = await import('/src/gl/caps.ts')
    const error = await window.panel.save()
    if (error) throw Error(error)
    const id = window.edited()
    const bundle = await (await library.bundle(library.get(id))).text()
    const bad = JSON.parse(bundle)
    bad.scenes[0].layers[1].world.ground.strength = 1.01
    const top = edits.top(), old = window.world(), rt = window.ctrl().runtime
    const rejection = await library.importFile(new File([JSON.stringify(bad)],'bad.json'))
    const isolated = top===edits.top() && old===window.world() && rt===window.ctrl().runtime
    const locks = (await navigator.locks.query()).held.filter(l=>l.name.startsWith('vjw:world:'))
    return {bundle,id,renderer,rejection,isolated,locks}
  })
  Object.assign(report,saved)
  assert(saved.isolated)
  assert.match(saved.rejection,/ground.strength/)
  assert.deepEqual(saved.locks.map(l=>l.name),look.assets.map(k=>'vjw:world:'+k))
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#ui > *'))
  await page.evaluate(async ()=>{
    const {library} = await import('/src/library.ts')
    window.savedWorld = id=>library.get(id)?.layers[1].world
  })
  const reopened = await page.waitForFunction(id=>window.savedWorld(id),id)
  assert.deepEqual(await reopened.jsonValue(),look)
  await page.close()
  const clean = await fresh()
  await open(clean,base,out)
  const imported = await clean.evaluate(async ({id,bundle})=>{
    const {library,sceneDb} = await import('/src/library.ts')
    if (library.get(id)) throw Error('Expected empty profile')
    const error = await library.importFile(new File([bundle],'look.json'))
    if (error) throw Error(error)
    const world = library.get(id).layers[1].world
    for (const key of world.assets) await sceneDb.asset(key)
    return world
  },{id,bundle})
  assert.deepEqual(imported,look)
  report.roundTrip = {reload:true,portable:true,assets:imported.assets.length}
  await clean.close()
  report.mapped = await imports(await fresh(),base,out,mapped(),true)
  console.log(report.drags,report.fallback,report.roundTrip)
}

async function fixture(page) {
  await page.goto(base+'/wd')
  const data = await page.evaluate(async mode=>{
    const { gl, stage, createWorld, three, worldStage, render, setOutput, scenes, catalog,
      docs, live, prepare, nightShift, ZERO_SYNC, MODEL_SPIKE } = await import('/scripts/world-fixture.js')
    Object.assign(scenes, { catalog, live })
    setOutput(1280,720,1)
    const {spec,bytes} = await nightShift()
    const { R } = three(gl,MODEL_SPIKE)
    const renderer = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const memory = () => ({ ...R.info.memory, programs: R.info.programs.length })
    const before = memory()
    const units = new Set()
    const active = gl.activeTexture
    gl.activeTexture = function(unit) { units.add(unit-gl.TEXTURE0); active.call(this, unit) }
    MODEL_SPIKE.diff = true
    let layer, runtime, input
    const ref = 'native/wd'
    catalog.set(ref, {
      id:ref, kind:'generator', name:'Night Shift', credit:'CC0 Wolf', inputs:[], alpha:'straight',
      create() {
        layer = worldStage(gl, MODEL_SPIKE, spec.stage)
        const draw = layer.draw
        layer.draw = (...args) => { input = args[5]; return draw(...args) }
        runtime = createWorld(layer, spec)
        return {...runtime,draw(f,...args) {runtime.draw({...f,time:pose,dt:delta},...args)}}
      },
    })
    docs.set('wd', {id:'wd', v:1, name:'wd', star:false,
      layers:[{ gen:{ref}, fx:[], blend:'normal', opacity:1, speed:1, res:1 }],
      post:{ref:'native/finish',values:{bloom:.18,vignette:.43,saturation:1.08,contrast:1.07}}})

    const level = {bass:0,mid:0,treb:0}
    const energy = { bands:new Float32Array(32), level, att:level }
    let clock = 0, pose = 0, delta = 0
    const draw = (dt=0,to=null,mix=0) => {
      capture = undefined
      pose += dt
      delta = dt
      dt ||= 1/60
      clock += dt
      render({from:'wd',to,mix}, {
        time:clock,audioNow:clock,dt,width:stage.width,height:stage.height,
        sync:ZERO_SYNC,energy,onsets:[],lastOnset:null,
      }, {},null,{ gain:1, flash:0 })
    }
    async function load(item) {
      let done = false, ok = false, error
      runtime.load(item, bytes).then(value => { ok = value }, e => {error = e}).finally(() => {done=true})
      for (let i=0; !done && i<240; i++) {
        await new Promise(requestAnimationFrame)
        draw()
      }
      if (!ok) throw error ?? Error('Load did not complete')
    }
    const checks = {}
    const frames = {}
    const wet = { mode:'wet', roughness:.23, strength:.87 }
    const low = {...wet, mode:'reduced'}
    const chrome = { kind:'chrome', roughness:.12, strength:.62 }
    const depths = [], mirrors = [], shots = {}, liveTargets = new Set()
    const get = R.renderLists.get
    R.renderLists.get = function(scene,depth) { depths.push(depth); return get.call(this,scene,depth) }
    const original = R.render
    const plane = () => layer.scene.children.find(o=>o.material?.uniforms?.mirror)
    let beauty, hidden, capture
    R.render = function(scene,camera) {
      if (scene === layer.scene) {
        if (camera !== layer.camera) {
          const t = R.getRenderTarget()
          if (!liveTargets.has(t)) {
            liveTargets.add(t)
            t.addEventListener('dispose',()=>liveTargets.delete(t))
          }
          mirrors.push({width:t.width,height:t.height,depth:t.depthBuffer,samples:t.samples,
            type:t.texture.type,hidden:!plane().visible,colorSpace:t.texture.colorSpace})
          capture = t.texture
        } else {
          beauty = plane()?.material.uniforms.wet.value ?? 0
          hidden = !plane()?.visible
          if (beauty && capture !== plane().material.uniforms.mirror.value) throw Error('stale texture')
        }
      }
      return original.call(this,scene,camera)
    }
    function edit(ground,finish) {
      const next = structuredClone(runtime.spec)
      if (ground) next.ground = ground
      else delete next.ground
      if (finish) next.instances[0].finish = finish
      else delete next.instances[0].finish
      runtime.edit(next)
    }
    function snap(name,ground,finish) {
      const n = mirrors.length
      edit(ground,finish)
      draw()
      frames[name] = stage.toDataURL()
      shots[name] = { draws:mirrors.length-n,live:liveTargets.size,beauty,hidden,status:runtime.status,
        camera:layer.camera.position.toArray(),paws:layer.floor?.paws.map(p=>p.toArray()),...memory() }
    }

    function dispose() {
      prepare([])
      runtime.dispose()
    }
    async function startNight() {
      pose = 0
      prepare(['wd'])
      for (const item of spec.instances) await load(item)
      runtime.manual()
      draw()
    }
    await startNight()
    const diagnostics = {}
    if (mode==='looks') {
      const copper = { kind:'copper', roughness:.3, strength:.64 }
      const obsidian = { kind:'obsidian', roughness:.1, strength:1.48 }
      const card = document.createElement('canvas')
      card.width = 480
      card.height = 270
      const ctx = card.getContext('2d')
      const cross = .175+5.575*.655
      for (const [view,dt] of [['A',0],['C',cross],['D',6-cross]]) {
        draw(dt)
        for (const [label,finish] of [['original'],['chrome',chrome],['copper',copper],['obsidian',obsidian],['restored']]) {
          const name = view+'-'+label
          snap(name,undefined,finish)
          ctx.drawImage(stage,0,0,480,270)
          frames[name+'-480'] = card.toDataURL()
        }
        const read = name=>frames[view+'-'+name]
        checks[view+'-restore'] = read('original')===read('restored')
        checks[view+'-finishes'] = new Set(['original','chrome','copper','obsidian'].map(read)).size===4
        snap(view+'-reduced',low,chrome)
        snap(view+'-sharp',{...wet,roughness:0},chrome)
        snap(view+'-rough',{...wet,roughness:1},chrome)
        snap(view+'-wet',wet,chrome)
        checks[view+'-mirror'] = shots[view+'-wet'].draws===1 && shots[view+'-reduced'].draws===0 &&
          (view==='D' || new Set(['sharp','rough','wet','reduced'].map(read)).size===4)
        // Recreate the study's byte control on a fresh mirror only. No change to the beauty or post target.
        edit(low,chrome)
        draw()
        const bind = R.setRenderTarget
        R.setRenderTarget = function(t,...rest) {
          if (t?.width===640 && t.height===360) t.texture.type = 1009
          return bind.call(this,t,...rest)
        }
        snap(view+'-byte',wet,chrome)
        R.setRenderTarget = bind
        checks[view+'-byte'] = mirrors.at(-1)?.type===1009 && (view==='D' || read('byte')!==read('wet'))
        edit()
        draw()
      }
      dispose()
      await startNight()
      edit(wet,chrome)
      draw(3.2)
      for (let i=0;i<=10;i++) {
        if (i) draw(.1)
        snap('stride-'+(32+i),wet,chrome)
      }
      checks.visible = Object.values(shots).every(s=>!s.status)
      diagnostics.contact = 'Visual review required. Stride PNG names in tenths of seconds.'
      dispose()
    } else {
      const actor = input.actors.get('lead')
      const stale = runtime.load(spec.instances[0],bytes)
      runtime.cancel()
      checks.cancelled = !await stale && actor===input.actors.get('lead')
      const skin = actor.root.getObjectByProperty('isSkinnedMesh',true)
      const source = skin.material
      const clone = source.clone
      // Use the existing mirror as a valid texture reference for simulated excessive sampler demand.
      snap('preflight',wet)
      const texture = [...liveTargets][0].texture
      source.clone = function() {
        const copy = clone.call(this)
        for (let i=0;i<16;i++) copy['excess'+i] = texture
        return copy
      }
      snap('excess',wet,chrome)
      delete source.clone
      checks.sampler = skin.material===source && runtime.status?.includes('texture maps') &&
        frames.excess===frames.preflight
      // Exercise the Three error callback with a real failed link. Never bind an invalid program.
      const shader = gl.createShader(gl.FRAGMENT_SHADER)
      gl.shaderSource(shader,'invalid GLSL')
      gl.compileShader(shader)
      const program = gl.createProgram()
      gl.attachShader(program,shader)
      gl.linkProgram(program)
      const render3 = R.render
      let injected = false
      R.render = function(scene,camera) {
        render3.call(this,scene,camera)
        if (camera===layer.camera && !injected) {
          injected = true
          R.debug.onShaderError(gl,program)
        }
      }
      snap('shader',wet,chrome)
      R.render = render3
      checks.shaderCallback = injected && !gl.getProgramParameter(program,gl.LINK_STATUS) &&
        runtime.status?.includes('shader failed') && skin.material===source && frames.shader===frames.preflight
      gl.deleteProgram(program)
      gl.deleteShader(shader)
      snap('recovered',wet,chrome)
      checks.recovered = !runtime.status && !!skin.material.envMap
      await load(runtime.spec.instances[0])
      checks.replacement = actor!==input.actors.get('lead') && !runtime.status && skin.material===source
      const engine = performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname==='/src/gl/engine.ts')
      const {setTransition} = await import(engine?.name ?? '/src/gl/engine.ts')
      setTransition('own/crossfade')
      docs.set('flat',{id:'flat',v:1,name:'Flat',star:false,
        layers:[{gen:{ref:'native/tunnel'},fx:[],blend:'normal',opacity:1,speed:1,res:1}]})
      prepare(['wd','flat'])
      for (const mix of [0,.5,1]) {
        draw(0,'flat',mix)
        frames['fade-'+mix] = stage.toDataURL()
      }
      checks.fade = !live('flat').errors.length && new Set([0,.5,1].map(n=>frames['fade-'+n])).size===3 &&
        liveTargets.size===1
      dispose()
      await startNight()
      edit(wet,chrome)
      const resized = []
      for (const [w,h] of [[1280,720],[960,720],[1600,900],[1440,1080],[1280,720]]) {
        setOutput(w,h,1)
        draw()
        resized.push([mirrors.at(-1).width,mirrors.at(-1).height,liveTargets.size])
      }
      checks.resize = JSON.stringify(resized)===JSON.stringify([[640,360,1],[480,360,1],[640,360,1],[480,360,1],[640,360,1]])
      checks.format = mirrors.every(m=>m.type===1016 && m.hidden && m.depth && m.samples===0)
      snap('healthy',wet,chrome)
      const lead = input.actors.get('lead')
      const throwingSkin = lead.root.getObjectByProperty('isSkinnedMesh',true)
      let throws=0
      const saved = () => [R.getClearAlpha(),R.autoClear,R.autoClearDepth,R.autoClearColor,
        R.autoClearStencil,R.toneMapping,R.xr.enabled,R.shadowMap.autoUpdate,R.getScissorTest()]
      const baseline = saved()
      const depthStart = depths.length
      throwingSkin.onBeforeRender = (_,__,eye)=>{
        if (eye===layer.camera) return
        throws++
        R.setScissorTest(true)
        R.setViewport(0,0,3,3)
        R.setScissor(1,1,1,1)
        R.setClearColor(0xff0000,1)
        R.autoClear = R.autoClearDepth = R.autoClearColor = R.autoClearStencil = false
        R.toneMapping = 3
        R.xr.enabled = true
        R.shadowMap.autoUpdate = true
        throw Error('injected mirror draw')
      }
      snap('fault',wet,chrome)
      for(let i=0;i<6;i++) draw()
      const failure = runtime.status
      checks.recoveredState = JSON.stringify(baseline)===JSON.stringify(saved()) &&
        !plane().material.uniforms.wet.value && !plane().material.uniforms.mirror.value && plane().visible
      snap('fault-reduced',low,chrome)
      checks.throw = throws===1 && failure?.includes('injected') && !liveTargets.size &&
        frames.fault===frames['fault-reduced'] && frames.fault!==frames.healthy
      dispose()
      await startNight()
      snap('new-stage',wet,chrome)
      checks.shared = !shots['new-stage'].draws && runtime.status?.includes('Reduced') &&
        frames['new-stage']===frames['fault-reduced']
      dispose()
      checks.depth = Math.max(...depths.slice(depthStart))<=1 && depths.length>depthStart
      checks.noTargets = !liveTargets.size
      Object.assign(diagnostics,{depthStart,throws,failure,resized})
    }
    R.render = original
    R.renderLists.get = get
    const after = memory()
    gl.activeTexture = active
    const guards = MODEL_SPIKE.diffs.filter(d=>Object.keys(d.d).length)
    return {renderer,before,checks,shots,mirrors,after,depths,diagnostics,frames,
      guards,guardCount:MODEL_SPIKE.diffs.length,maxUnit:Math.max(...units),glError:gl.getError()}
  },mode)
  const {frames,...metrics} = data
  Object.assign(report,metrics)
  for (const [name,url] of Object.entries(frames)) writeFileSync(out+'/'+name+'.png', Buffer.from(url.split(',')[1],'base64'))
  console.log({checks:report.checks,diagnostics:report.diagnostics,after:report.after,glError:report.glError})
  for (const [name,value] of Object.entries(report.checks)) assert.equal(value,true,name)
  assert.deepEqual(errors,[])
  assert.deepEqual(report.guards,[])
  assert.ok(report.maxUnit < 16)
  assert.equal(report.glError,0)
  assert.equal(report.after.geometries,0)
  assert.ok(report.after.textures <= report.before.textures+1) // shared DFG
}
