import { expect, test } from 'vitest'
import { cutStroke, redCutWidth, tesseractPose } from './blackBoxTesseract'

test('only fresh kicks after opening turn the middle, including a fast repeat at 30 and 60 Hz', () => {
  function run(fps: number) {
    const press = cutStroke()
    return Array.from({ length: fps+1 }, (_, i) => {
      const now = i/fps
      // Hold a pre-open hit, then two hits .2 s apart over steady bass.
      const kick = now < .3 || (now >= .4 && now < .5) || now >= .6 ? 1 : 0
      return press(now < .2 ? .5 : 1, { now, dt: 1/fps, kick, bass: 1, energy: 1, silent: false })
    })
  }
  const slow = run(30), fast = run(60)
  slow.forEach((position,i) => expect(fast[2*i]).toBeCloseTo(position,6))
  expect(Math.max(...slow.slice(0,13))).toBe(0)
  expect(slow[14]).toBe(1)
  expect(slow[15]).toBe(1)
  expect(slow[18]).toBeCloseTo(.52,2)
  expect(slow[20]).toBe(1)
  expect(Math.max(...slow.slice(27))).toBe(0)
})

test('the cuts settle on release, silence and a stalled clock, and clear on seek', () => {
  const press = cutStroke()
  const at = (now: number, kick: number, open = 1, silent = false) =>
    press(open, { now, dt: .05, kick, bass: .9, energy: .7, silent })
  at(0,0)
  at(.1,1)
  expect(at(.17,0)).toBe(1)
  expect(at(.18,0,.95)).toBeCloseTo(.5,1)
  expect(at(.19,1,.89)).toBe(0)
  at(.21,0)
  at(.24,1,1,true)
  expect(at(.31,0)).toBe(0)
  at(.4,1)
  expect(at(.47,0)).toBe(1)
  expect(at(.01,1)).toBe(0)
  expect(at(.07,0)).toBe(0)
  at(.11,1)
  expect(at(.18,0)).toBe(1)
  for (let i = 0; i < 5; ++i) at(.18,0)
  expect(at(.18,1)).toBe(0)
})

test('four pairs pivot in place from horizontal to vertical, then retrace to the same seats', () => {
  const pose = tesseractPose(true)
  const turn = (stroke: number) => pose(0,1,.5,1,16/9,false,stroke).uTurns!.slice()
  const body = pose(0,1,.5,1,16/9).uBody.slice()
  const start = turn(0), mid = turn(.5), end = turn(1)
  expect(end).toHaveLength(4*4)
  for (let k = 0; k < end.length; k += 4) {
    expect(start[k]).toBe(1)
    expect(start[k+2]).toBeCloseTo(0)
    expect(mid[k]).toBeCloseTo(Math.SQRT1_2,6)
    expect(end[k]).toBeCloseTo(0,6)
    expect(Math.abs(end[k+1])).toBe(1)
    expect(Math.abs(end[k+2])).toBeCloseTo(start[k+3],6)
    expect(end[k+3]).toBeCloseTo(0,6)
  }
  expect(pose(0,1,.5,1,16/9,false,1).uBody).toEqual(body)
  expect(turn(.5)).toEqual(mid)
  expect(turn(0)).toEqual(start)
  expect(tesseractPose()(0,1,.5,1,16/9,true,1).uTurns).toBeUndefined()
})

test('the rigid pair clears the recess and stays behind the original face throughout the turn', () => {
  const pose = tesseractPose(true)
  const { uPocket: [radius,depth], uSliceHalf: [w,h,d], uExtent } = pose(0,1,.5,1,16/9)
  expect(2*d).toBeLessThan(depth)
  for (let i = 2; i <= 5; i++) {
    expect(radius).toBeLessThan(Math.min(uExtent[i*3+(i%2)*2],uExtent[i*3+1]))
    expect(depth).toBeLessThan(2*uExtent[i*3+(1-i%2)*2])
  }
  for (let n = 0; n <= 60; ++n) {
    const turns = pose(0,1,.7,1,16/9,false,n/60).uTurns!
    for (let k = 0; k < turns.length; k += 4) {
      const [c,s,x,y] = turns.subarray(k,k+4)
      expect(Math.hypot(c,s)).toBeCloseTo(1,6)
      // In the moving frame both centres stay equidistant from the
      // pivot, with a gap along the short axis. Check the corner sweep.
      expect(c*x+s*y).toBeCloseTo(0,6)
      expect(c*y-s*x).toBeGreaterThan(h)
      expect(Math.hypot(w,h+Math.hypot(x,y))).toBeLessThan(radius)
      expect(Math.abs(x)+Math.abs(c)*w+Math.abs(s)*h).toBeLessThan(radius)
      expect(Math.abs(y)+Math.abs(s)*w+Math.abs(c)*h).toBeLessThan(radius)
    }
  }
})

