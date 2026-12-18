// From web/ at the served SHA. Compare WORLD_BASELINE (27ca2de bill-stock.json) and WORLD_CP1
// (232492c bill-wet.json). WORLD_TAKE=.../take.json adds the saved direction to the Wet path.
// Exit status covers capture integrity. Inspect late, fps and billedWithin5ms for the T6 gate.
// places runs stock, then the G/L travel fixture with Reduced and Wet. Repeat e.g. places-mountain-wet.
// WORLD_PREPLACES points at the b726a9c bill-wet.json (historical context, different cast/material).
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
const { WORLD_URL, WORLD_OUT, WORLD_BASELINE, WORLD_TAKE, WORLD_CP1, FRAMES = '3600' } = process.env
const mode = process.argv[2] ?? 'compare'
const travelLooks = ['reduced','wet'].flatMap(ground=>
  ['off','city','mountain','planet'].map(kind=>'places-'+kind+'-'+ground))
const placesMode = mode==='places' || travelLooks.includes(mode)
const count = Number(FRAMES)
const looks = ['stock','reduced','wet']
const take = WORLD_TAKE && JSON.parse(readFileSync(WORLD_TAKE,'utf8'))
if (take) looks.push('directed')
assert(WORLD_OUT && WORLD_URL && Number.isInteger(count) && count > 0)
assert(mode==='compare' || looks.includes(mode) || placesMode)
const url = new URL(WORLD_URL)
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname) && url.protocol === 'http:')
const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
mkdirSync(WORLD_OUT,{recursive:true})
const summary = {}
if (placesMode) {
  const source=process.env.WORLD_PREPLACES
  if (!source) summary.preIntegration='UNKNOWN (missing archive)'
  else {
    const b=JSON.parse(readFileSync(source,'utf8'))
    assert(b.sha.startsWith('b726a9c') && b.look==='wet' && b.count===3600 && b.warm===90 && b.scale===1)
    assert.deepEqual(b.canvas,[1280,720])
    const {sha,renderer,chrome,cpu,timing,count,billed,gpu,intervals,cpuMs,late,droppedEstimate,fps,flashes}=b
    summary.preIntegration={sha,renderer,chrome,cpu,timing,count,billed,gpu,intervals,cpuMs,late,droppedEstimate,fps,flashes,source}
  }
}
if (mode==='compare') {
  for (const [name,source,commit,look] of [['baseline',WORLD_BASELINE,'27ca2de','stock'],['cp1',WORLD_CP1,'232492c','wet']]) {
    if (!source) {
      summary[name]='UNKNOWN (missing archive)'
      continue
    }
    const b = JSON.parse(readFileSync(source,'utf8'))
    assert(b.sha.startsWith(commit) && b.look===look && b.timing==='valid' && b.count===count && b.warm===90)
    assert.deepEqual(b.canvas,[1280,720])
    const {sha,renderer,chrome,cpu,billed,gpu,intervals,cpuMs,late,droppedEstimate,fps,flashes} = b
    summary[name]={sha,renderer,chrome,cpu,billed,gpu,intervals,cpuMs,late,droppedEstimate,fps,flashes,source}
  }
}
const browser = await chromium.launch({channel:'chrome',headless:true})
try {
  const cases=mode==='places' ? ['stock',...travelLooks] : mode==='compare' ? looks : [mode]
  let reference
  for (const look of cases) {
    const errors = []
    const page = await browser.newPage({viewport:{width:1280,height:720}})
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
    await page.route(/^https?:/, async route=>{
      const req = route.request(), u = new URL(req.url())
      if (u.origin !== url.origin || req.method() !== 'GET') return route.abort()
      if (u.pathname === '/wd-cost') return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="stage"></canvas>'})
      if (u.pathname === '/__marks') return route.fulfill({contentType:'application/json',body:'null'})
      if (u.pathname === '/favicon.ico') return route.fulfill({status:204})
      if (travelLooks.includes(look) && u.pathname==='/src/world/places.ts') {
        const response=await route.fetch(), code=await response.text()
        const end=/return\s*\{\s*group,\s*bounds,\s*dispose\s*\}/
        assert(end.test(code),'Place observer missing')
        return route.fulfill({response,body:code
          .replace(/const group = [^;\n]*?new T\.Group\(\)/,'const started = performance.now(); $&')
          .replace(end,'window.observePlace(group,performance.now()-started); $&')})
      }
      return route.continue()
    })
    await page.goto(url.origin + '/wd-cost')
    const data = await page.evaluate(measure,{count,look,take:look==='directed'?take:null,placesMode})
    summary[look] = report(data,look,errors)
    if (travelLooks.includes(look)) {
      const poses=data.rows.map(({step,pose,gait,x,z,exposure})=>[step,pose,gait,x,z,exposure])
      reference ??= poses
      assert.deepEqual(poses,reference,'Travel mismatch '+look)
    }
    await page.close()
  }
  if (placesMode) {
    const archive=summary.preIntegration
    if (archive.renderer) archive.sameRenderer=cases.every(k=>summary[k].renderer===archive.renderer)
    writeFileSync(WORLD_OUT+'/'+mode+'.json',JSON.stringify(summary,null,2))
    assert(cases.every(k=>summary[k].timing==='valid'),'Incomplete GPU timing. Inspect UNKNOWN cases.')
  }
  if (mode==='compare') {
    for (const key of ['baseline','cp1']) {
      const archive=summary[key]
      if (archive.renderer) archive.sameRenderer=looks.every(k=>summary[k].renderer===archive.renderer)
    }
    if (take) summary.take=WORLD_TAKE
    writeFileSync(WORLD_OUT+'/compare.json',JSON.stringify(summary,null,2))
  }
} finally { await browser.close() }

