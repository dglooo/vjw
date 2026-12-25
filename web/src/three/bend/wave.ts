import { Matrix4 } from 'three'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { smooth } from '../../scenes/flight'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const { abs, cos, sin, max, min, PI } = Math

// Five bodies followed by the eight crowns. On a cut, unwind only the part
// of the wave that has reached each root. A fresh D can catch it on the way up.
export function ripple() {
  const amount = new Float32Array(13), start = amount.slice()
  let previous = 0, fall = false, age = 0, beat = 0, last = 0
  return (clock: number, open: number, bpm: number, interval: number, release = false) => {
    const dt = max(0,clock-last)*min(240,max(60,bpm || 150))/60
    last = clock
    beat += dt
    if (open <= 0) {
      amount.fill(0)
      age = 0
    } else if (open < previous || (release && open === previous)) {
      fall = true
      for (let i=0; i<amount.length; i++) amount[i] *= open/previous
    } else {
      if (fall || previous <= 0) {
        start.set(amount)
        fall = false
        age = 0
      }
      age += dt
      for (let i=0; i<amount.length; i++) {
        const tree = i>=5
        const delay = interval*(tree ? 2 + (i-5)*.19 : i*.415)
        const t = smooth((age-delay)/(tree ? 2.72 : 2.12))
        amount[i] = start[i]+(open-start[i])*t
      }
    }
    previous = open
    return { amount, beat }
  }
}

export const stride = .304, incline = .127
export function solo(i: number) {
  const bones = Array.from({length: 19}, () => new Matrix4())
  const joint = new Matrix4()
  function set(j: number, angle: number, x: number, y: number, h: number, px = 0, dz = 0) {
    bones[j].makeRotationZ(angle).setPosition(x,y,dz)
      .multiply(joint.makeTranslation(-px,-h,0))
  }
  function update(p: Pose, beat: number, bow: number, stroke: number, snare: number) {
    const phase = beat*PI*.25 - i*.94
    const wind = .61*p.uFlow + i*2.4
    const bass = p.uPressure*stroke
    const hats = p.uFlutter*stroke
    let kick = 0
    for (const t of p.uStrokes) {
      const age = (t-.016*i)*17
      kick = max(kick,age*Math.exp(1-age)*stroke)
    }
    // Feet stay on the hill. The planted rear leg carries the first tilt.
    const pulse = sin(phase*2-.75)
    const hipX = .018*sin(wind) + .034*sin(phase) + .097*bow + .016*bass
    const hipY = .897 - .012*bow - .017*bass - .048*kick - .012*pulse
    for (let k=0; k<2; k++) {
      const foot = (2*k-1)*stride, h = .088+incline*foot
      const dx = hipX-foot, dy = hipY-h, d = Math.hypot(dx,dy)
      const knee = Math.sqrt(max(.0001,.452**2-.25*d*d))*(k ? .49 : .66)
      const x = (foot+hipX)*.5 + dy/d*knee
      const y = (h+hipY)*.5 - dx/d*knee
      set(14+k*2,Math.atan2(foot-x,y-h),foot,h,h,foot)
      set(15+k*2,Math.atan2(x-hipX,hipY-y),hipX,hipY,.94,foot)
    }

    // Distribute extension along the lumbar, thoracic and cervical spine.
    // The neighbouring dancers breathe at different offsets through a long hold.
    const depth = bow*[1,1.19,.743,1.052,.603][i]
    let x = hipX, y = hipY
    for (let j=0; j<=7; j++) {
      const t = j/7, h = .94 + min(6,j)*.09 + (j===7 ? .065 : 0)
      const swing = sin(phase-.93*t)
      const idle = .043*sin(wind-.84*t)+.066*swing+.054*bass
      const lift = depth*(.988+.103*swing+.038*sin(phase*2-t))
      const bend = j===7 ? 1.843 : j===6 ? 1.63 : .086+.278*j
      const curl = (.066 + .14*t + .11*kick + .036*bass)*(1-min(1,depth))
      const angle = bend*lift+idle-curl + kick*.085*depth
      set(j,angle,x,y,h)
      x -= sin(angle)*(j===6 ? .098 : .09)
      y += cos(angle)*(j===6 ? .098 : .09)
    }
    // Shoulder → elbow → wrist. The near arm sweeps across the skirt,
    // the other falls away from the head. Inertia trails through the hand.
    for (let k=0; k<2; k++) {
      const s = 2*k-1, j = 8+k*3
      const side = sin(phase-.7+s*.93)
      const motion = .086*side+.074*sin(phase*2-.68)+s*.115*snare*stroke
      const swing = .054*cos(i*2.49+s)
      const front = Math.min(1,bow)
      const wide = s*(.677+swing) + front*(s>0 ? -.095 : .694) + motion
      const trail = s*(.428-swing) + front*(s>0 ? .213 : .241) + motion
        + .061*bass+.088*sin(phase*2-1.4)
      // At the apex let the rear arm fall into the gap beside the hair.
      // Extend the other elbow across the hip and relax the hand last.
      const peak = smooth((front-.5)/.5)*(i===0 ? 1 : .73)
      const reach = s>0 ? 1.063+.115*side : -.039+.035*side
      const elbow = s>0 ? 1.016+.115*sin(phase-.83) : -.341+.06*sin(phase-1.17)
      const a = wide + (reach-wide)*peak
      const b = trail + (elbow-trail)*peak
      const loose = s>0 ? .375+.14*sin(phase-1.42) : -.328+.14*side
      const c = b-.29+(loose-b+.29)*peak-.109*kick + hats*.253*cos(phase*12)
      const m = bones[5].elements
      const ox = s*.048
      const sx = m[12]+m[0]*ox+m[4]*1.435
      const sy = m[13]+m[1]*ox+m[5]*1.435
      const dz = s*(.019+.02*abs(side)+.016*bow)
      const ex = sx+.31*sin(a), ey = sy-.31*cos(a)
      const wx = ex+.259*sin(b), wy = ey-.259*cos(b)
      set(j,a,sx,sy,1.435,0,dz)
      set(j+1,b,ex,ey,1.125,0,dz)
      set(j+2,c,wx,wy,.866,0,dz)
    }
  }
  return { bones, update }
}
