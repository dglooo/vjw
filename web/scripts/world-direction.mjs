// From web/, set WORLD_URL and WORLD_OUT. Use a clean Vite dev server for the editor's module graph.
// direction waits in G for the author's reply.json. Supply the resulting WORLD_TAKE=<out>/take.json
// to replay (fixed 60 Hz, ffmpeg), editor and recovery. Keep each run in a separate directory.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { open, imports, mapped } from './world3d-editor.mjs'

const mode = process.argv[2]
assert(['looks','editor','recovery','direction','replay'].includes(mode))
const url = new URL(process.env.WORLD_URL)
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname) && url.protocol==='http:')
const base = url.origin, out = process.env.WORLD_OUT
mkdirSync(out,{recursive:true})
const take = process.env.WORLD_TAKE && JSON.parse(readFileSync(process.env.WORLD_TAKE,'utf8'))
if (mode==='replay') assert(take,'Supply WORLD_TAKE pointing to the accepted take.json')
const viewport = mode==='editor' ? {width:1440,height:900} : {width:1280,height:720}
const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const browser = await chromium.launch({channel:'chrome',headless:true})
const errors = []
const report = {sha,base,WORLD_TAKE:process.env.WORLD_TAKE,viewport,scale:1,chrome:browser.version(),command:'node scripts/world-direction.mjs '+mode,errors}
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
  else if (mode==='direction') await direction(page)
  else {
    await fixture(page)
    if (mode==='recovery' && take) {
      await page.close()
      await playbackLoss(await fresh())
    }
  }
  assert.deepEqual(errors,[])
  report.complete = true
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(out+'/'+mode+'.json',JSON.stringify(report,null,2))
  await browser.close()
}

async function idleOwner(page,id,look) {
  await page.evaluate(async id=>{
    const {director}=await import('/src/app.ts')
    const {live}=await import('/src/gl/live.ts')
    const {store}=await import('/src/store.ts')
    director.setHold(true)
    director.cut(id)
    window.restored=()=>store.getSnapshot().edited===id && live(id).world(1)
  },id)
  await page.waitForFunction(()=>window.restored()?.runtime?.clips('runner') && !window.restored().pending)
  const owner=await page.evaluate(()=>{
    const {spec,direction}=window.restored().runtime
    const {mode,starts,ticket,pending}=direction
    return {spec,mode,starts,ticket,pending}
  })
  assert.deepEqual(owner.spec,look)
  assert(owner.mode==='Manual' && !owner.ticket && !owner.pending && !owner.starts)
  return owner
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
  if (take) {
    const without=await state()
    await page.evaluate(direction=>window.panel.setWorld(1,{...window.world(),direction}),take)
    await click('Undo')
    assert.deepEqual(await state(),without)
    await click('Redo')
    assert.deepEqual((await state()).direction,take)
  }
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
  if (take) report.reloadOwner=await idleOwner(page,id,look)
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
  if (take) report.portableOwner=await idleOwner(clean,id,look)
  report.roundTrip = {reload:true,portable:true,assets:imported.assets.length}
  await clean.close()
  report.mapped = await imports(await fresh(),base,out,mapped(),true)
  console.log(report.drags,report.fallback,report.roundTrip)
}