async function measure({count,look,take,placesMode}) {
  localStorage.setItem('vjw.quality','60-full')
  localStorage.setItem('vjw.profile','full')
  performance.setResourceTimingBufferSize(5000)
  const extension = 'EXT_disjoint_timer_query_webgl2'
  const {worldStage,createWorld,nightShift,gl,stage,render,setOutput,catalog,docs,prepare,
    ZERO_SYNC,MODEL_SPIKE,three,scenes,live,flashOnsets} = await import('/scripts/world-fixture.js')
  const loaded = path=>performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname===path)?.name ?? path
  const {gpuMs,shotSize} = await import(loaded('/src/gl/engine.ts'))
  const timer = gl.getExtension(extension)
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  const bits = timer && gl.getQuery(timer.TIME_ELAPSED_EXT,timer.QUERY_COUNTER_BITS_EXT)
  const {spec,bytes} = await nightShift()
  const travel = look.startsWith('places-')
  let path, shot
  const place = {created:0,released:0,duplicate:0,builds:0,batches:0,triangles:0}
  if (travel) {
    const [,kind,mode]=look.split('-')
    spec.instances[0].visible=false
    Object.assign(spec.instances[1],{translation:[0,0,1.55],scale:1})
    spec.lights.key.direction=[4,3,-2.8]
    spec.ground={mode,roughness:.23,strength:.87}
    if (kind!=='off') spec.place={kind,seed:0}
    // Same 150 views as world-places.mjs capture(). The reverse leg retraces them.
    const {interpolateShot}=await import(loaded('/src/world/travel.ts'))
    const wide={target:[-.65,2.68,0],yaw:0,pitch:-3,radius:12.5,fov:40}
    const crossing={...wide,target:[1.25,2.68,0]}
    const close={target:[.63,1.45,0],yaw:10,pitch:2,radius:7.6,fov:37}
    path=Array.from({length:150},(_,j)=>j<=88?interpolateShot(wide,crossing,j/88):interpolateShot(crossing,close,(j-88)/61))
    shot=wide
    window.observePlace=(group,buildMs)=>{
      place.builds++
      place.buildMs=buildMs
      place.batches=group.children.length
      for (const mesh of group.children) {
        const triangles=mesh.geometry.index.count/3*(mesh.isInstancedMesh?mesh.count:1)
        place.triangles+=triangles
        // Count actual submissions. The oblique eye can cull a planet independently.
        mesh.onAfterRender=(_renderer,_scene,camera)=>{
          if (i<0) return
          const eye=camera===layer.camera?'beauty':'mirror'
          rows[i][eye+'PlaceCalls']++
          rows[i][eye+'PlaceTriangles']+=triangles
        }
        for (const item of [mesh.geometry,mesh.material,...(mesh.isInstancedMesh?[mesh]:[])]) {
          place.created++
          let disposed=false
          item.addEventListener('dispose',()=>{
            if (disposed) place.duplicate++
            disposed=true
            place.released++
          })
        }
      }
    }
  } else if (look !== 'stock') {
    spec.instances[0].finish = {kind:'chrome',roughness:.12,strength:.62}
    if (take) spec.direction=take
    spec.ground = {mode:take?'wet':look,roughness:.23,strength:.87}
  }
  Object.assign(scenes,{catalog,live})
  setOutput(1280,720,1)
  const {R} = three(gl,MODEL_SPIKE)
  const wait = ()=>new Promise(requestAnimationFrame)
  const memory = ()=>({...R.info.memory, programs:R.info.programs.length})
  const initial=memory()
  let i = -1, disjoint = 0, invalidated = 0, fresh = 0
  const pending = new Map()
  const rows = Array.from({length:count},()=>({gpu:{},beauty:0,mirror:0,beautyCalls:0,mirrorCalls:0}))
  if (placesMode) for (const row of rows) Object.assign(row,{beautyTriangles:0,mirrorTriangles:0,
    beautyPlaceCalls:0,mirrorPlaceCalls:0,beautyPlaceTriangles:0,mirrorPlaceTriangles:0,queries:0,reads:0})
  const getParameter = gl.getParameter.bind(gl)
  const result = gl.getQueryParameter.bind(gl)
  function complete(q,ns) {
    const origin = pending.get(q)
    if (!origin) return
    pending.delete(q)
    const gpu = rows[origin.frame].gpu
    gpu[origin.part] = (gpu[origin.part] ?? 0) + ns/1e6
    fresh++
  }
  function discard() {
    disjoint++
    invalidated += pending.size
    pending.clear()
  }
  function poll() {
    if (!timer) return
    if (getParameter(timer.GPU_DISJOINT_EXT)) return discard()
    for (const q of pending.keys()) {
      if (!result(q,gl.QUERY_RESULT_AVAILABLE)) break
      complete(q,result(q,gl.QUERY_RESULT))
    }
  }
  if (timer) {
    const begin = gl.beginQuery.bind(gl)
    gl.beginQuery = (type,q)=>{
      if (i>=0 && type===timer.TIME_ELAPSED_EXT) {
        pending.set(q,{frame:i,part:'night'})
        if (placesMode) rows[i].queries++
      }
      begin(type,q)
    }
    gl.getQueryParameter = (q,p)=>{
      const value = result(q,p)
      if (p===gl.QUERY_RESULT) {
        if (placesMode && i>=0) rows[i].reads++ // includes any remaining warm-up results
        complete(q,value)
      }
      return value
    }
    gl.getParameter = p=>{
      const value = getParameter(p)
      if (i>=0 && p===timer.GPU_DISJOINT_EXT && value) discard()
      return value
    }
  }
  let runtime,layer,time = 0,pose = 0,delta = 0
  const ref = 'native/night'
  catalog.set(ref,{
    id:ref,kind:'generator',name:'Night Shift',credit:'Wolf · Quaternius CC0',inputs:[],
    alpha:'straight', // Include the native/world layer composite on both sides of the comparison.
    create(){
      layer = worldStage(gl,MODEL_SPIKE,spec.stage)
      if (travel) {
        const paint=layer.draw
        layer.draw=(w,h,_,bounds,lights,input)=>{
          if (i>=0) {
            const runner=input.actors.get('runner')
            const {x,z}=runner.model.position
            Object.assign(rows[i],{pose,gait:runner.mixer.time,x,z,exposure:R.toneMappingExposure})
          }
          return paint(w,h,shot,bounds,lights,input)
        }
      }
      runtime = createWorld(layer,spec,undefined,take?()=>pose:undefined)
      return {...runtime,draw(f,...rest){ runtime.draw({...f,time:pose,dt:delta},...rest) }}
    }
  })
  const fx = [{ref:'own/flash',bind:{flash:{source:'kick',amount:1,attack:0,release:0,min:0,max:.9}}}]
  const post = {ref:'native/finish',values:{bloom:.18,vignette:.43,saturation:1.08,contrast:1.07}}
  docs.set('night',{id:'night',v:1,name:'Night Shift',star:false,
    layers:[{gen:{ref},fx,blend:'normal',opacity:1,speed:1,res:1}],post})

  // Synchronous JS submission only. First-frame readback includes GPU completion.
  const firstUse = {}, original = {}
  for (const method of ['compileShader','linkProgram','bufferData','texImage2D','texSubImage2D']) {
    original[method] = gl[method]
    const stat = firstUse[method] = {calls:0,ms:0}
    gl[method] = function(...args) {
      const t = performance.now()
      const value = original[method].apply(gl,args)
      stat.ms += performance.now()-t
      stat.calls++
      return value
    }
  }
  const prepareAt = performance.now()
  prepare(['night'])
  const prepMs = performance.now()-prepareAt
  const scene = live('night')
  if (!runtime || scene.errors.length) throw Error('Night Shift setup failed '+scene.errors.join(' '))
  const level = {bass:0,mid:0,treb:0}
  const energy = {bands:new Float32Array(32),level,att:level}
  function draw(dt,src={}) {
    pose += dt
    delta = dt
    time += 1/60
    render({from:'night',to:null,mix:0},
      {time,audioNow:time,dt:1/60,width:stage.width,height:stage.height,sync:ZERO_SYNC,energy,onsets:[],lastOnset:null},
      src,null,{gain:1,flash:0})
  }
  const loads = []
  async function load(item) {
    const start = performance.now()
    let done = false
    const result = runtime.load(item,bytes).finally(()=>{ done = true })
    for (let f=0;!done && f<180;f++) { await wait(); draw(0) }
    if (!done || !await result) throw Error('Cast stalled')
    return performance.now()-start
  }
  for (const item of spec.instances) loads.push(await load(item))
  const start = performance.now()
  if (travel) runtime.manual()
  draw(travel?0:1/60)
  const submit = performance.now()-start
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  const sync = performance.now()-start
  Object.assign(gl,original)

  const render3 = R.render
  const targets={}
  R.render = function(scene,camera) {
    if (i<0) return render3.call(this,scene,camera)
    const pass = camera===layer.camera ? 'beauty' : 'mirror'
    if (placesMode) {
      const target=this.getRenderTarget()
      targets[pass]??=[target.width,target.height]
      if (scene!==layer.scene || target.width!==targets[pass][0] || target.height!==targets[pass][1])
        rows[i].unexpectedPass=true
    }
    render3.call(this,scene,camera)
    rows[i][pass]++
    rows[i][pass+'Calls'] += this.info.render.calls
    if (placesMode) rows[i][pass+'Triangles']+=this.info.render.triangles
  }
  for (let f=0;f<90;f++) { await wait(); draw(travel?1.74-pose:1/60) }
  const owner=runtime.direction
  if (take) owner.bind(()=>({scene:'night',layer:0,owner:0,generation:0}))
  let last = await wait()
  const before = memory(), rises = [], riseFrames = []
  for (i=0;i<count;i++) {
    const row = rows[i]
    if (!placesMode) {
      const now=await wait()
      row.interval=now-last
      last=now
    }
    if (!travel && !take && i%450===0) runtime.manual()
    const t = performance.now()
    // Explicit replays keep the directed path moving for a full minute. Include validation in submit.
    if (take && (!i || owner.mode==='Held')) owner.preview('saved')
    fresh = 0
    let dt=1/60
    if (travel) {
      row.step=Math.min(i%300,299-i%300)
      shot=path[row.step]
      dt=1.74+(row.step+1)*.92/149-pose
    }
    draw(dt,{kick:Number(i%6===0)})
    row.cpu = performance.now()-t
    if (take) Object.assign(row,{mode:owner.mode,beat:owner.beat,starts:owner.starts,error:owner.error,view:runtime.view})
    row.bill = gpuMs.get('night')
    row.fresh = fresh
    if (placesMode) row.billSource=!Number.isFinite(row.bill)?'missing':
      !row.reads?'reused':row.reads===fresh?'timed':fresh?'mixed':'warm'
    if (flashOnsets.length && flashOnsets.at(-1)!==rises.at(-1)) {
      rises.push(flashOnsets.at(-1))
      riseFrames.push(i)
    }
    if (placesMode) {
      const next=await wait()
      row.interval=next-last
      last=next
    }
  }
  i = -1
  const after = memory()
  // Drain without extra draws or touching the engine's median. Exclude all warm-up query origins.
  for (let n=0;pending.size && n<120;n++) { await wait(); poll() }
  const size = shotSize()
  const replacement=spec.instances[travel?1:0]
  const replacementMs = await load(replacement)
  const replaced=memory()
  // The first replacement loses its Night Shift role and draws a new contact plane.
  // Check steady-state retention against another replacement with the same role.
  const repeatedMs=placesMode?await load(replacement):undefined
  const repeated=memory()
  const status = runtime.status
  prepare([])
  return {riseFrames,firstUse,replacementMs,status,
    ...(placesMode?{initial,replaced,repeatedMs,repeated,place,targets,path}:{}),
    size,canvas:[stage.width,stage.height],renderer,bits,disjoint,invalidated,pending:pending.size,
    prepMs,loads,firstCastFrame:{submit,sync},before,after,disposed:memory(),glError:gl.getError(),
    contextLost:gl.isContextLost(),spec,post,fx,rises,rows}
}