test.each([30,60])('the red edges widen on a bass lift and settle without retriggering at %i Hz', fps => {
  const width = redCutWidth()
  function hold(bass: number, frames: number) {
    let w = 1
    for (let i = 0; i < frames; i++) w = width(bass, 1/fps)
    return w
  }
  expect(hold(0,fps)).toBe(1)
  const bed = hold(.5,2*fps)
  const first = hold(.62,1)
  const lifted = hold(.62,fps/5-1)
  expect(first).toBeGreaterThan(bed)
  expect(first).toBeLessThan(lifted)
  expect(lifted).toBeGreaterThan(bed+.7)
  expect(lifted).toBeLessThanOrEqual(2.8)
  expect(hold(.62,2*fps)).toBeLessThan(lifted-.4)
  expect(hold(0,fps)).toBeCloseTo(1,4)
})

test('Mono keeps the closed shot, then eases back to show the same opening at 80% scale', () => {
  const original = tesseractPose(), mono = tesseractPose()
  let last = 1
  for (let i = 0; i <= 20; i++) {
    const a = original(2, i/20, .8, 1, 16/9)
    const b = mono(2, i/20, .8, 1, 16/9, true)
    expect(b.uBody).toEqual(a.uBody)
    expect(b.uSpin).toEqual(a.uSpin)
    if (!i) expect(b.uView).toEqual(a.uView)
    // Project at the centre and the near/far corners of the inner cube.
    const scale = (z: number) => (b.uView[1]/(b.uView[0]-z))/(a.uView[1]/(a.uView[0]-z))
    if (i) expect(scale(0)).toBeLessThan(last)
    last = scale(0)
    if (i === 20) {
      expect(last).toBeCloseTo(.80)
      expect(scale(.89)).toBeGreaterThan(.78)
      expect(scale(-.89)).toBeLessThan(.82)
    }
  }
})

test.each([12,16])('%i solid parts tile a hollow cube, open independently and return to the same cuts', count => {
  const pose = tesseractPose(count === 16)
  const { uBody, uRest, uExtent } = pose(0, 0, 0, 1, 16/9)
  const closed = uBody.slice()
  expect(closed).toHaveLength((count+1)*4)
  let volume = 0
  for (let i = 0; i < count; i++) {
    const half = uExtent.subarray(i*3, i*3+3)
    volume += 8 * half[0] * half[1] * half[2]
    for (let k = 0; k < 3; k++) expect(Math.abs(uRest[i*3+k])+half[k]).toBeLessThanOrEqual(1.000001)
    for (let j = i+1; j <= count; j++) {
      const separate = half.some((r, k) => Math.abs(uRest[i*3+k]-uRest[j*3+k]) >= r+uExtent[j*3+k]-1e-6)
      expect(separate).toBe(true)
    }
  }
  expect(volume).toBeCloseTo(8 - 1.32**2 * 1.2, 5)
  const open = pose(0, 1, 0, 1, 16/9).uBody
  for (let i = 0; i < count; i++) {
    const offset = open.slice(i*4,i*4+3).map((v,k) => v-closed[i*4+k])
    expect(Math.hypot(...offset)).toBeGreaterThan(.15)
  }
  expect(pose(0,0,1,1,16/9).uBody).toEqual(closed)
})

test('Red Shift hinges upright clear of the core, with three staggered falls and the Mono lens', () => {
  const shift = tesseractPose(true), mono = tesseractPose()
  for (let i = 0; i <= 60; i++) {
    const t = i/4, open = i/60
    const { uBody: b, uSpin: s, uExtent: e, uView } = shift(t,open,i%2,2,16/9)
    expect(uView).toEqual(mono(t,open,i%2,2,16/9,true).uView)
    // Project each oriented box onto the vertical axis, including the
    // full footprint of the rotating wings throughout their swing.
    const radius = (j: number) => Math.abs(s[j*4+2])*e[j*3+1]
      + Math.abs(s[j*4+3])*(Math.abs(s[j*4])*e[j*3] + Math.abs(s[j*4+1])*e[j*3+2])
    for (const j of [0,1,12,13,14,15]) {
      expect(Math.abs(b[4*j+1]-b[65])).toBeGreaterThan(radius(j)+radius(16))
    }
    if (open === .3) {
      expect(b[5]).toBeLessThan(b[61])
      expect(b[61]).toBeLessThan(b[57])
      expect(s[59]).toBeCloseTo(0)
    }
    if (open === 1) {
      expect([s[3],s[51],s[55]]).toEqual([0,1,-1])
      expect(s[59]).toBeLessThan(0)
      expect(s[63]).toBeGreaterThan(0)
    }
  }
})

test.each([4/3,16/9])('the front rails clear the side posts before sliding out at aspect %f', aspect => {
  const pose = tesseractPose()
  for (let i = 0; i <= 50; i++) {
    const { uBody: b, uExtent: half, uSpin } = pose(i/10, i/50, i%2, 2, aspect)
    const c = uSpin[8], s = uSpin[9]
    // All ten sliding parts share the same local basis, irrespective of orbit.
    for (let j = 2; j < 12; j++) for (let k = j+1; k < 12; k++) {
      const x = b[4*j]-b[4*k], y = b[4*j+1]-b[4*k+1], z = b[4*j+2]-b[4*k+2]
      const clear = [c*x-s*z, y, s*x+c*z].some((d,a) => Math.abs(d) >= half[3*j+a]+half[3*k+a]-1e-6)
      expect(clear, 'step ' + i + ', parts ' + j + ' / ' + k).toBe(true)
    }
  }
})
