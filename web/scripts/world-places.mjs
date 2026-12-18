// From web/. WORLD_URL, WORLD_OUT and WORLD_TAKE are required. Local Chrome only.
// Editor and travel are correctness captures. Neither measures frame throughput.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {open,mapped} from './world3d-editor.mjs'

const mode=process.argv[2]
assert(['editor','travel'].includes(mode))
const {WORLD_URL,WORLD_OUT:out,WORLD_TAKE}=process.env
const url=new URL(WORLD_URL)
assert(url.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(url.hostname))
const take=JSON.parse(readFileSync(WORLD_TAKE,'utf8'))
assert.equal(take.cue,'phrase8')
const max=0xffffffff
// V1 geometry from 49f7f04. Hash positions, indices, world and instance matrices in draw order.
const digest={city:[123843796,2956555676],mountain:[1241049850,2197690627],planet:[1839941694,174679763]}
const kinds=Object.keys(digest)
const viewport=mode==='editor'?{width:1440,height:900}:{width:1280,height:720}
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
const report={sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  chrome:browser.version(),mode,url:url.origin,WORLD_TAKE,viewport,scale:1,errors}
const save=(name,data)=>writeFileSync(out+'/'+name+'.json',JSON.stringify(data,null,2))

async function fresh() {
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.route(/^https?:/,async route=>{
    const req=route.request(), u=new URL(req.url())
    if(u.origin!==url.origin) return route.abort()
    if(u.pathname==='/__marks') return route.fulfill({contentType:'application/json',body:'null'})
    if(req.method()!=='GET') return route.abort()
    if(u.pathname==='/favicon.ico') return route.fulfill({status:204})
    if(mode==='travel'&&u.pathname==='/src/gl/live.ts') {
      const response=await route.fetch()
      const code=await response.text()
      const marker='readK(m.held)'
      assert(code.includes(marker),'limiter observer missing')
      return route.fulfill({response,body:code.replace(marker,marker+'; window.sampleLimiter?.()')})
    }
    if(mode==='travel'&&u.pathname==='/src/scenes/world.ts') {
      const response=await route.fetch()
      const code=await response.text()
      assert(code.includes('view = shot'),'pose observer missing')
      return route.fulfill({response,body:code.replace('view = shot',
        'view = shot; window.currentStage={stage,actors,direction:camera.direction}')})
    }
    if(u.pathname==='/src/world/places.ts') {
      const response=await route.fetch()
      const code=await response.text()
      const match=/return\s*\{\s*group,\s*bounds,\s*dispose\s*\}/
      assert(match.test(code),'place observer missing')
      return route.fulfill({response,body:code
        .replace(/const group = [^;\n]*?new T\.Group\(\)/,'const started = performance.now(); $&')
        .replace(match,'window.observePlace?.(group,bounds,T,performance.now()-started); $&')})
    }
    return route.continue()
  })
  await page.addInitScript(()=>{
    localStorage.setItem('vjw.quality','60-full')
    localStorage.setItem('vjw.profile','full')
  })
  const ui=await open(page,url.origin,out)
  await page.evaluate(observe)
  return {page,...ui}
}

async function observe() {
  const {three,gl,MODEL_SPIKE}=await import('/scripts/world-fixture.js')
  const {R,guard}=three(gl,MODEL_SPIKE)
  const layouts=new WeakMap(), info={created:0,released:0,duplicate:0,peak:0,pairs:0}
  window.observePlace=(group,bounds,T,buildMs)=>{
    let hash=2166136261, triangles=0
    function add(a) {
      for(const b of new Uint8Array(a.buffer,a.byteOffset,a.byteLength)) hash=Math.imul(hash^b,16777619)
    }
    group.updateMatrixWorld()
    for(const o of group.children) {
      add(o.geometry.attributes.position.array)
      add(o.geometry.index.array)
      add(new Float32Array(o.matrixWorld.elements))
      if(o.isInstancedMesh) add(o.instanceMatrix.array)
      const count=(o.isInstancedMesh?o.count:1)*o.geometry.index.count/3
      triangles+=count
      o.onAfterRender=()=>{ window.draws++; window.triangles+=count }
      for(const obj of [o.geometry,o.material,...(o.isInstancedMesh?[o]:[])]) {
        info.created++
        let disposed=false
        obj.addEventListener('dispose',()=>{
          if(disposed) info.duplicate++
          disposed=true
          info.released++
        })
      }
    }
    info.peak=Math.max(info.peak,info.created-info.released)
    layouts.set(group,{buildMs,digest:hash>>>0,triangles,batches:group.children.length,
      min:bounds.min.toArray(),max:bounds.max.toArray()})
    window.placeTypes=T
  }
  const render=R.render
  let wet,last
  R.render=function(scene,camera) {
    const floor=scene.children.find(o=>o.material?.uniforms?.contacts)
    const group=scene.children.find(o=>o.visible&&layouts.has(o))
    const target=R.getRenderTarget()
    const eye=floor&&!floor.visible?'mirror':'beauty'
    const layout=layouts.get(group)
    const capture=window.inspectEye
    window.draws=window.triangles=0
    render.call(this,scene,camera)
    if(!floor&&!group&&!capture) return
    if(eye==='mirror') wet=target.texture
    else {
      const u=floor?.material.uniforms
      if(u?.wet.value>0) {
        if(u.mirror.value!==wet) throw Error('stale Wet reflection')
        info.pairs++
      } else if(wet) throw Error('unexpected Wet render')
      wet=undefined
      last={layout,target,wet:u?.wet.value,scene}
    }
    // Three cannot unwind an exception thrown in the reflection pass.
    try { capture?.({scene,camera,eye,target,layout,group,floor}) }
    catch(error) { window.inspectError??=error }
  }
  window.probe={R,guard,gl,info,get last(){return last},
    stats:()=>({...info,...R.info.memory,programs:R.info.programs.length,
      layout:last?.layout,wet:last?.wet,error:gl.getError(),status:window.ctrl()?.runtime?.status})}
}