function stats(values) {
  const a = values.filter(Number.isFinite).sort((a,b)=>a-b)
  const p = q => a[Math.floor(q*a.length)] ?? null
  return {n:a.length,p50:p(.5),p95:p(.95),p99:p(.99),max:a.at(-1) ?? null,zeros:a.filter(x=>x===0).length}
}

function report({rows,...meta},look,errors) {
  const info = {sha,mode,look,WORLD_TAKE:look==='directed'?WORLD_TAKE:undefined,count,warm:90,url:url.origin,cpu:cpus()[0].model,chrome:browser.version(),errors,...meta,
    command:'node scripts/world-direction-perf.mjs '+mode,scale:1}
  const path = WORLD_OUT+'/bill-'+look
  writeFileSync(path+'-raw.json',JSON.stringify({...info,rows}))
  const gpu = {night:stats(rows.map(r=>r.gpu.night))}
  const billed = stats(rows.map(r=>r.bill))
  const complete = gpu.night.n===count && billed.n===count && (!placesMode || rows.every(r=>r.queries===1))
  const unresolved = Object.keys(gpu).filter(p=>gpu[p].p50===0 || gpu[p].p50===null)
  const timing = complete && meta.bits>0 && !meta.disjoint && !meta.pending && !unresolved.length &&
    !errors.length && !meta.glError && !meta.contextLost ? 'valid' : 'UNKNOWN'
  const late = rows.filter(r=>r.interval>25).length
  const draws = Object.fromEntries(['beauty','mirror','beautyCalls','mirrorCalls'].map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]))
  const summary = {timing,unresolved,draws,gpu,billed,
    noNewResult:rows.filter(r=>r.fresh===0).length,
    cpuMs:stats(rows.map(r=>r.cpu)),intervals:stats(rows.map(r=>r.interval)),late,
    droppedEstimate:rows.reduce((s,r)=>s+Math.max(0,Math.round(r.interval*60/1000)-1),0),
    flashes:meta.rises.length}
  summary.fps = 1000*count/rows.reduce((s,r)=>s+r.interval,0)
  summary.billedWithin5ms = timing==='valid' ? billed.p95<=5 : 'UNKNOWN'
  if (placesMode) {
    for (const eye of ['beauty','mirror']) {
      for (const tag of ['Triangles','PlaceCalls','PlaceTriangles']) {
        const key=eye+tag
        draws[key]=rows.reduce((s,r)=>s+r[key],0)
        draws[key+'Max']=Math.max(...rows.map(r=>r[key]))
      }
    }
    const sources=Object.fromEntries(['warm','mixed','timed','reused','missing'].map(s=>[s,rows.filter(r=>r.billSource===s).length]))
    summary.timers={bits:meta.bits,queries:rows.reduce((s,r)=>s+r.queries,0),resolved:gpu.night.n,
      coverage:gpu.night.n/count,disjoint:meta.disjoint,invalidated:meta.invalidated,pending:meta.pending,sources}
    summary.lateFrames=rows.flatMap((r,i)=>r.interval>25?[i]:[])
    summary.resources={initial:meta.initial,before:meta.before,after:meta.after,replaced:meta.replaced,
      repeated:meta.repeated,disposed:meta.disposed,place:meta.place}
    summary.budget={fpsTarget:60,fpsDelta:summary.fps-60,zeroLate:!late,
      billedOver5ms:timing==='valid'?Math.max(0,billed.p95-5):'UNKNOWN'}
  }
  if (look==='directed') {
    summary.starts=rows.at(-1).starts
    summary.movingFrames=rows.filter(r=>r.mode==='Take').length
  }
  summary.fullSample = count===3600
  writeFileSync(path+'.json',JSON.stringify({...info,...summary},null,2))
  console.log({sha,mode,look,renderer:meta.renderer,bits:meta.bits,disjoint:meta.disjoint,
    invalidated:meta.invalidated,pending:meta.pending,glError:meta.glError,errors,...summary})
  assert.deepEqual(errors,[])
  assert.deepEqual(meta.canvas,[1280,720])
  assert.deepEqual(meta.size,[1280,720])
  assert(!meta.contextLost && meta.glError===0)
  assert(rows.every(r=>r.beauty===1 && r.beautyCalls>0),'Beauty draw mismatch')
  const wet=meta.spec.ground?.mode==='wet'
  assert(rows.every(r=>wet ? r.mirror===1 && r.mirrorCalls>0 : r.mirror===0),'Mirror draw mismatch')
  if (placesMode) checkTravel(rows,meta,look,wet)
  assert(meta.rises.length && meta.rises.every((t,i)=>i<3 || t-meta.rises[i-3]>1),'Flash pattern')
  if (!placesMode) assert.equal(timing,'valid','Incomplete or unresolved GPU timing. See raw evidence.')
  if (look==='directed') {
    assert(rows.every(r=>!r.error))
    if (count===3600) assert(summary.starts>=3 && summary.movingFrames>2400)
  }
  assert(!meta.status,meta.status)
  return {sha,renderer:meta.renderer,canvas:meta.canvas,chrome:info.chrome,cpu:info.cpu,...summary}
}