async function fixture(page) {
  await page.goto(base+'/wd')
  if (mode==='replay') {
    mkdirSync(out+'/frames',{recursive:true})
    await page.exposeFunction('recordFrame',(frame,url)=>{
      const jpg=Buffer.from(url.split(',')[1],'base64')
      assert(jpg.length>3000 && jpg[0]===255 && jpg[1]===216)
      writeFileSync(out+'/frames/'+frame+'.jpg',jpg)
    })
  }
  const data = await page.evaluate(async ({mode,take})=>{
    const { gl, stage, createWorld, three, worldStage, render, setOutput, scenes, catalog,
      docs, live, prepare, nightShift, ZERO_SYNC, MODEL_SPIKE } = await import('/scripts/world-fixture.js')
    Object.assign(scenes, { catalog, live })
    setOutput(1280,720,1)
    const {spec,bytes} = await nightShift()
    if (mode==='replay') spec.direction=take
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
        runtime = createWorld(layer, spec, undefined, mode==='replay'?()=>clock:undefined)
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
      if (mode!=='replay') runtime.manual()
      draw()
    }
    await startNight()
    const diagnostics = {}
    if (mode==='replay') {
      edit(wet,chrome)
      draw(1/60)
      const d=runtime.direction, cam=layer.camera, runner=input.actors.get('runner')
      d.bind(()=>({scene:'wd',layer:0,generation:0,owner:0}))
      diagnostics.fixture=runtime.spec
      const trace=diagnostics.trace=[]
      const {floor}=layer
      // Use animated head/ear skin vertices, not bind-pose or rigid bounding boxes.
      function head(id) {
        const samples=[]
        input.actors.get(id).root.traverse(mesh=>{
          if (!mesh.isSkinnedMesh) return
          const {skinIndex,skinWeight}=mesh.geometry.attributes
          for (let i=0;i<skinIndex.count;i++) {
            let w=0
            for (let j=0;j<4;j++) {
              const bone=mesh.skeleton.bones[skinIndex.getComponent(i,j)]
              if (/Head|Ear/.test(bone.name)) w+=skinWeight.getComponent(i,j)
            }
            if (w>.5) samples.push([mesh,i])
          }
        })
        if (!samples.length) throw Error('Missing head mesh')
        return ()=>{
          const p=cam.position.clone()
          let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
          for (const [mesh,i] of samples) {
            mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).project(cam)
            const x=(1+p.x)/2,y=(1-p.y)/2
            left=Math.min(left,x)
            right=Math.max(right,x)
            top=Math.min(top,y)
            bottom=Math.max(bottom,y)
          }
          return {left,right,top,bottom,width:right-left,margin:Math.min(left,1-right,top,1-bottom)}
        }
      }
      const leadHead=head('lead'), runnerHead=head('runner')
      function step(tag) {
        draw(1/60)
        const r={tag,clock,mode:d.mode,beat:d.beat,starts:d.starts,error:d.error,view:runtime.view,
          eye:cam.position.toArray(),at:runner.model.position.toArray(),facing:runner.model.rotation.y,
          gait:runner.mixer.time,exposure:R.toneMappingExposure,wet:beauty}
        if (d.error) throw Error(d.error)
        trace.push(r)
        return r
      }
      function until(tag,goal) {
        for(let i=0;i<480;i++) {
          const r=step(tag)
          if (r.mode===goal) return r
        }
        throw Error(tag+' expected '+goal)
      }
      const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
      const entry=step('idle')
      d.preview('saved')
      for (let i=0;i<15;i++) step('early')
      d.stop()
      const cancelled=until('cancel','Manual')
      checks.cancelled=!cancelled.starts && dist(cancelled.eye,entry.eye)<1e-6 && dist(cancelled.at,entry.at)<1e-6
      d.preview('saved')
      until('preroll','Take')
      for (let i=0;i<540;i++) step('partial')
      const prior=trace.at(-1)
      d.stop()
      for (let i=0;i<24;i++) step('stop')
      checks.held=trace.slice(-24).every(r=>r.mode==='Held' && r.beat===prior.beat &&
        !dist(r.eye,prior.eye) && !dist(r.at,prior.at) && r.gait>prior.gait)
      d.revert()
      const reset=until('revert','Manual')
      checks.reverted=dist(reset.eye,entry.eye)<1e-6 && dist(reset.at,entry.at)<1e-6
      d.preview('saved',true)
      until('arm','Armed')
      d.playNow()
      const start=until('silent','Take')
      const pass=[]
      for(let i=0;i<=960;i++) {
        const r=i?step('silent'):start
        r.seconds=i/60
        if (i>=480 && i<=600) {
          r.lead=leadHead()
          r.runner=runnerHead()
          r.paws=Math.max(...floor.paws.map(p=>(1-p.clone().project(cam).y)/2))
          r.seam=0
          // Night Shift's diagonal seam. Projection checks viewport coverage, not occlusion.
          for (let z=-8;z<8;z+=.1) {
            const p=cam.position.clone().set(1.4-.7*z,0,z).project(cam)
            if (Math.abs(p.x)<1 && Math.abs(p.y)<1 && Math.abs(p.z)<1) r.seam++
          }
          pass.push(r)
        }
        if (i>=840) r.lead=leadHead()
        await window.recordFrame(i,stage.toDataURL('image/jpeg',.95))
      }
      const end=trace.at(-1)
      checks.clock=start.beat===0 && end.beat===32 && end.mode==='Held' && end.starts===2 &&
        Math.abs(end.clock-start.clock-16)<1e-5
      const push=trace.filter(r=>r.seconds>=12 && r.seconds<=14)
      const zoom=trace.filter(r=>r.seconds>=14)
      diagnostics.framing={pawLine:Math.max(...pass.map(r=>r.paws)),final:end.lead,
        passMargins:['lead','runner'].map(id=>Math.min(...pass.map(r=>r[id].margin))),
        minZoomMargin:Math.min(...zoom.map(r=>r.lead.margin))}
      checks.paws=diagnostics.framing.pawLine<=.8
      checks.bothHeads=pass.every(r=>r.lead.margin>=0 && r.runner.margin>=0)
      checks.seamProjection=pass.every(r=>r.seam>0)
      checks.push=push.every(r=>r.view.fov===48) && push[0].view.radius>push.at(-1).view.radius &&
        dist(push[0].eye,push.at(-1).eye)>.1
      checks.lens=zoom.every(r=>dist(r.eye,end.eye)<1e-6 && dist(r.view.target,end.view.target)<1e-6) &&
        Math.abs(end.view.fov-30)<1e-6
      checks.portrait=end.lead.width>=1/3 && end.lead.margin>=.05
      runtime.manual()
      const handoff=step('takeover')
      const done=until('travel','Manual')
      checks.takeover=handoff.mode==='Travel' && !dist(handoff.eye,end.eye) && !dist(handoff.at,end.at) &&
        done.starts===2 && dist(done.eye,end.eye)>.1
      const departure=trace.find(r=>r.seconds===12)
      diagnostics.departure={at12:departure.at,at14:push.at(-1).at}
      checks.departure=departure.at[0]<0 && push.at(-1).at[0]<departure.at[0]
      checks.exposure=trace.every(r=>r.exposure===entry.exposure)
      checks.motion=trace.every(r=>r.eye.every(Number.isFinite) && r.at.every(Number.isFinite))
      const maxDelta=get=>Math.max(...trace.slice(1).map((r,i)=>get(r,trace[i])))
      diagnostics.peak={eye:maxDelta((a,b)=>dist(a.eye,b.eye)),runner:maxDelta((a,b)=>dist(a.at,b.at)),
        facing:maxDelta((a,b)=>Math.abs(Math.atan2(Math.sin(a.facing-b.facing),Math.cos(a.facing-b.facing)))),
        gait:maxDelta((a,b)=>Math.abs(a.gait-b.gait)),fov:maxDelta((a,b)=>Math.abs(a.view.fov-b.view.fov))}
      diagnostics.review='Inspect seam, heads, runner departure and apparent brightness in silent.mp4. Clock injected at 60 Hz.'
      dispose()
    } else if (mode==='looks') {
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
    return {renderer,size:[stage.width,stage.height],before,checks,shots,mirrors,after,depths,diagnostics,frames,
      guards,guardCount:MODEL_SPIKE.diffs.length,maxUnit:Math.max(...units),glError:gl.getError()}
  },{mode,take})
  const {frames,...metrics} = data
  Object.assign(report,metrics)
  for (const [name,url] of Object.entries(frames)) writeFileSync(out+'/'+name+'.png', Buffer.from(url.split(',')[1],'base64'))
  if (mode==='replay') {
    const {trace,...rest}=report.diagnostics
    writeFileSync(out+'/replay-trace.json',JSON.stringify(trace))
    report.diagnostics=rest
    film()
  }
  console.log({checks:report.checks,diagnostics:report.diagnostics,after:report.after,glError:report.glError})
  for (const [name,value] of Object.entries(report.checks)) assert.equal(value,true,name)
  assert.deepEqual(errors,[])
  assert.deepEqual(report.guards,[])
  assert.ok(report.maxUnit < 16)
  assert.deepEqual(report.size,[1280,720])
  assert.equal(report.glError,0)
  assert.equal(report.after.geometries,0)
  assert.ok(report.after.textures <= report.before.textures+1) // shared DFG
}