async function ready(page,id) {
  await page.waitForFunction(id=>(!id||window.edited()===id)&&window.ctrl()?.pending===false &&
    window.ctrl().runtime?.clips('runner') && window.probe.last,id)
}

async function night(letter) {
  const ui=await fresh()
  const {page,click,field}=ui
  await click('Night Shift')
  await ready(page)
  if(letter==='L') {
    await click('Close')
    await page.keyboard.press('l')
    await field('Place').waitFor()
  }
  await field('Ground').selectOption('wet')
  await page.waitForFunction(()=>window.probe.last.wet>0)
  return ui
}

async function verify(ui,expected) {
  const {page,state}=ui
  assert.deepEqual(await state(),expected)
  const result=await page.evaluate(async()=>{
    const {runtime,issues}=window.ctrl()
    const locks=(await navigator.locks.query()).held.filter(l=>l.name.startsWith('vjw:world:'))
    return {spec:runtime.spec,locks:locks.map(l=>l.name),issues:[...issues],...window.probe.stats()}
  })
  const {spec,...stats}=result
  assert.deepEqual(spec,expected)
  assert.deepEqual(stats.locks,expected.assets.map(k=>'vjw:world:'+k))
  assert.deepEqual(stats.issues,[])
  assert(!stats.status&&!stats.error&&!stats.duplicate)
  if(expected.ground?.mode==='wet') assert(stats.wet>0)
  if(expected.place) {
    const {kind,seed}=expected.place
    assert.equal(stats.layout?.digest,digest[kind][Number(!!seed)])
    assert(stats.layout.max[2]<-2.5&&stats.layout.batches<=8&&stats.layout.triangles<=16000)
  } else {
    assert.equal(stats.layout,undefined)
    assert.equal(stats.created,stats.released)
  }
  return stats
}

async function recall(ui,id,expected) {
  await ui.page.evaluate(async id=>{
    const {director}=await import('/src/app.ts')
    const {library,sceneDb}=await import('/src/library.ts')
    const spec=library.get(id).layers[1].world
    for(const key of spec.assets) await sceneDb.asset(key)
    director.setHold(true)
    director.cut(id)
  },id)
  await ready(ui.page,id)
  return verify(ui,expected)
}

// Save the actual draft, then retain each version under a unique ID for a batch reload.
async function snapshot(page,id) {
  await page.evaluate(async id=>{
    const {library}=await import('/src/library.ts')
    const error=await window.panel.save()
    if(error) throw Error(error)
    const doc=library.get(window.edited())
    await library.put({...doc,id,name:id})
  },id)
}
async function exportAll(page) {
  return page.evaluate(async()=>{
    const {library}=await import('/src/library.ts')
    return (await library.bundle()).text()
  })
}
async function imported(bundle) {
  const clean=await fresh()
  await clean.page.evaluate(async bundle=>{
    const {library}=await import('/src/library.ts')
    for(const {id} of JSON.parse(bundle).scenes) if(library.get(id)) throw Error('Expected empty profile')
    const error=await library.importFile(new File([bundle],'portable.json'))
    if(error) throw Error(error)
  },bundle)
  return clean
}