function checkTravel(rows,meta,look,wet) {
  const {place,targets,spec,initial,before,after,replaced,disposed}=meta
  assert.deepEqual(targets.beauty,[1280,720])
  assert.deepEqual(targets.mirror,wet?[640,360]:undefined)
  assert(rows.every(r=>!r.unexpectedPass && r.beautyTriangles>0 && (!wet || r.mirrorTriangles>0)))
  assert.deepEqual(after,before,'Timed resource change')
  assert.equal(replaced.geometries,after.geometries+1,'Replacement contact plane')
  assert(replaced.programs<=after.programs+1 && replaced.textures<=after.textures,'Replacement contact shader')
  assert.deepEqual(meta.repeated,replaced,'Growth on matched replacement')
  assert.equal(disposed.geometries,initial.geometries)
  assert.equal(disposed.programs,initial.programs)
  assert(disposed.textures<=Math.max(1,initial.textures),'More retained textures than stock')
  assert.equal(place.created,place.released)
  assert.equal(place.duplicate,0)
  assert.equal(place.builds,spec.place?1:0)
  assert(place.batches<=8 && place.triangles<=16000)
  if (spec.place) assert(place.created>0 && Number.isFinite(place.buildMs))
  for (const eye of ['beauty','mirror']) {
    const visible=spec.place && (eye==='beauty' || wet)
    assert(rows.every(r=>{
      const calls=r[eye+'PlaceCalls'],triangles=r[eye+'PlaceTriangles']
      return visible ? calls>0 && calls<=Math.min(place.batches,r[eye+'Calls']) &&
        triangles>0 && triangles<=Math.min(place.triangles,r[eye+'Triangles']) : !calls && !triangles
    }),eye+' place counts')
  }
  if (look==='stock') return
  assert.equal(spec.place?.kind??'off',look.split('-')[1])
  assert.equal(spec.ground.mode,look.split('-')[2])
  // First moving frame at 8cb3127, travel/{G,L}/off.json. On the return the mixer keeps advancing by distance.
  assert(Math.abs(rows[0].gait-2.120950130917627)<1e-8 && Math.abs(rows[0].x+3.712441705322414)<1e-8)
  assert(rows.every((r,i)=>r.step===Math.min(i%300,299-i%300) && r.exposure===1 &&
    [r.pose,r.gait,r.x,r.z].every(Number.isFinite)),'Invalid travel')
}
