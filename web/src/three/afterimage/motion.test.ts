import { expect, test } from 'vitest'
import { bones, dance, layers } from './motion'

const rest={kick:0,snare:0,hats:0,sub:0,reese:0,mid:0,density:0,reset:false}

test('the exposures sample both sides of the live pose after the history wraps',()=>{
  const rig=dance(), width=4*bones
  const dt=1.15/layers/.45/2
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

test('ankles solve back to the moving toe and the planted toe under full percussion',()=>{
  const rig=dance(), p=rig.poses
  let highest=768
  for(let i=0;i<240;i++) {
    rig.advance({...rest,kick:+(i%9===0),snare:+(i%13===0),sub:1,hats:1},1/60,1.5)
    expect(rig.feet.slice(2)).toEqual([1320,759])
    highest=Math.min(highest,rig.feet[1])
    for(let k=0;k<2;k++) {
      const b=(17+3*k)*4
      expect(p[b]+76*p[b+2]-56*p[b+3]).toBeCloseTo(rig.feet[k*2],3)
      expect(p[b+1]+76*p[b+3]+56*p[b+2]).toBeCloseTo(rig.feet[k*2+1],3)
    }
  }
  expect(highest).toBeLessThan(734)
  expect(rig.poses.every(Number.isFinite)).toBe(true)
})