async function editor(letter,data) {
  const ui=await night(letter)
  const {page,click,field,set,snap,state}=ui
  await page.evaluate(direction=>window.panel.setWorld(1,{...window.world(),direction}),take)
  const legacy=data.legacy=await state()
  assert(!('place' in legacy))
  const select=field('Place')
  data.base=await verify(ui,legacy)
  const cases=data.cases={}
  for(const kind of kinds) for(const seed of [0,max]) {
    const id='proof-'+kind+'-'+seed, next={...legacy,place:{kind,seed}}
    await select.selectOption(kind)
    if(seed) await set('Seed',seed)
    const row=cases[id]={spec:next,first:await verify(ui,next)}
    await select.selectOption('')
    row.off=await verify(ui,legacy)
    await page.keyboard.press('Control+z')
    row.undo=await verify(ui,next)
    await page.keyboard.press('Control+Shift+z')
    await verify(ui,legacy)
    await page.keyboard.press('Control+z')
    await verify(ui,next)
    await snapshot(page,id)
    if(!seed) await snap(letter+'-'+kind)
    await select.selectOption('')
  }
  data.end=await verify(ui,legacy)
  for(const k of ['textures','geometries','programs']) assert.equal(data.end[k],data.base[k],k)
  const bundle=await exportAll(page)
  await select.selectOption('city')
  data.rollback=await rollback(page,bundle)
  data.direction=await directed(ui,letter)
  await click('Travel to B')
  await page.waitForFunction(()=>window.ctrl().runtime.traveling)
  const initial=await page.evaluate(()=>window.ctrl().runtime.view)
  await page.waitForFunction(view=>JSON.stringify(window.ctrl().runtime.view)!==JSON.stringify(view),initial)
  data.moving=await verify(ui,cases['proof-city-0'].spec)
  await select.selectOption('')
  assert.equal(await page.evaluate(()=>window.panel.save()),null)
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#ui > *'))
  await ui.setup()
  await page.evaluate(observe)
  for(const [id,row] of Object.entries(cases)) row.reload=await recall(ui,id,row.spec)
  await page.close()
  const clean=await imported(bundle)
  for(const [id,row] of Object.entries(cases)) row.portable=await recall(clean,id,row.spec)
  await clean.page.close()
  await stress(letter,data)
  console.log(letter,'saved, reloaded and reimported',Object.keys(cases))
}

async function rollback(page,bundle) {
  const proof=await page.evaluate(async bundle=>{
    const {edits}=await import('/src/undo.ts')
    const {library}=await import('/src/library.ts')
    const {R,gl,guard}=window.probe
    const top=edits.top(), runtime=window.ctrl().runtime, doc=window.world(), original=runtime.spec
    const image=window.probe.last.target
    function pixels() {
      return guard('proof',()=>{
        R.setRenderTarget(image)
        const pixels=new Float32Array(image.width*image.height*4)
        gl.readPixels(0,0,image.width,image.height,gl.RGBA,gl.FLOAT,pixels)
        let hash=2166136261
        for(const x of new Uint32Array(pixels.buffer)) hash=Math.imul(hash^x,16777619)
        return hash>>>0
      })
    }
    const before=pixels(),rejected=[]
    const check=gl.checkFramebufferStatus
    for(const failure of ['invalid','target','shader']) {
      gl.checkFramebufferStatus=function(target) {
        if(failure==='target') return gl.FRAMEBUFFER_UNSUPPORTED
        if(failure==='shader') {
          // Exercise Three's link-error callback without poisoning the shared program cache.
          const program=gl.createProgram()
          R.debug.onShaderError(gl,program)
          gl.deleteProgram(program)
        }
        return check.call(this,target)
      }
      try {
        window.panel.setWorld(1,{...doc,place:{kind:'planet',seed:failure==='invalid'?-1:1}})
      } catch(e) { rejected.push(String(e)) }
      finally { gl.checkFramebufferStatus=check }
    }
    const after=pixels()
    const bad=JSON.parse(bundle)
    bad.scenes.find(s=>s.id==='proof-city-0').layers[1].world.place.seed=-1
    const message=await library.importFile(new File([JSON.stringify(bad)],'bad.json'))
    return {before,after,rejected,message,unmodified:top===edits.top()&&doc===window.world()&&
      runtime.spec===original&&runtime===window.ctrl().runtime&&
      library.get('proof-city-0').layers[1].world.place.seed===0}
  },bundle)
  assert(proof.unmodified)
  assert.equal(proof.before,proof.after)
  assert.match(proof.message,/place.seed/)
  assert.match(proof.rejected[0],/place.seed/)
  assert.match(proof.rejected[1],/target unavailable/)
  assert.match(proof.rejected[2],/shader failed/)
  return proof
}

try {
  for(const letter of ['G','L']) {
    const data=report[letter]={}
    if(mode==='editor') await editor(letter,data)
    else await travel(letter,data)
    save(mode,report)
  }
  assert.deepEqual(errors,[])
  report.complete=true
} catch(e) {
  report.failure=String(e)
  throw e
} finally {
  save(mode,report)
  await browser.close()
}

