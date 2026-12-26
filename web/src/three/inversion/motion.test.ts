import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import type { MusicFrame } from '../../scenes/musicTail'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { dancer, passage, track } from './motion'
import { figure } from './figure'

function cue(hz: number) {
  const motion = pelagiaMotion(), turn = passage()
  let step = 0, owned = false
  return (action?: 'start'|'release'|'auto', weak = false) => {
    const t = step++/hz
    const manualDrop: ManualDrop = { action: action==='auto' ? undefined : action,owned,active:false,reversible:false }
    const music: MusicFrame = {
      now:t, dt:1/hz, silent:false,kick:0,bass:weak ? .1 : .61+.11*Math.sin(8*t),
      energy:weak ? .1 : .69, manualDrop,
    }
    const v = { drop:Number(action==='start'||action==='auto'),kick:0,hats:0,sub:0,subBody:0,
      rate:1,hold:6,reveal:0,bass:music.bass }
    const pose = motion(t,150,music,v)
    owned = manualDrop.active
    return { ...turn(t,music,pose,3.9,0), active:owned, busy:!!manualDrop.busy }
  }
}

test.each([30,60])('automatic reach stays busy through the full return after weak music at %i fps', hz=>{
  const tick=cue(hz)
  for (let i=0;i<2*hz;i++) expect(tick().reach).toBe(0)
  expect(tick('auto')).toMatchObject({ active:false, busy:true })
  for (let i=0;i<8*hz;i++) {
    const state=tick()
    if (i>hz*1.15 && i<hz*1.45) {
      expect(state.reach).toBe(1)
      expect(state.roll).toBe(0)
    }
    if (i>hz*5.6) expect(state.roll).toBe(1)
  }
  for (let i=0;i<hz;i++) expect(tick(undefined,true).roll).toBe(1)
  for (let i=0;i<8*hz;i++) {
    const pose=tick(undefined,true)
    if (pose.reach>0) expect(pose.busy).toBe(true)
  }
  expect(tick()).toMatchObject({ reach:0, busy:false })
})

test('manual inversion holds through a long breakdown and unwinds only at the second press', ()=>{
  const tick=cue(30)
  tick()
  expect(tick('start').active).toBe(true)
  for (let i=0;i<15*30;i++) tick(undefined,true)
  expect(tick()).toMatchObject({ active:true, roll:1 })
  tick('release')
  for (let i=0;i<3*30;i++) tick(undefined,true)
  expect(tick()).toMatchObject({ active:false, busy:true, reach:1 })
  for (let i=0;i<3*30;i++) tick(undefined,true)
  expect(tick()).toMatchObject({ active:false, busy:false, reach:0 })
})

test('operator can unwind a partial roll, catch it again and return from the held inversion', ()=>{
  const tick=cue(60)
  tick()
  tick('start')
  for (let i=0;i<202;i++) tick()
  const before=tick(), release=tick('release')
  expect(before.roll).toBeGreaterThan(.3)
  expect(release.roll).toBeLessThan(before.roll)
  expect(release.roll).toBeGreaterThan(before.roll-.01)
  for (let i=0;i<38;i++) tick()
  const falling=tick()
  tick('start')
  for (let i=0;i<21;i++) tick()
  expect(tick().roll).toBeGreaterThan(falling.roll)
  for (let i=0;i<6*60;i++) tick()
  const after=tick()
  expect(after.roll).toBe(1)
  expect(tick().rain).toBeLessThan(after.rain)
  tick('release')
  for (let i=0;i<5.7*60;i++) tick()
  expect(tick().reach).toBe(0)
})

test('both wrists meet their hands while the two index tips stay on axis and ankles stay fixed', ()=>{
  const camera=new PerspectiveCamera(40,1,35,10800)
  let drift=0, edge=0
  for (const upper of [false,true]) {
    const rig=dancer(upper), bank=upper ? -1 : 1
    const wrist=upper ? new Vector3(781,478,0) : new Vector3(775,491,0)
    const ankle=upper ? new Vector3(548,734,0) : new Vector3(467,754,0)
    for (let i=0;i<=100;i++) {
      const t=i*.33, roll=i/100
      const p={ uClock:t,uOpen:1,uWake:1,uWave:t,uFlow:t*1.71,
        uPressure:.89,uStrokes:new Float32Array([.021,2,2,2]),uFlutter:.91 }
      rig.update(p,1,1.5)
      const at=(j:number,v:InstanceType<typeof Vector3>)=>v.clone().applyMatrix4(rig.bones[j])
      const tip=new Vector3(816,470,0)
      drift=Math.max(drift,at(4,wrist).distanceTo(at(5,wrist)),at(9,ankle).distanceTo(ankle),
        at(5,tip).distanceTo(tip))
      for(const aspect of [4/3,16/9,21/9]) {
        track(camera,aspect,p,1,roll,1.6)
        camera.updateMatrixWorld()
        const heel=upper ? new Vector3(286,286,0) : new Vector3(-363,-309,0)
        const toe=new Vector3(-128*bank,-331*bank,0)
        for (const point of [heel,toe]) {
          point.project(camera)
          edge=Math.max(edge,Math.abs(point.x),Math.abs(point.y))
        }
      }
    }
  }
  expect(drift).toBeLessThan(1e-7)
  expect(edge).toBeLessThan(.97)
})

test('her profile clears the reaching arm and looks at his face in her own gravity', ()=>{
  const woman=dancer(true), man=dancer(false)
  const geometry=figure(true,false), { position, rig }=geometry.attributes
  // Measure the actual forehead, nose and jaw, excluding windblown hair.
  let nose=0, crown=Infinity, chin=-Infinity
  for (let i=0;i<position.count;i++) {
    if (rig.getX(i)!==2 || rig.getZ(i)!==0) continue
    if (position.getX(i)>position.getX(nose)) nose=i
    crown=Math.min(crown,position.getY(i))
    chin=Math.max(chin,position.getY(i))
  }
  expect(chin-crown).toBeGreaterThan(38)
  for (let i=0;i<=48;i++) {
    const t=i*.28, reach=Math.min(1,(24-Math.abs(i-24))/9)
    const p={ uClock:t,uOpen:reach,uWake:reach,uWave:t,uFlow:t*1.7,
      uPressure:.96,uStrokes:new Float32Array([.04,2,2,2]),uFlutter:.84 }
    man.update(p,reach,1.5)
    woman.update(p,reach,1.5)
    const head=woman.bones[2]
    const noseTip=new Vector3().fromBufferAttribute(position,nose).applyMatrix4(head)
    const arm=new Vector3(699,511,-2).applyMatrix4(woman.bones[3])
    const jaw=new Vector3(position.getX(nose),chin,0).applyMatrix4(head)
    expect(jaw.y).toBeLessThan(arm.y-5)
    const eye=new Vector3(657,490,0).applyMatrix4(man.bones[2])
    const target=new Vector3(1632-eye.x,940-eye.y,0).sub(noseTip).normalize()
    const look=new Vector3(1,0,0).transformDirection(head)
    expect(look.y).toBeLessThan(0)
    expect(look.dot(target)).toBeGreaterThan(.992)
  }
  geometry.dispose()
})
