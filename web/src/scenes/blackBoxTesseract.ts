import { smooth } from './flight'

// Half extents and rest centres in the closed shell's local axes.
// Two square lids, four facing sliders, two corner posts, four rear
// uprights. The cavity is 1.32 × 1.20 × 1.32, clear of the 1.09 core.
const extent = Float32Array.of(
  1,.20,1, 1,.20,1,
  .17,.26,.66, .83,.26,.17, .17,.34,.66, .83,.34,.17,
  .17,.60,.17, .17,.60,.17,
  .33,.60,.17, .17,.60,.33, .33,.60,.17, .17,.60,.50,
  .545,.545,.545,
)
const rest = Float32Array.of(
  0,.80,0, 0,-.80,0,
  -.83,.34,0, -.17,.34,.83, -.83,-.26,0, -.17,-.26,.83,
  -.83,0,-.83, .83,0,.83,
  -.33,0,-.83, .83,0,.33, .33,0,-.83, .83,0,-.50,
  0,0,0,
)

export function tesseractPose() {
  const body = new Float32Array(13*4), spin = new Float32Array(13*4)
  function box(i: number, x: number, y: number, z: number, yaw: number, roll = 0) {
    body.set([x,y,z,extent[i*3+1]],4*i)
    spin.set([Math.cos(yaw),Math.sin(yaw),Math.cos(roll),Math.sin(roll)],4*i)
  }
  return (t: number, open: number, bass: number, orbit: number, aspect: number, mono = false) => {
    const sway = orbit*Math.sin(.52*t), hover = .022*Math.sin(1.3*t)
    const yaw = Math.PI/4 + .23*sway*(1-.87*open)
    const lift = (1-open)*hover, push = open*bass
    const c = Math.cos(yaw), s = Math.sin(yaw)
    function slide(i: number, x: number, y: number, z: number) {
      x += rest[3*i]
      z += rest[3*i+2]
      box(i,c*x+s*z,rest[3*i+1]+lift+y,c*z-s*x,yaw)
    }
    // The lids move on opposing depth rails. The front slides withdraw
    // perpendicular to the faces before running past the corner posts.
    box(0,.04*open,.80+lift+.175*open+.033*push,-.825*open,yaw,.018*open)
    box(1,0,-.80+lift-.22*open-.021*push,1.03*open,yaw-.25*open,.062*open)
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
    box(12,.018*open,.46*hover,.022*push,yaw+.162*open*sway,.028*open*Math.sin(.72*t))
    const pitch = .131 + .115*open + .021*Math.sin(.43*t)
    // Mono leaves the closed shot intact. A shorter push and wider lens
    // keep the front sliders in view and frame the open core at 80% scale.
    const pull = mono ? open : 0
    return {
      uBody: body, uSpin: spin, uExtent: extent, uRest: rest,
      uView: [5.3-1.35*open+.35*pull,(1.705+.415*open)*(1-.13*pull),Math.sin(pitch),Math.cos(pitch)],
    }
  }
}