// Capture the live editor layer synchronously. The fixture owns only the layer
// clock and the comparison lens. Actual cast, floor, projection, Wet and post run.
async function capture({kind,full,movie}) {
  const {render,stage,setOutput,ZERO_SYNC}=await import('/scripts/world-fixture.js')
  const {interpolateShot}=await import('/src/world/travel.ts')
  const {stage:layer,actors,direction}=window.currentStage
  const runtime=window.ctrl().runtime
  const {gl,R}=window.probe
  if(runtime.direction!==direction||runtime.traveling) throw Error('Wrong World owner')
  const runner=actors.get('runner')
  const wide={target:[-.65,2.68,0],yaw:0,pitch:-3,radius:12.5,fov:40}
  const crossing={...wide,target:[1.25,2.68,0]}
  const close={target:[.63,1.45,0],yaw:10,pitch:2,radius:7.6,fov:37}
  const path=i=>i<=88?interpolateShot(wide,crossing,i/88):interpolateShot(crossing,close,(i-88)/61)
  const level={bass:0,mid:0,treb:0}
  const energy={level,att:level,bands:new Float32Array(32)}
  const draw=runtime.draw, paint=layer.draw
  let pose=0,dt=0,serial=0,shot=wide,frame,inspect=false,marks
  const stills={},images=[],motion=[]
  runtime.draw=(f,...args)=>draw({...f,time:pose,dt},...args)
  layer.draw=(w,h,_,...args)=>paint(w,h,shot,...args)
  function landmarks(group) {
    const [,terrain,...spheres]=group.children
    if(kind==='city') {
      const a=terrain.instanceMatrix.array
      function tower(x) {
        for(let i=0;i<a.length;i+=16) if(Math.abs(a[i+12]-x)<.001)
          return [a[i+12],Math.min(11.9,a[i+13]+a[i+5]/2),a[i+14]+a[i+10]/2]
        throw Error('tower')
      }
      const middle=tower(-9.75)
      middle[1]=3.3
      return [[-8.5,1.45,-3.2],middle,tower(-5.24)]
    }
    const ridge=(j,i)=>terrain.position.clone().fromBufferAttribute(terrain.geometry.attributes.position,j*97+i).toArray()
    if(kind==='mountain') return [ridge(4,28),ridge(21,42),ridge(53,56)]
    return [ridge(4,28),...spheres.map((s,i)=>{
      const a=(i?2:35)*Math.PI/32, r=s.geometry.parameters.radius
      return [s.position.x,s.position.y+r*Math.cos(a),s.position.z+r*Math.sin(a)]
    })]
  }
  let rgba
  const tracks={}
  function pixels({width,height}) {
    const a=new Float32Array(width*height*4)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,a)
    rgba=a
    let clear=0,peak=0,hash=2166136261
    const bits=new Uint32Array(a.buffer)
    for(let i=0;i<a.length;i+=4) {
      if(!Number.isFinite(a[i]+a[i+1]+a[i+2]+a[i+3])) throw Error('Invalid pixel')
      if(!a[i+3]) clear++
      peak=Math.max(peak,a[i],a[i+1],a[i+2])
      hash=Math.imul(hash^bits[i],16777619)
    }
    if(peak<=.01||kind!=='off'&&clear) throw Error('Blank or holes '+kind+' '+clear)
    return {clear,peak,hash:hash>>>0}
  }
  window.inspectEye=({camera,eye,target,layout,group})=>{
    const {width,height}=target, origin=camera.position
    const view=frame[eye]={serial,width,height,eye:origin.toArray(),near:camera.near,far:camera.far,
      projection:camera.projectionMatrix.toArray(),rotation:camera.quaternion.toArray(),
      draws:window.draws,triangles:window.triangles}
    if(inspect) view.pixels=pixels(target)
    if(!group) return
    // The alternate moon can be entirely outside the reflected frustum.
    if(!window.draws||window.draws>layout.batches||window.triangles>layout.triangles) throw Error('Place draw count')
    view.culled=layout.batches-window.draws
    marks??=landmarks(group)
    // Cast to each projected coordinate against opaque scenery and the animated
    // runner. This is a geometric visibility estimate, not pixel identification.
    const ray=new window.placeTypes.Raycaster()
    function project(xyz) {
      const point=origin.clone().fromArray(xyz)
      const depth=-point.clone().applyMatrix4(camera.matrixWorldInverse).z
      const ndc=point.clone().project(camera).toArray()
      const margin=1-Math.max(...ndc.map(Math.abs))
      let visibility='cropped'
      if(margin>=0) {
        ray.set(origin,point.clone().sub(origin).normalize())
        ray.far=origin.distanceTo(point)-.02
        const hits=ray.intersectObjects([...group.children.slice(1),runner.model],true)
        visibility=hits.length?'occluded':'clear ray'
      }
      return {depth,ndc,margin,visibility,x:(1+ndc[0])*width/2,y:(1-ndc[1])*height/2}
    }
    view.marks=marks.map(project)
    // For each band also track a real first intersection between the lateral
    // endpoints. Keep the historical S3 anchors above, even when occluded.
    if(!inspect||!full||shot===close) return
    const objects=[...group.children.slice(1),runner.model]
    if(!tracks[eye]) {
      tracks[eye]=[[],[],[]]
      const p=camera.projectionMatrix.elements
      function candidate(x,y) {
        if(Math.max(Math.abs(x),Math.abs(y))>=1) return
        const d=origin.clone().set(x/p[0],y/p[5],-1).applyQuaternion(camera.quaternion).normalize()
        ray.set(origin,d)
        ray.far=camera.far
        const hit=ray.intersectObjects(objects,true)[0]
        if(!hit||hit.object.parent!==group||hit.point.y<0) return
        const z=-hit.point.z,band=z<10?0:z<27?1:2
        if(kind!=='city'&&Math.abs(hit.point.x)>.62*(z+12.5)*1.04) return
        if(tracks[eye][band].length<8) tracks[eye][band].push(hit.point.toArray())
      }
      for(const mark of view.marks) candidate(...mark.ndc)
      for(let j=0;j<24&&tracks[eye].some(b=>b.length<4);j++) {
        const y=eye==='beauty'?.84-j*.055:-.996+j*.031
        for(let i=0;i<23;i++) candidate((i-11)*.084,y)
      }
    }
    view.samples=tracks[eye].map(band=>band.map(xyz=>{
      const m=project(xyz)
      const index=4*(Math.floor(m.x)+(height-1-Math.floor(m.y))*width)
      if(m.margin>=0) m.rgba=Array.from(rgba.subarray(index,index+4))
      return {xyz,...m}
    }))
  }
  function step(time,lens,measure=false,coverage=false) {
    dt=time-pose
    pose=time
    shot=lens
    inspect=coverage
    const clock=++serial/60
    frame={serial,pose,shot}
    window.sampleLimiter=coverage?()=>{
      const state=new Float32Array(4)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,state)
      frame.limiter={mean:state[0],k:state[1]}
    }:undefined
    render({from:window.edited(),to:null,mix:0},{time:clock,audioNow:clock,dt:1/60,
      width:stage.width,height:stage.height,sync:ZERO_SYNC,energy,onsets:[],lastOnset:null},{},null,{gain:1,flash:0})
    if(window.inspectError) throw window.inspectError
    if(runtime.status||!frame.beauty||!frame.mirror||gl.getError()) throw Error('World draw '+serial+' '+runtime.status)
    if(measure) Object.assign(frame,{gait:runner.mixer.time,runner:runner.model.position.toArray(),
      paws:layer.floor.paws.slice(4).map(p=>p.toArray()),exposure:R.toneMappingExposure})
    return frame
  }
  function hold(tag,lens) {
    const first=step(2.27,lens,true,true)
    for(let i=0;i<15;i++) step(2.27,lens)
    const held=step(2.27,lens,true,true)
    const png=stage.toDataURL()
    const next=step(2.27,lens)
    stills[tag]={first,held,png,settled:png===stage.toDataURL(),check:next.serial}
  }
  try {
    setOutput(1280,720,1)
    runtime.manual()
    step(0,wide)
    for(let i=0;i<17;i++) step(1.74,wide)
    let captured=false
    for(let i=0;i<150;i++) {
      const t=1.74+(i+1)*.92/149
      if(!captured&&t>=2.27) {
        hold('wide',wide)
        if(!full) break
        hold('cross',crossing)
        hold('close',close)
        // Re-settle on the actual moving lens before resuming the sequence.
        for(let j=0;j<16;j++) step(2.27,path(i))
        captured=true
      }
      const row=step(t,path(i),true)
      if(full) motion.push(row)
      if(movie) images.push(stage.toDataURL('image/jpeg',.956))
    }
    return {motion,images,stills,marks,glError:gl.getError()}
  } finally {
    runtime.draw=draw
    window.sampleLimiter=undefined
    layer.draw=paint
    window.inspectEye=undefined
  }
}