async function direction(page) {
  const {click,field,state,snap,btn} = await open(page,base,out)
  await click('Night Shift')
  await page.waitForFunction(()=>window.ctrl()?.pending===false && window.ctrl().runtime?.clips('runner'))
  await field('Finish').selectOption('chrome')
  await field('Ground').selectOption('wet')
  const before = await state()
  report.size=await page.evaluate(()=>{
    const stage=document.getElementById('stage')
    return [stage.width,stage.height]
  })
  assert.deepEqual(report.size,[1280,720])
  report.fixture = 'Night Shift, chrome lead, Wet, G inspector'
  report.renderer = await page.evaluate(async()=>{
    const {edits}=await import('/src/undo.ts')
    const top=edits.top()
    window.unchanged=()=>top===edits.top()
    return (await import('/src/gl/caps.ts')).renderer
  })
  const requests = report.network = []
  const modules = report.backgroundModules = []
  const observe = req=>{
    const {origin,pathname,search}=new URL(req.url())
    const method=req.method(), type=req.resourceType()
    const module=/^\/src\/vs3\/kit\/(scenes|lib)\/[\w-]+\.js$/.test(pathname) ||
      /^\/node_modules\/\.vite\/deps\/three_examples_jsm_(postprocessing_Pass|libs_fflate__module)__js\.js$/.test(pathname)
    const preload=origin===base && method==='GET' && type==='script' && module &&
      (!search || /^\?(v=[a-f\d]{8}|t=\d{13})$/.test(search))
    const target=preload?modules:requests
    target.push({origin,pathname,search,method,type})
  }
  const ask = async()=>{
    await click('New request')
    const text = await field('Codex request').inputValue()
    const lines = text.split('\n')
    const q = JSON.parse(lines.pop())
    assert.match(q.ticket,/^[a-f0-9]{32}$/)
    assert.deepEqual(Object.keys(q).sort(),['anchors','aspect','cast','crossing','ticket','v'])
    assert(!/\.glb|https?:|[a-f0-9]{64}/i.test(text))
    return {q,lines,text}
  }
  const refused = report.refused = []
  async function validate(text,expected) {
    await field('Codex reply').fill(text)
    await click('Validate reply')
    const error = page.locator('.world-direction [role=alert]')
    await error.or(btn('Preview now')).waitFor()
    const reason = await error.count() ? await error.innerText() : ''
    if (expected) assert.match(reason,expected)
    if (reason) refused.push(reason)
    assert.deepEqual(await state(),before)
    assert(await page.evaluate(()=>window.unchanged()))
    return reason
  }
  const old = await ask()
  await field('Finish').selectOption('copper')
  await click('Undo')
  await field('Codex request').waitFor({state:'hidden'})
  const resized = await ask()
  await page.setViewportSize({width:1200,height:720})
  await field('Codex request').waitFor({state:'hidden'})
  await page.setViewportSize(viewport)
  await page.waitForFunction(()=>document.querySelector('#stage').width===1280)
  await page.evaluate(()=>{
    window.assetReads=[]
    const proto=IDBObjectStore.prototype
    for (const name of ['get','getAll','openCursor']) {
      const original=proto[name]
      proto[name]=function(...args){
        if (this.name==='assets') window.assetReads.push(name)
        return original.apply(this,args)
      }
    }
  })
  page.on('request',observe)
  const stale = await ask()
  const {q,lines,text} = await ask()
  for (const ticket of [old.q.ticket,resized.q.ticket,stale.q.ticket,'0'.repeat(32)])
    await validate(JSON.stringify({v:1,ticket,cue:'phrase8',keys:[]}),/expired/)
  await validate('{',/plain JSON/)
  await validate(JSON.stringify({v:1,ticket:q.ticket,cast:[]}),/cast|unknown|unexpected/i)
  const collision = [0,8,16,32].map(beat=>({beat,anchor:'runner',yaw:0,lift:-.5,distance:1,fov:48}))
  await validate(JSON.stringify({v:1,ticket:q.ticket,cue:'phrase8',keys:collision}),/intersects/)
  assert(!existsSync(out+'/reply.json'),'Use a fresh WORLD_OUT')
  writeFileSync(out+'/schema.txt',lines.slice(2).join('\n'))
  writeFileSync(out+'/prompt.txt',lines.slice(0,2).join('\n')+'\n'+
    readFileSync('../agents/creative-director/creative_world_direction.md','utf8').split('## §4 ')[1].split('## §5')[0])
  writeFileSync(out+'/request.txt',text)
  writeFileSync(out+'/request.json',JSON.stringify(q,null,2))
  console.log('Waiting for reply.json in',out)
  const deadline = Date.now()+20*60*1000
  let previous, accepted
  while (Date.now()<deadline) {
    await delay(750)
    if (!existsSync(out+'/reply.json')) continue
    const raw = readFileSync(out+'/reply.json','utf8')
    if (raw===previous) continue
    await delay(750)
    if (!existsSync(out+'/reply.json') || readFileSync(out+'/reply.json','utf8')!==raw) continue
    previous = raw
    const reason = await validate(raw)
    if (!reason) {
      accepted = raw
      break
    }
    writeFileSync(out+'/reply-error.txt',reason)
    console.error('Rejected, still waiting',reason)
  }
  assert(accepted,'Timed out waiting for valid reply')
  const {keys,cue} = JSON.parse(accepted)
  assert.equal(cue,'phrase8')
  page.off('request',observe)
  report.assetReads=await page.evaluate(()=>window.assetReads)
  await click('Preview now')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Take')
  await snap('preview')
  await click('Stop')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Held')
  await click('Revert')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Manual')
  await click('Apply take')
  const saved = await state()
  assert.deepEqual(saved,{...before,direction:{keys,cue}})
  writeFileSync(out+'/take.json',JSON.stringify(saved.direction,null,2))
  await ask()
  await field('Codex reply').fill(accepted)
  await click('Validate reply')
  report.replay = await page.locator('.world-direction [role=alert]').innerText()
  assert.match(report.replay,/expired/)
  assert.deepEqual(await state(),saved)
  assert.deepEqual(report.assetReads,[])
  assert.deepEqual(requests,[])
  console.log('Saved direction in',out+'/take.json')
}

