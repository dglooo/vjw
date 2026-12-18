// From web/ at the served SHA. Compare WORLD_BASELINE (27ca2de bill-stock.json) and WORLD_CP1
// (232492c bill-wet.json). WORLD_TAKE=.../take.json adds the saved direction to the Wet path.
// Exit status covers capture integrity. Inspect late, fps and billedWithin5ms for the T6 gate.
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
const { WORLD_URL, WORLD_OUT, WORLD_BASELINE, WORLD_TAKE, WORLD_CP1, FRAMES = '3600' } = process.env
const mode = process.argv[2] ?? 'compare'
const count = Number(FRAMES)
const looks = ['stock','reduced','wet']
const take = WORLD_TAKE && JSON.parse(readFileSync(WORLD_TAKE,'utf8'))
if (take) looks.push('directed')
assert(WORLD_OUT && WORLD_URL && Number.isInteger(count) && count > 0)
assert(mode==='compare' || looks.includes(mode))
const url = new URL(WORLD_URL)
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname) && url.protocol === 'http:')
const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
mkdirSync(WORLD_OUT,{recursive:true})
const summary = {}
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
  for (const look of mode==='compare' ? looks : [mode]) {
    const errors = []
    const page = await browser.newPage({viewport:{width:1280,height:720}})
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) })
    await page.route(/^https?:/, route=>{
      const req = route.request(), u = new URL(req.url())
      if (u.origin !== url.origin || req.method() !== 'GET') return route.abort()
      if (u.pathname === '/wd-cost') return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="stage"></canvas>'})
      if (u.pathname === '/__marks') return route.fulfill({contentType:'application/json',body:'null'})
      if (u.pathname === '/favicon.ico') return route.fulfill({status:204})
      return route.continue()
    })
    await page.goto(url.origin + '/wd-cost')
    const data = await page.evaluate(measure,{count,look,take:look==='directed'?take:null})
    summary[look] = report(data,look,errors)
    await page.close()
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

async function measure({count,look,take}) {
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
  if (look !== 'stock') {
    spec.instances[0].finish = {kind:'chrome',roughness:.12,strength:.62}
    if (take) spec.direction=take
    spec.ground = {mode:take?'wet':look,roughness:.23,strength:.87}
  }
  Object.assign(scenes,{catalog,live})
  setOutput(1280,720,1)
  const {R} = three(gl,MODEL_SPIKE)
  const wait = ()=>new Promise(requestAnimationFrame)
  const memory = ()=>({...R.info.memory, programs:R.info.programs.length})
  let i = -1, disjoint = 0, invalidated = 0, fresh = 0
  const pending = new Map()
  const rows = Array.from({length:count},()=>({gpu:{},beauty:0,mirror:0,beautyCalls:0,mirrorCalls:0}))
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
      if (i>=0 && type===timer.TIME_ELAPSED_EXT) pending.set(q,{frame:i,part:'night'})
      begin(type,q)
    }
    gl.getQueryParameter = (q,p)=>{
      const value = result(q,p)
      if (p===gl.QUERY_RESULT) complete(q,value)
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
  draw(1/60)
  const submit = performance.now()-start
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  const sync = performance.now()-start
  Object.assign(gl,original)

  const render3 = R.render
  R.render = function(scene,camera) {
    if (i<0) return render3.call(this,scene,camera)
    const pass = camera===layer.camera ? 'beauty' : 'mirror'
    render3.call(this,scene,camera)
    rows[i][pass]++
    rows[i][pass+'Calls'] += this.info.render.calls
  }
  for (let f=0;f<90;f++) { await wait(); draw(1/60) }
  const owner=runtime.direction
  if (take) owner.bind(()=>({scene:'night',layer:0,owner:0,generation:0}))
  let last = await wait()
  const before = memory(), rises = [], riseFrames = []
  for (i=0;i<count;i++) {
    const now = await wait(), row = rows[i]
    row.interval = now-last
    last = now
    if (!take && i%450===0) runtime.manual()
    const t = performance.now()
    // Explicit replays keep the directed path moving for a full minute. Include validation in submit.
    if (take && (!i || owner.mode==='Held')) owner.preview('saved')
    fresh = 0
    draw(1/60,{kick:Number(i%6===0)})
    row.cpu = performance.now()-t
    if (take) Object.assign(row,{mode:owner.mode,beat:owner.beat,starts:owner.starts,error:owner.error,view:runtime.view})
    row.bill = gpuMs.get('night')
    row.fresh = fresh
    if (flashOnsets.length && flashOnsets.at(-1)!==rises.at(-1)) {
      rises.push(flashOnsets.at(-1))
      riseFrames.push(i)
    }
  }
  i = -1
  const after = memory()
  // Drain without extra draws or touching the engine's median. Exclude all warm-up query origins.
  for (let n=0;pending.size && n<120;n++) { await wait(); poll() }
  const size = shotSize()
  const replacementMs = await load(spec.instances[0])
  const status = runtime.status
  prepare([])
  return {riseFrames,firstUse,replacementMs,status,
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
  const complete = gpu.night.n===count && billed.n===count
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
  assert(rows.every(r=>['wet','directed'].includes(look) ? r.mirror===1 && r.mirrorCalls>0 : r.mirror===0),'Mirror draw mismatch')
  assert(meta.rises.length && meta.rises.every((t,i)=>i<3 || t-meta.rises[i-3]>1),'Flash pattern')
  assert.equal(timing,'valid','Incomplete or unresolved GPU timing. See raw evidence.')
  if (look==='directed') {
    assert(rows.every(r=>!r.error))
    if (count===3600) assert(summary.starts>=3 && summary.movingFrames>2400)
  }
  assert(!meta.status,meta.status)
  return {sha,renderer:meta.renderer,canvas:meta.canvas,chrome:info.chrome,cpu:info.cpu,...summary}
}