async function travel(letter,data) {
  const ui=await night(letter), {page,field,state}=ui
  const dir=out+'/'+letter
  mkdirSync(dir+'/frames',{recursive:true})
  await page.evaluate(()=>{
    const spec=structuredClone(window.world())
    spec.instances[0].visible=false
    Object.assign(spec.instances[1],{translation:[0,0,1.55],scale:1})
    spec.lights.key.direction=[4,3,-2.8]
    window.panel.setWorld(1,spec)
  })
  data.lane={axis:'X',z:[-2.5,2.5],width:5,description:'Reserved corridor around stage origin'}
  data.visibility='Geometric estimates. S3 marks use CPU mesh rays. Samples track actual first hits near the centre with HDR colours from each eye. Outer shader-deformed ridge edges and final floor filtering are not reconstructed.'
  const tests=data.tests={}
  const list=['off',...kinds]
  for(const kind of list) {
    await field('Place').selectOption(kind==='off'?'':kind)
    await snapshot(page,'travel-'+kind)
    tests[kind]={spec:await state()}
    if(kind==='off') continue
    await ui.set('Seed',max)
    await snapshot(page,'travel-'+kind+'-alt')
    tests[kind+'-alt']={spec:await state()}
    await field('Place').selectOption('')
  }
  const bundle=await exportAll(page)
  let frame=0,baseline
  async function run(owner,key,repeat=false) {
    const kind=key.split('-')[0]
    const label=key+(repeat?'-repeat':'')
    const spec=tests[key].spec
    const row=tests[label]={spec}
    row.stats=await recall(owner,'travel-'+key,spec)
    const full=label===kind, movie=full&&kind!=='off'
    const {images,motion,stills,marks,glError}=await owner.page.evaluate(capture,{kind,full,movie})
    Object.assign(row,{marks,glError,stills})
    assert.equal(glError,0)
    for(const [tag,still] of Object.entries(stills)) {
      const name=label+(tag==='wide'?'':'-'+tag)
      const png=Buffer.from(still.png.split(',')[1],'base64')
      delete still.png
      writeFileSync(dir+'/'+name+'.png',png)
      for(const eye of ['beauty','mirror']) assert.deepEqual(still.first[eye].pixels,still.held[eye].pixels)
      assert.equal(still.held.limiter.k,1)
      assert(still.settled,label+' still changing after hold')
      if(repeat) {
        row.samePixels=png.equals(readFileSync(dir+'/'+key+'.png'))
        assert.deepEqual(marks,tests[key].marks)
        const before=tests[key].stills.wide.held
        for(const k of ['runner','gait','paws','shot','pose','exposure']) assert.deepEqual(still.held[k],before[k])
        // Different GL contexts can round half float results differently.
        const files=[key,label].map(k=>readFileSync(dir+'/'+k+'.png','base64'))
        row.delta=await owner.page.evaluate(async files=>{
          const c=document.createElement('canvas')
          c.width=1280
          c.height=720
          const ctx=c.getContext('2d')
          const bytes=[]
          for(const file of files) {
            const image=await createImageBitmap(new Blob([Uint8Array.fromBase64(file)],{type:'image/png'}))
            ctx.drawImage(image,0,0)
            bytes.push(ctx.getImageData(0,0,c.width,c.height).data)
            image.close()
          }
          let changed=0,peak=0,pixels=0
          for(let i=0;i<bytes[0].length;i+=4) {
            const start=changed
            for(let j=i;j<i+3;j++){
              const d=Math.abs(bytes[0][j]-bytes[1][j])
              if(d) changed++
              peak=Math.max(peak,d)
            }
            if(start!==changed) pixels++
          }
          return {pixels,changed,peak}
        },files)
        assert(row.delta.peak<=1&&row.delta.pixels<=921,JSON.stringify(row.delta))
      }
    }
    if(!full) return
    save(letter+'/'+kind,motion)
    assert.equal(motion.length,150)
    for(const jpg of images) writeFileSync(dir+'/frames/'+(frame++)+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
    const poses=motion.map(({pose,shot,runner,paws,gait,exposure})=>({pose,shot,runner,paws,gait,exposure}))
    baseline??=poses
    assert.deepEqual(poses,baseline)
    assert.notDeepEqual(poses[0].runner,poses.at(-1).runner)
    const z=poses.flatMap(p=>[p.runner,...p.paws].map(v=>v[2]))
    row.laneUse=[Math.min(...z),Math.max(...z)]
    assert(row.laneUse[0]>data.lane.z[0]&&row.laneUse[1]<data.lane.z[1])
    if(kind!=='off') {
      row.shifts={}
      for(const eye of ['beauty','mirror']) {
        const a=stills.wide.held[eye], b=stills.cross.held[eye]
        assert.deepEqual(a.rotation,b.rotation)
        const dx=a.marks.map((p,i)=>Math.abs(p.x-b.marks[i].x))
        assert(dx[0]>dx[1]&&dx[1]>dx[2]&&dx[2]>0)
        const surfaces=a.samples.map((band,j)=>{
          const i=band.findIndex((p,i)=>[p,b.samples[j][i]].every(m=>m.visibility==='clear ray'))
          if(i<0) return null
          const from=band[i],to=b.samples[j][i]
          return {from,to,dx:Math.abs(from.x-to.x)}
        })
        const visible=surfaces.map(s=>s?.dx)
        if(visible.every(Boolean)) assert(visible[0]>visible[1]&&visible[1]>visible[2])
        const clearByPoint=marks.map((_,i)=>motion.filter(f=>f[eye].marks[i].visibility==='clear ray').length)
        row.shifts[eye]={dx,visible,surfaces,clearByPoint,inBoth:a.marks.map((p,i)=>Math.min(p.margin,b.marks[i].margin)>=0),
          allInside:motion.filter(f=>f[eye].marks.every(m=>m.margin>=0)).length,
          clearRays:motion.filter(f=>f[eye].marks.every(m=>m.visibility==='clear ray')).length}
      }
    }
    console.log(letter,kind,row.shifts?.beauty.visible,row.shifts?.mirror.visible)
  }
  for(const key of Object.keys(tests)) await run(ui,key)
  await page.close()
  const clean=await imported(bundle)
  if(letter==='L') {
    await clean.click('Close')
    await clean.page.keyboard.press('l')
  }
  for(const kind of kinds) await run(clean,kind,true)
  await clean.page.close()
  assert.equal(frame,450)
  const ffmpeg=(...args)=>execFileSync('ffmpeg',['-y','-loglevel','error',...args])
  ffmpeg('-framerate','60','-i',dir+'/frames/%d.jpg','-frames:v','450','-an','-c:v','libx264',
    '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/journey.mp4')
  function sheet(file,labels,cols=3,mono=false) {
    const filters=labels.map((_,i)=>'['+i+':v]scale=360:203:flags=lanczos'+(mono?',hue=s=0':'')+'[f'+i+']')
    const layout=labels.map((_,i)=>(i%cols*360)+'_'+(Math.floor(i/cols)*203))
    filters.push(labels.map((_,i)=>'[f'+i+']').join('')+'xstack=inputs='+labels.length+':layout='+layout.join('|'))
    ffmpeg(...labels.flatMap(label=>['-i',dir+'/'+label+'.png']),'-filter_complex',filters.join(';'),
      '-frames:v','1','-q:v','2',dir+'/'+file+'.jpg')
  }
  sheet('phone',kinds,1,true)
  sheet('travel',list.flatMap(k=>[k,k+'-cross',k+'-close']))
  sheet('seeds',kinds.flatMap(k=>[k,k+'-repeat',k+'-alt']))
}

// Two test-only derivatives of the bundled mapped Wolf. One cutout, one translucent.
function alphaModel(alphaMode) {
  const src=mapped(), n=src.readUInt32LE(12)
  const json=JSON.parse(src.subarray(20,20+n))
  for(const [i,mat] of json.materials.entries()) {
    mat.alphaMode=alphaMode
    const pbr=mat.pbrMetallicRoughness??={}
    pbr.baseColorFactor??=[1,1,1,1]
    pbr.baseColorFactor[3]=alphaMode==='MASK'?(i%2?0:1):.42
  }
  const raw=Buffer.from(JSON.stringify(json))
  const text=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)])
  const buffer=Buffer.concat([src.subarray(0,20),text,src.subarray(20+n)])
  buffer.writeUInt32LE(buffer.length,8)
  buffer.writeUInt32LE(text.length,12)
  return {name:alphaMode+'.glb',mimeType:'model/gltf-binary',buffer}
}

