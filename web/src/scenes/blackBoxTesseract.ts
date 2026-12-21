import { smooth } from './flight'
import type { MusicFrame } from './musicTail'

// The drum source jumps on a real hit and then decays. Follow its rising
// edge even while the shell is shut, so opening can't spend a stale kick.
export function keyStroke() {
  let last = NaN, previous = 0, age = Infinity, start = 0
  return (open: number, { now, dt, kick, silent }: MusicFrame) => {
    const elapsed = now-last
    const hit = !silent && kick > .42 && kick-previous > .2
    last = now
    previous = kick
    if (!(elapsed >= 0 && elapsed <= .5) || open <= .9) {
      age = Infinity
      return 0
    }
    age += elapsed || dt
    const stroke = (start+(1-start)*smooth(age/.052)) * (1-smooth((age-.082)/.158))
    if (hit && elapsed > 0 && open >= .999 && age > .1) {
      start = stroke
      age = 0
    }
    return stroke*smooth((open-.9)/.099)
  }
}

// The bass binding already follows the low band. Track its slower bed
// so even a dense groove can widen and relax the red cut continuously.
export function redCutWidth() {
  let bed = 0, width = 1
  return (bass: number, dt: number) => {
    bed += (bass-bed)*(1-Math.exp(-dt/.32))
    const target = 1 + 1.8*smooth(.64*bass + 4*(bass-bed))
    width += (target-width)*(1-Math.exp(-dt/.065))
    return width
  }
}

// Half extents and rest centres in the closed shell's local axes.
// Two square lids, four facing sliders, two corner posts, four rear
// uprights. The cavity is 1.32 × 1.20 × 1.32, clear of the 1.09 core.
const shellExtent = Float32Array.of(
  1,.20,1, 1,.20,1,
  .17,.26,.66, .83,.26,.17, .17,.34,.66, .83,.34,.17,
  .17,.60,.17, .17,.60,.17,
  .33,.60,.17, .17,.60,.33, .33,.60,.17, .17,.60,.50,
  .545,.545,.545,
)
const shellRest = Float32Array.of(
  0,.80,0, 0,-.80,0,
  -.83,.34,0, -.17,.34,.83, -.83,-.26,0, -.17,-.26,.83,
  -.83,0,-.83, .83,0,.83,
  -.33,0,-.83, .83,0,.33, .33,0,-.83, .83,0,-.50,
  0,0,0,
)

// Red Shift cuts each lid along two perpendicular planes. The front
// corner stays at 0/1. The two pairs of wings follow the ten side rails.
const splitExtent = Float32Array.of(
  .68,.20,.68, .68,.20,.68,
  ...shellExtent.subarray(6,-3),
  1,.20,.32, .32,.20,.68, 1,.20,.32, .32,.20,.68,
  ...shellExtent.subarray(-3),
)
const splitRest = Float32Array.of(
  -.32,.80,.32, -.32,-.80,.32,
  ...shellRest.subarray(6,-3),
  0,.80,-.68, .68,.80,.32, 0,-.80,-.68, .68,-.80,.32,
  0,0,0,
)

// Two square keys per end. The opposing rows share a .199 gap, with
// the longer stroke on opposite diagonals. All positions are rail-local.
const keyHalf = Float32Array.of(.058,.058,.019)
function positionKeys(keys: Float32Array, stroke: number) {
  for (let k = 0; k < 8; k++) {
    const rail = 2 + (k >> 1), left = rail % 2 === 0, upper = rail < 4
    const inner = k % 2 === 1
    const travel = inner === upper ? .114*stroke : .056*stroke*stroke
    const across = inner ? .096 : -.046
    const end = splitExtent[3*rail + (left ? 2 : 0)] - keyHalf[2] - .002
    keys[3*k] = left ? across : -end
    keys[3*k+1] = (upper ? -1 : 1)*(splitExtent[3*rail+1]-keyHalf[1]+travel)
    keys[3*k+2] = left ? end : -across
  }
}

