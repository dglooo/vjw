// From web/. WAV and WORLD_TAKE point to the local audio and validated take.json.
// CLIP=1 adds synchronous stage readbacks. Measure timing separately with CLIP unset.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {open} from './world3d-editor.mjs'

const {WORLD_URL,WORLD_OUT:out,WORLD_TAKE,WAV} = process.env
const url = new URL(WORLD_URL)
assert(url.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(url.hostname))
const kind = process.env.WORLD_PLACE
if (kind !== undefined) assert(['city','mountain','planet'].includes(kind),'Invalid WORLD_PLACE')
const place = kind && {kind,seed:0}
const clip = process.env.CLIP==='1'
const take = JSON.parse(readFileSync(WORLD_TAKE,'utf8'))
assert.equal(take.cue,'phrase8')
const wav = readFileSync(WAV)
assert.equal(wav.toString('ascii',8,12),'WAVE')
const viewport = {width:1280,height:720}
mkdirSync(out,{recursive:true})
const json = (name,o)=>writeFileSync(out+'/'+name+'.json',JSON.stringify(o,null,2))
const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const browser = await chromium.launch({channel:'chrome',headless:true})
const errors = []
const report = {sha,command:'node scripts/world-direction-file.mjs',base:url.origin,
  chrome:browser.version(),clip,viewport,scale:1,WORLD_TAKE,WAV,errors}