async function stress(letter,data) {
  const {page,field,setup,click,snap,state,btn}=await fresh()
  const under='void mainImage(out vec4 c,in vec2 p){c=vec4(.8,.03,.64,1.);}'
  assert.equal(await page.evaluate(code=>window.panel.setToy(code,'local'),under),null)
  await click('+ World')
  if(letter==='L') {
    await click('Close')
    await page.keyboard.press('l')
  }
  const cycles=data.cycles=[]
  for(const name of ['MASK','BLEND','MASK','BLEND']) {
    const event=page.waitForEvent('filechooser')
    await click(cycles.length?'Replace':'Add GLB')
    const previous=(await state()).instances[0]?.digest
    await (await event).setFiles(alphaModel(name))
    await page.waitForFunction(d=>window.world()?.instances[0]?.digest!==d&&!window.ctrl().pending,previous??null)
    await page.waitForFunction(()=>window.world().instances.length&&!window.ctrl().pending)
    await page.setViewportSize(name==='MASK'?{width:1280,height:720}:viewport)
    const sample=await page.evaluate(async()=>{
      const {gl}=window.probe
      const active=gl.getParameter(gl.ACTIVE_TEXTURE)
      const units=[15,gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)-1]
      const test=units.map(unit=>{
        gl.activeTexture(gl.TEXTURE0+unit)
        const original=gl.getParameter(gl.TEXTURE_BINDING_2D)
        const tex=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D,tex)
        return {unit,tex,original}
      })
      gl.activeTexture(active)
      const old=window.world()
      window.panel.setWorld(1,{...old,place:{kind:'city',seed:0}})
      const on=window.probe.stats()
      window.panel.setWorld(1,old)
      for(const {unit,tex,original} of test) {
        gl.activeTexture(gl.TEXTURE0+unit)
        if(gl.getParameter(gl.TEXTURE_BINDING_2D)!==tex) throw Error('Texture unit '+unit)
        gl.bindTexture(gl.TEXTURE_2D,original)
        gl.deleteTexture(tex)
      }
      gl.activeTexture(active)
      const coverage=await new Promise(resolve=>{
        window.inspectEye=({target})=>{
          window.inspectEye=undefined
          const {width,height}=target
          const pixels=new Float32Array(width*height*4)
          gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,pixels)
          let clear=0,opaque=0,partial=0
          for(let i=3;i<pixels.length;i+=4) {
            if(pixels[i]===0) clear++
            else if(pixels[i]===1) opaque++
            else partial++
          }
          resolve({width,height,clear,opaque,partial})
        }
      })
      return {units,on,coverage,off:window.probe.stats()}
    })
    cycles.push({name,digest:(await state()).assets[0],...sample})
    await snap(letter+'-'+name)
    assert(sample.coverage.clear>0)
    assert(sample.coverage[name==='MASK'?'opaque':'partial']>0)
    assert(!sample.on.error&&!sample.off.error&&!sample.off.duplicate)
    assert.equal(sample.off.created,sample.off.released)
    assert.equal(await page.evaluate(()=>window.panel.save()),null)
  }
  for(const k of ['textures','geometries','programs']) assert.equal(cycles[1].off[k],cycles[3].off[k],k)
  await field('Place').selectOption('planet')
  await field('Ground').selectOption('reduced')
  await page.waitForFunction(()=>window.probe.last?.wet===0)
  data.reduced=await page.evaluate(()=>window.probe.stats())
  assert.equal(data.reduced.layout.digest,digest.planet[0])
  await snap(letter+'-reduced')
  await field('Ground').selectOption('wet')
  await page.waitForFunction(()=>window.probe.last?.wet>0)
  const expected=await state()
  const reload=page.waitForEvent('framenavigated',f=>f===page.mainFrame())
  await page.evaluate(async digest=>{
    const {gpu}=await import('/src/gl/live.ts')
    const {gl}=window.probe
    const ext=gl.getExtension('WEBGL_lose_context')
    gpu.signal.addEventListener('abort',()=>{sessionStorage.aborted='yes'})
    void window.panel.loadWorld(1,{...window.world().instances[0],digest})
    if(!window.ctrl().pending) throw Error('Replacement not pending')
    ext.loseContext()
    for(const [key,{value}] of Object.entries(Object.getOwnPropertyDescriptors(WebGL2RenderingContext.prototype))) {
      if(key==='constructor'||key==='isContextLost'||typeof value!=='function') continue
      gl[key]=function(...args){
        if(gpu.signal.aborted) sessionStorage.late??=key
        return value.apply(this,args)
      }
    }
  },cycles[0].digest)
  await reload
  await btn('Recover World draft').waitFor()
  await setup()
  await page.evaluate(observe)
  data.loss=await page.evaluate(()=>({aborted:sessionStorage.aborted,late:sessionStorage.late}))
  assert(data.loss.aborted==='yes'&&!data.loss.late)
  await click('Recover World draft')
  await page.waitForFunction(()=>window.ctrl()?.pending===false&&window.probe.last?.wet>0)
  assert.deepEqual(await state(),expected)
  data.restored=await page.evaluate(()=>window.probe.stats())
  assert.equal(data.restored.layout.digest,digest.planet[0])
  assert(!data.restored.error&&!data.restored.status)
  data.nextLayer=await page.evaluate(async()=>{
    const {gl,stage,render,ZERO_SYNC}=await import('/scripts/world-fixture.js')
    const code='void mainImage(out vec4 c,in vec2 p){c=vec4(.08,.9,.2,1.);}'
    const error=window.panel.pasteToy(code,'local')
    if(error) throw Error(error)
    const level={bass:0,mid:0,treb:0}
    const energy={level,att:level,bands:new Float32Array(32)}
    for(let i=0;i<18;i++) render({from:window.edited(),to:null,mix:0},
      {time:i/60,dt:1/60,audioNow:i/60,width:stage.width,height:stage.height,sync:ZERO_SYNC,
        energy,onsets:[],lastOnset:null},{},null,{gain:1,flash:0})
    const pixel=new Uint8Array(4)
    gl.readPixels(20,20,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    return {pixel:[...pixel],error:gl.getError(),layers:window.live().doc.layers.length}
  })
  assert(data.nextLayer.layers===3&&data.nextLayer.pixel[1]>200&&!data.nextLayer.error)
  await page.close()
}