export function tesseractPose(split = false) {
  const extent = split ? splitExtent : shellExtent, rest = split ? splitRest : shellRest
  const core = split ? 16 : 12
  const body = new Float32Array((core+1)*4), spin = new Float32Array((core+1)*4)
  const keys = split ? new Float32Array(8*3) : undefined
  function box(i: number, x: number, y: number, z: number, yaw: number, roll = 0) {
    body.set([x,y,z,extent[i*3+1]],4*i)
    spin.set([Math.cos(yaw),Math.sin(yaw),Math.cos(roll),Math.sin(roll)],4*i)
  }
  return (t: number, open: number, bass: number, orbit: number, aspect: number, mono = false, stroke = 0) => {
    const sway = orbit*Math.sin(.52*t), hover = .022*Math.sin(1.3*t)
    const yaw = Math.PI/4 + .23*sway*(1-.87*open)
    const lift = (1-open)*hover, push = open*bass
    const c = Math.cos(yaw), s = Math.sin(yaw)
    function slide(i: number, x: number, y: number, z: number, roll = 0) {
      x += rest[3*i]
      z += rest[3*i+2]
      box(i,c*x+s*z,rest[3*i+1]+lift+y,c*z-s*x,yaw,roll)
    }
    // The lids move on opposing depth rails. The front slides withdraw
    // perpendicular to the faces before running past the corner posts.
    if (!split) {
      box(0,.04*open,.80+lift+.175*open+.033*push,-.825*open,yaw,.018*open)
      box(1,0,-.80+lift-.22*open-.021*push,1.03*open,yaw-.25*open,.062*open)
    } else {
      // The wings first pull clear. Raise their centres by the rotating
      // half-height so each lower corner swings above the sliding wall.
      const height = (i: number, angle: number) => .20*(Math.cos(angle)-1)
        + (c*extent[3*i]+s*extent[3*i+2])*Math.abs(Math.sin(angle))
      const out = .4*open + .6*smooth(open/.75)
      const left = Math.PI/2*smooth((open-.08)/.74), right = -Math.PI/2*smooth((open-.21)/.79)
      const up = .142*open + .039*push
      const back = .66*out
      slide(0,back*s,.166*open+.025*push,-back*c)
      slide(12,0,up+height(12,left),-1.12*out,left)
      slide(13,.92*out,up+height(13,right),0,right)

      // Three different release points on the same reversible stroke.
      // Squared travel gives the loose sections weight before they brake.
      const fall = (start: number) => (Math.max(0,open-start)/(1-start))**2
      const down = .10*open + .019*push
      const l = fall(.38), r = fall(.19)
      slide(1,-.77*open,-down-.24*fall(0),.77*open)
      slide(14,-1.28*open,-down-.075*l-height(14,.087*l),.10*open,-.087*l)
      slide(15,.12*open,-down-.159*r-height(15,.109*r),1.04*open,.109*r)
    }
    const clear = smooth(open/.71)
    const withdraw = .75*clear + .024*push
    const rail = smooth((open-.26)/.74)
    const spread = (.215+.152*smooth((aspect-1.25)/.53))*rail
    slide(2,-withdraw,.107*open,-spread)
    slide(3,spread+.34*rail,.107*open,withdraw)
    slide(4,-withdraw,-.092*open,-spread-.045*rail)
    slide(5,spread+.385*rail,-.092*open,withdraw)
    slide(6,-.04*open,0,-.245*open)
    slide(7,.245*open,0,.04*open)
    slide(8,0,.035*open,-.48*open)
    slide(9,.48*open,.035*open,0)
    slide(10,.045*open,-.04*open,-.83*open)
    slide(11,.83*open,-.04*open,-.045*open)
    box(core,.018*open,.46*hover,.022*push,yaw+.162*open*sway,.028*open*Math.sin(.72*t))
    const pitch = .131 + .115*open + .021*Math.sin(.43*t)
    // Leave the closed shot intact. A shorter push and wider lens
    // keep the front sliders in view and frame the open core at 80% scale.
    const pull = mono || split ? open : 0
    if (keys) positionKeys(keys,stroke)
    return {
      uBody: body, uSpin: spin, uExtent: extent, uRest: rest,
      uKeys: keys, uKeyHalf: keyHalf,
      uView: [5.3-1.35*open+.35*pull,(1.705+.415*open)*(1-.13*pull),Math.sin(pitch),Math.cos(pitch)],
    }
  }
}