function film() {
  const encode=(...args)=>execFileSync('ffmpeg',['-y','-loglevel','error',...args])
  encode('-framerate','60','-i',out+'/frames/%d.jpg','-frames:v','960','-an','-c:v','libx264',
    '-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',out+'/silent.mp4')
  const times=[2,7,9,12,14,16]
  const filters=times.map((t,i)=>'['+i+':v]scale=600:338,drawtext=fontfile=/System/Library/Fonts/Supplemental/Arial Bold.ttf:text='+
    t+' s   /   beat '+t*2+':fontsize=17:x=18:y=14:fontcolor=white:shadowcolor=black:shadowx=1:shadowy=1[f'+i+']')
  filters.push('[f0][f1]hstack[a]','[f2][f3]hstack[b]','[f4][f5]hstack[c]','[a][b][c]vstack=inputs=3')
  encode(...times.flatMap(t=>['-i',out+'/frames/'+t*60+'.jpg']),'-filter_complex',filters.join(';'),
    '-frames:v','1','-q:v','2',out+'/sheet.jpg')
}

async function playbackLoss(page) {
  const {click,field,state,setup,btn,snap}=await open(page,base,out)
  await click('Night Shift')
  const ready=()=>page.waitForFunction(()=>window.ctrl()?.runtime?.clips('runner') && !window.ctrl().pending)
  await ready()
  // Persist the bundled asset first. Leave the direction and finish as unsaved edits.
  await page.evaluate(async()=>{
    const error=await window.panel.save()
    if (error) throw Error(error)
  })
  await field('Finish').selectOption('chrome')
  await field('Ground').selectOption('wet')
  await page.evaluate(direction=>window.panel.setWorld(1,{...window.world(),direction}),take)
  const expected=report.draft=await state()
  report.loss=[]
  for (let cycle=0;cycle<2;cycle++) {
    await click('Replay')
    await page.waitForFunction(()=>window.ctrl().runtime.direction.beat>1)
    await snap('playing-'+cycle)
    const from=await page.evaluate(()=>{
      const {mode,beat,starts}=window.ctrl().runtime.direction
      return {id:window.edited(),mode,beat,starts}
    })
    assert(from.mode==='Take' && from.starts===1)
    const reload=page.waitForEvent('framenavigated',frame=>frame===page.mainFrame())
    await page.evaluate(async()=>{
      const {gl}=await import('/src/gl/engine.ts')
      const {gpu}=await import('/src/gl/live.ts')
      const ext=gl.getExtension('WEBGL_lose_context')
      if (!ext) throw Error('Missing WEBGL_lose_context')
      delete sessionStorage.firstLostCall
      delete sessionStorage.aborted
      gpu.signal.addEventListener('abort',()=>{sessionStorage.aborted='true'})
      ext.loseContext()
      for (const [key,{value:method}] of Object.entries(Object.getOwnPropertyDescriptors(WebGL2RenderingContext.prototype))) {
        if (key==='constructor' || key==='isContextLost' || typeof method!=='function') continue
        gl[key]=function(...args){
          sessionStorage.firstLostCall??=key
          return method.apply(this,args)
        }
      }
    })
    await reload
    await btn('Recover World draft').waitFor()
    await setup()
    const parked=await page.evaluate(()=>({
      id:window.edited(),paused:window.paused(),aborted:sessionStorage.aborted,gl:sessionStorage.firstLostCall,
    }))
    const row={from,parked}
    report.loss.push(row)
    assert(parked.id!==from.id && parked.paused && parked.aborted==='true' && !parked.gl)
    await click('Recover World draft')
    await btn('Replay').waitFor()
    await ready()
    row.restored=await page.evaluate(()=>{
      const {runtime,issues}=window.ctrl()
      const {mode,starts,beat,error,pending,ticket}=runtime.direction
      return {id:window.edited(),spec:runtime.spec,status:runtime.status,issues:[...issues],mode,starts,beat,error,pending,ticket}
    })
    const d=row.restored
    assert(d.id!==from.id && !d.issues.length && !d.status && !d.error && !d.pending && !d.ticket)
    assert(d.mode==='Manual' && !d.starts && !d.beat)
    assert.deepEqual(d.spec,expected)
    assert.deepEqual(await state(),expected)
    await snap('restored-'+cycle)
  }
}
