import { expect, test } from 'vitest'
import { bones, cycle, dance, idleRate, layers } from './motion'

const rest={kick:0,snare:0,hats:0,sub:0,reese:0,mid:0,density:0,reset:false}

test('the exposures sample both sides of the live pose after the history wraps',()=>{
  const rig=dance(), width=4*bones
  const dt=1.15/layers/idleRate/2
  const step=()=>rig.advance(rest,dt,1)
  const row=(i:number)=>rig.poses.slice(i*width,(i+1)*width)
  for(let i=0;i<190;i++) step()
  const then=row(0), ahead=row(layers+1)
  step()
  step()
  const behind=row(1)
  for(let i=0;i<width;i++) {
    expect(behind[i]).toBeCloseTo(then[i],3)
    expect(ahead[i]).toBeCloseTo(rig.poses[i],3)
  }
  expect(behind).not.toEqual(ahead)
})

test.each([30,60])('one arch at %i Hz, then a slower return to the original lunge',hz=>{
  const rig=dance(), p=rig.poses
  const start=p.slice(0,4*bones)
  const steps=hz*10
  let descents=0, upright=true
  for(let i=1;i<=steps;i++) {
    rig.advance(rest,cycle/steps/idleRate,1)
    if(upright && p[32]<810) descents++
    upright=p[32]>=810
    if(i===steps*.4) {
      expect(p[32]).toBeLessThan(start[32]-202)
      expect(p[33]).toBeGreaterThan(start[33]+110)
      expect(p[33]).toBeLessThan(p[25]-15) // chin above the collar
      const chin=p[32]-39*p[34]-36*p[35]
      expect(Math.min(p[36],p[40])-chin).toBeGreaterThan(44)
      expect(p[45]).toBeLessThan(115)
      expect(p[56]).toBeLessThan(605)
    }
    if(i===steps*.5) expect(upright).toBe(false)
  }
  expect(descents).toBe(1)
  for(let i=0;i<start.length;i++) expect(p[i]).toBeCloseTo(start[i],3)
})

test('both feet stay planted and knees reach the ankles under full percussion',()=>{
  const rig=dance(), p=rig.poses
  let slip=0
  for(let i=0;i<540;i++) {
    rig.advance({...rest,kick:+(i%9===0),snare:+(i%13===0),sub:1,hats:1},1/60,1.5)
    for(let k=0;k<2;k++) {
      const b=(17+3*k)*4
      const x=p[b-4]+250*p[b-2], y=p[b-3]+250*p[b-1]
      slip=Math.max(slip,Math.abs(p[b]-x),Math.abs(p[b+1]-y),
        Math.abs(x+76*p[b+2]-56*p[b+3]-rig.feet[k*2]),
        Math.abs(y+76*p[b+3]+56*p[b+2]-rig.feet[k*2+1]))
    }
  }
  expect(slip).toBeLessThan(.001)
  expect(rig.poses.every(Number.isFinite)).toBe(true)
})

test('the lead-in transfers weight with one high hand and one low',()=>{
  const rig=dance(), p=rig.poses
  const hip=p[0], sweep=p[44]
  for(let i=0;i<60;i++) {
    rig.advance(rest,1/60,1)
    expect(p[57]-p[45]).toBeGreaterThan(95)
  }
  expect(p[0]-hip).toBeGreaterThan(12)
  expect(p[44]-sweep).toBeGreaterThan(25)
})