try {
  const page = await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route(/^https?:/,async route=>{
    const req=route.request(), u=new URL(req.url())
    if (u.origin!==url.origin) return route.abort()
    if (u.pathname==='/__marks') return route.fulfill({contentType:'application/json',body:'null'})
    if (req.method()!=='GET') return route.abort()
    if (u.pathname==='/__fixture.wav') return route.fulfill({body:wav,contentType:'audio/wav'})
    if (u.pathname==='/favicon.ico') return route.fulfill({status:204})
    // Observe the same app render and World pose. Keep the server and its module graph intact.
    const hook = {
      '/src/app.ts':['render(shot, fs, src, styled, post)','window.observeStage?.(shot,fs,src,post)'],
      '/src/scenes/world.ts':['view = shot','window.observePose?.(shot,motion,bass,drop,camera.direction)'],
    }[u.pathname]
    if (!hook) return route.continue()
    const response = await route.fetch()
    const code = await response.text()
    const [match,probe] = hook
    if (!code.includes(match)) errors.push('Missing observer '+u.pathname)
    return route.fulfill({response,body:code.replace(match,match+'; '+probe+';')})
  })
  await page.addInitScript(()=>{
    localStorage.setItem('vjw.quality','60-full')
    localStorage.setItem('vjw.profile','full')
  })
  const {click,field,state} = await open(page,url.origin,out)
  await click('Night Shift')
  await page.waitForFunction(()=>window.ctrl()?.pending===false && window.ctrl().runtime?.clips('runner'))
  await field('Finish').selectOption('chrome')
  await field('Ground').selectOption('wet')
  report.id = await page.evaluate(async ({direction,place})=>{
    window.panel.setWorld(1,{...window.world(),direction,...(place && {place})})
    const error = await window.panel.save()
    if (error) throw Error(error)
    return window.edited()
  },{direction:take,place})
  report.fixture = await state()
  assert.deepEqual(report.fixture.direction,take)
  assert.deepEqual(report.fixture.place,place)
  await click('Arm saved')
  await click('Close')
  const hold = page.locator('button[aria-label="Hold the scene"]')
  if (await hold.getAttribute('aria-pressed')!=='true') await page.keyboard.press('Space')
  await page.waitForFunction(()=>document.querySelector('button[aria-label="Hold the scene"]')?.getAttribute('aria-pressed')==='true')
  await page.waitForFunction(()=>window.ctrl()?.runtime?.direction.mode==='Armed')
  assert.deepEqual(errors,[])
  report.renderer = await page.evaluate(async ({id,clip})=>{
    const {store}=await import('/src/store.ts')
    const {player}=await import('/src/audio/input.ts')
    const {stage,gl}=await import('/src/gl/engine.ts')
    const {renderer}=await import('/src/gl/caps.ts')
    const {flashOnsets}=await import('/src/gl/live.ts')
    const state = window.proof={trace:[],images:[],flashes:[]}
    let draw,next=0
    window.observePose=(shot,cast,bass,drop,d)=>{
      if (d!==window.ctrl()?.runtime?.direction) return
      draw={view:shot,bass,drop,at:cast.at.toArray(),gait:cast.gait,facing:cast.facing,
        mode:d.mode,beat:d.beat,starts:d.starts,error:d.error,clock:performance.now()/1000}
    }
    window.observeStage=(shot,f,src,post)=>{
      const t=player.currentTime
      if(t>0 && !state.done){
        const {edited,hold}=store.getSnapshot()
        const {bar,bpm,confidence,beat}=f.sync
        const row={t,now:f.time,dt:f.dt,bar,bpm,confidence,beat,kick:src.kick,
          active:id===edited && shot.from===id && !shot.to,hold,draw,post:{...post}}
        state.trace.push(row)
        for(const flash of flashOnsets) if (flash>(state.flashes.at(-1)??-Infinity)) state.flashes.push(flash)
        if (draw?.mode==='Take') state.start??=t
        // Include two seconds of the held landing on fast tracks.
        if (clip && state.start && t>=next && t-state.start<16 && (!state.held || t-state.held<2)) {
          state.images.push([t,stage.toDataURL('image/jpeg',.92).split(',')[1]])
          next=state.start+(Math.floor((t-state.start)*30)+1)/30
        }
        if (draw?.mode==='Held') state.held??=t
        if (t>=Math.min(player.duration-.25,54)) {
          state.done=true
          state.glError=gl.getError()
          state.size=[stage.width,stage.height]
        }
      }
      draw=undefined
    }
    const dt=new DataTransfer()
    const blob=await(await fetch('/__fixture.wav')).blob()
    dt.items.add(new File([blob],'fixture.wav',{type:'audio/wav'}))
    document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))
    return renderer
  },{id:report.id,clip})
  await page.waitForFunction(()=>window.proof.trace.length,null,{timeout:15000})
  assert.equal(await hold.getAttribute('aria-pressed'),'true')
  await page.waitForFunction(()=>window.proof.done,null,{timeout:75000,polling:200})
  const {trace,images,...metadata}=await page.evaluate(()=>window.proof)
  Object.assign(report,metadata)
  json('file-trace',trace)
  analyse(trace)
  if (clip && images.length) movie(images)
  console.log({checks:report.checks,events:report.events,errors})
  assert.deepEqual(errors,[])
  assert.deepEqual(report.size,[1280,720])
  assert.equal(report.glError,0)
  for (const [name,ok] of Object.entries(report.checks)) assert(ok,name)
  if (clip) assert(report.movie?.duration>=12)
  report.complete=true
} catch (error) {
  report.failure=String(error)
  throw error
} finally {
  json('file',report)
  await browser.close()
}