async function directed({page,click},letter) {
  const read=()=>page.evaluate(()=>{
    const {direction:d,view}=window.ctrl().runtime
    return {mode:d.mode,beat:d.beat,starts:d.starts,error:d.error,view}
  })
  await click('Replay')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.beat>1)
  await click('Stop')
  const stopped=await read()
  assert(stopped.mode==='Held'&&stopped.starts===1&&!stopped.error)
  await page.evaluate(async()=>{for(let i=0;i<8;i++) await new Promise(requestAnimationFrame)})
  assert.deepEqual(await read(),stopped)
  await click('Revert')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Manual')
  await click('Arm saved')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Armed')
  const armed=await read()
  assert.equal(armed.starts,1)
  // Deterministic cue only. The separate file runner uses the actual audio grid.
  await page.evaluate(()=>{
    const rt=window.ctrl().runtime,draw=rt.draw
    let frame=0
    rt.draw=(f,...args)=>{
      const bar=frame++?8.01:7.99
      if(frame===2) rt.draw=draw
      draw({...f,sync:{...f.sync,bpm:120,confidence:1,bar,beat:4*bar}},...args)
    }
  })
  await page.waitForFunction(()=>window.ctrl().runtime.direction.beat>1)
  const started=await read()
  assert(started.starts===2&&started.mode==='Take'&&!started.error)
  if(letter==='G') {
    await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Held',null,{timeout:20000})
    const end=await read()
    assert(end.beat===32&&!end.error&&end.starts===2)
  } else await click('Stop')
  const held=await read()
  await click('Revert')
  await page.waitForFunction(()=>window.ctrl().runtime.direction.mode==='Manual')
  return {stopped,armed,started,held}
}