function analyse(trace) {
  const checks=report.checks={}
  const peak=read=>Math.max(...trace.map(read))
  const starts=trace.filter((r,i)=>r.draw?.mode==='Take' && trace[i-1]?.draw?.mode!=='Take')
  const first=starts[0], held=trace.find(r=>r.draw?.mode==='Held')
  const crossings=[], drops=[]
  // Independent oracle for forward crossings on a continuous, confidently locked grid.
  let last=-Infinity
  for (const [i,r] of trace.entries()) {
    const prior=trace[i-1]
    if (r.draw?.drop>0 && !prior?.draw?.drop) drops.push(r.t)
    if (!r.bpm) last=-Infinity
    if (!(r.bpm>0 && r.confidence>=.3)) continue
    const n=8*Math.floor(r.bar/8)
    if (n>last && prior?.confidence>=.3 && prior.bpm>0 && prior.bar<n && r.bar-prior.bar<=.25)
      crossings.push({i,n,t:r.t,bar:r.bar,bpm:r.bpm,confidence:r.confidence})
    last=Math.max(last,n)
  }
  report.frames=trace.length
  report.late=trace.filter(r=>r.dt>.025).length
  report.events={crossings,drops,starts,held}
  report.maxima={kick:peak(r=>r.kick),bass:peak(r=>r.draw?.bass),drop:peak(r=>r.draw?.drop),
    postGain:peak(r=>r.post.gain),postFlash:peak(r=>r.post.flash)}
  // Night Shift need not have any bound light. The global drop mix is a distinct post pass.
  report.postFlashes=trace.filter((r,i)=>r.post.flash>(trace[i-1]?.post.flash??0)).map(r=>r.now)
  report.flashScope='Bound onsets + post flash rises. No frame luminance or photosensitivity assessment.'
  const all=[...report.flashes,...report.postFlashes].sort((a,b)=>a-b)
  checks.heldScene=trace.every(r=>r.active && r.hold && r.draw && !r.draw.error)
  checks.music=report.maxima.kick>0 && report.maxima.bass>0
  checks.flashLimit=report.maxima.postGain<=1.4 && report.maxima.postFlash<=.8 && all.every((t,i,a)=>i<3 || t-a[i-3]>1)
  checks.once=starts.length===1 && trace.at(-1).draw?.starts===1
  checks.started=!!(first && crossings.length && held)
  if (!checks.started) return
  report.deltaFrames=trace.indexOf(first)-crossings[0].i
  checks.onTime=first.draw.beat===0 && Math.abs(report.deltaFrames)<=1
  report.seconds=held.draw.clock-first.draw.clock
  report.expected=32*60/first.bpm
  checks.latched=Math.abs(report.seconds-report.expected)<=held.dt+.01 && held.draw.beat===32
  const take=trace.filter(r=>r.draw?.mode==='Take')
  const pass=take.filter(r=>r.draw.beat>=16 && r.draw.beat<=20)
  json('crossing',pass)
  report.pass=pass.length && {first:pass[0].t,last:pass.at(-1).t,
    drops:drops.filter(t=>t>=pass[0].t && t<=pass.at(-1).t),
    peakBass:Math.max(...pass.map(r=>r.draw.bass)),peakKick:Math.max(...pass.map(r=>r.kick))}
  const diff=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
  const gap=(r,p)=>Math.max(diff(r.draw.at,p.draw.at),diff(r.draw.view.target,p.draw.view.target),
    Math.abs(r.draw.view.radius-p.draw.view.radius))
  const start=trace.indexOf(first)
  report.seams={entry:start?gap(first,trace[start-1]):null,exit:gap(held,take.at(-1))}
  report.peakStep=Math.max(...take.slice(1).map((r,i)=>gap(r,take[i])))
  checks.continuity=start>0 && report.seams.entry<1e-4 && report.seams.exit<.1 &&
    take.every((r,i)=>!i || r.draw.beat>take[i-1].draw.beat)
  checks.movement=pass.length>1 && diff(pass[0].draw.at,pass.at(-1).draw.at)>.5 &&
    held.draw.view.radius<first.draw.view.radius && held.draw.view.fov<first.draw.view.fov
}

function movie(images) {
  mkdirSync(out+'/frames',{recursive:true})
  const first=images[0][0], end=Math.min((report.held??Infinity)+2,first+16)
  const list=['ffconcat version 1.0']
  for(const [i,[t,jpg]] of images.entries()) {
    const frame='frames/'+String(i).padStart(3,'0')+'.jpg'
    const bytes=Buffer.from(jpg,'base64')
    assert(bytes[0]===255 && bytes[1]===216 && bytes.length>2000)
    writeFileSync(out+'/'+frame,bytes)
    const duration=(images[i+1]?.[0]??end)-t
    assert(duration>0)
    list.push("file '"+frame+"'","option framerate 1000","duration "+duration.toFixed(6))
    if(i===images.length-1) list.push("file '"+frame+"'","option framerate 1000")
  }
  writeFileSync(out+'/clip.ffconcat',list.join('\n')+'\n')
  report.movie={first,end,duration:end-first,times:images.map(r=>r[0])}
  execFileSync('ffmpeg',['-y','-loglevel','error','-safe','0','-f','concat','-i',out+'/clip.ffconcat',
    '-ss',String(first),'-i',WAV,'-map','0:v','-map','1:a','-t',String(end-first),'-vf','fps=30',
    '-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-c:a','aac','-b:a','192k','-movflags','+faststart',out+'/stage.mp4'])
}
