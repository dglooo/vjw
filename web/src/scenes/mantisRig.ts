// World Y up, Z towards the entrance. Each part is a sweep between two hard points.
// Pack one local frame per sweep, including taper and curvature, for both camera passes.
import { v3 } from 'twgl.js'
import type { Pose } from './mantisMotion'

type P = v3.Vec3
const { add, lerp, mulScalar: scale, normalize, cross, subtract } = v3
const { sin, cos } = Math
const FRONT = [0, 0, 1]
const panel = 0, cylinder = 1, lens = 2, knife = 3
const black = 0, steel = 1, silver = 2, brass = 3, sulphur = 4, optic = 5
const concrete = 6, safety = 7, copper = 8, lamp = 9, pipe = 10

export function armour(data: Float32Array, p: Pose, camera: P) {
  let count = 0
  function part(a: P, b: P, width: number, depth: number, metal = steel, shape = panel,
    taper = 1, bend = 0, facing: P = FRONT) {
    const d = subtract(b, a)
    const x = normalize(cross(d, facing))
    const z = normalize(cross(x, d))
    data.set([a[0], a[1], a[2], shape, d[0], d[1], d[2], metal,
      x[0]*width, x[1]*width, x[2]*width, taper,
      z[0]*depth, z[1]*depth, z[2]*depth, bend], count++ * 16)
  }
  function rod(a: P, b: P, r: number, metal = silver, taper = 1, bend = 0) {
    part(a, b, r, r, metal, cylinder, taper, bend, a[0] === b[0] && a[1] === b[1] ? [0, 1, 0] : FRONT)
  }
  function hinge(c: P, r: number, n: P = FRONT) {
    const axis = (t: number) => add(c, scale(n, r*t))
    rod(axis(-.91), axis(.91), r, black)
    rod(axis(.64), axis(.96), r*.9, silver)
    rod(axis(.94), axis(1), r*.71, black)
    rod(axis(.99), axis(1.06), r*.46, brass)
    rod(axis(1.05), axis(1.1), r*.28, black)
    for (let i = 0; i < 6; i++) {
      const a = i*Math.PI/3
      const bolt = [r*.77*cos(a),r*.77*sin(a),0]
      rod(add(axis(.95),bolt),add(axis(1.04),bolt),.078*r,black)
    }
  }
  function strut(a: P, b: P, r: number, taper = .52) {
    const at = (t: number) => lerp(a, b, t)
    rod(a, b, r*.64, black, taper)
    part(at(.04), at(.76), r, r*.84, steel, panel, taper)
    part(at(.1), at(.23), r*1.02, r*.91, black, panel, .93)
    part(at(.2), at(.24), r*.96, r*.89, brass)
    const offset = [0, 0, r*.69]
    rod(add(at(.16), offset), add(at(.58), offset), r*.26, steel)
    rod(add(at(.54), offset), at(.98), r*.17)
    rod(at(.75), at(.93), r*taper*.87, silver, .66)
  }

  // The side galleries project into the room. Their braces cut across the door light.
  for (const s of [-1, 1]) {
    for (const z of [-5.8,-1.62,2.56]) {
      const beam = (x: number, y: number, depth = 0) => [s*x,y,z+depth]
      part(beam(5.59,0),beam(5.59,6.2),.58,.67,concrete)
      part(beam(5.26,0),beam(5.26,1.49),.55,.79,safety,panel,.66)
      part(beam(5.09,1.37),beam(5.09,5.66),.092,.74,pipe)
      part(beam(5.61,4.25),beam(3.11,6.52),.36,.44,concrete)
      part(beam(5.61,4.65,.32),beam(3.11,6.92,.32),.164,.15,pipe)
      part(beam(5.12,2.24,.73),beam(5.12,3.79,.73),.042,.034,lamp)
      part(beam(4.85,.41,.77),beam(5.63,.41,.77),.023,.027,copper)
      part(beam(4.97,1.11,.77),beam(5.55,1.11,.77),.031,.027,copper)
      part(beam(5.9,6.53),beam(0,6.53),.31,.5,concrete)
      for (let i=0; i<3; i++) {
        const x=5.54+.22*i
        rod(beam(x,2.04,.78),beam(x,5.74,.78),.113-.013*i, pipe)
        rod(beam(x,2.43,.78),beam(x,2.49,.78),.132-.013*i, concrete)
      }
      for (let i=0; i<3; i++) {
        const x = 2.6+.26*i
        part(beam(x,6.64),beam(x,6.64,4.18),.023-.004*i,.02,pipe,cylinder,1,-1.25+.16*i,[1,0,0])
      }
    }
    for (let j=0; j<4; j++) {
      rod([s*(2.42+j*.51),6.17,-7.8],[s*(2.42+j*.51),6.17,8.6],.19-.021*j,pipe)
      rod([s*4.93,.19+j*.31,-7.8],[s*4.93,.19+j*.31,4.26],.124-j*.014,pipe)
    }
  }

  const { time: t, wind, lean, load, kick, bass, snare, swing, sweep, side } = p
  const sway = .35*sin(.53*t) - side*.31*lean
  const hip = [sway*.43, 1.27 + .1*bass - .17*kick - .23*lean, -.75 + .78*lean]
  const neck = [sway, 2.87 + .45*load - .16*kick + .11*sin(t) - 1.08*lean, 1.14 + 1.65*lean - .58*load]
  const point = (t: number) => lerp(hip, neck, t)
  const tail = add(hip, [-sway, .43 + .45*load, -3.8])
  rod(hip, neck, .26, black, .64)
  rod(hip, tail, .32, black, .38)
  for (let i = 0; i < 10; i++) {
    const u = i*.1
    const pulse = bass*(.5 + .5*sin(11*u-3*t))
    const r = .38 - .14*u + .095*pulse
    part(point(u), point(u+.087), r, r*.79, i%3 ? steel : silver, panel, .83)
    const a = lerp(hip, tail, u), b = lerp(hip, tail, u+.12)
    part(a, b, .41 + .22*sin(4*u), .53 + .11*pulse, steel, panel, .84)
    rod(a, lerp(a,b,.12), .395 + .12*sin(4*u), brass)
  }

  // The wedge and the two eye sockets follow one tilting skull.
  const head = add(neck, [0, .38, .54])
  const eye = normalize(subtract(camera, head))
  const right = normalize(cross([0, 1, 0], eye)), up = cross(eye, right)
  const tilt = .146*sin(.63*t) - side*.21*lean
  const h = (x: number, y: number, z: number) => add(head,
    add(add(scale(right, x*cos(tilt)-y*sin(tilt)), scale(up, y*cos(tilt)+x*sin(tilt))), scale(eye,z)))
  part(h(0, -.63, .22), h(0,.32,0), .17, .33, black, panel, 5, 0, eye)
  part(h(0, -.52, .37), h(0,.36,.19), .135, .29, steel, panel, 4.6, 0, eye)
  part(h(0, .36, .56), h(0,-.54,.76), .115, .124, silver, knife, .17, 0, eye)
  rod(neck, head, .27, steel)

  for (const s of [-1, 1]) {
    const skull = (x: number, y: number, z: number) => h(s*x,y,z)
    // Paired cheek louvres and brow plates surround the bevelled central keel.
    part(skull(.048,-.04,.556), skull(.24,.39,.407), .058,.09,steel,panel,2.61,0,eye)
    for (let j = 0; j < 3; j++) {
      const y = j*.081+.076
      part(skull(.060,y,.62), skull(.202+.061*j,y+.12,.51), .026,.032,silver,panel,.61,0,eye)
    }
    part(skull(.21,-.41,.49), skull(.86,-.07,.29), .122,.14,silver,knife,.25,.05*s,eye)
    const a = skull(.29,-.235,.37), b = skull(1.03,.305,.15)
    part(a, b, .239, .246, silver, lens, 1.39, 0, eye)
    part(add(a,scale(eye,.035)), add(b,scale(eye,.035)), .222, .258, black, lens, 1.38, 0, eye)
    part(skull(.32,-.209,.56), skull(.998,.277,.32), .152,.203,optic,lens,1.48,0,eye)
    part(skull(.12,-.036,.64), skull(1.076,.48,.38), .14,.144,steel,knife,.32,.044*s,eye)
    part(skull(.15,-.44,.48), skull(.31,.06,.5), .057,.115,steel,panel,2.2,0,eye)
    for (let j = 0; j < 4; j++) {
      const y = j*.072 - .35
      part(skull(.12,y,.627), skull(.22+.019*j,y+.061,.61), .02,.032,black,panel,1,0,eye)
    }
    part(skull(.26,-.29,.48), skull(.4 + .105*snare,-.56,.7), .154,.113,steel,panel,.73,0,eye)
    part(skull(.4+.105*snare,-.56,.7), skull(.063,-.79,.80), .124,.09,silver,knife,.02,-.09*s,eye)
    rod(skull(.105,-.47,.65), skull(.06,-.65,.68), .044, silver,.1)
    const root = skull(.28,.259,.28), tip = skull(1.31+.16*sin(wind*.46+s),1.19+.12*sin(.37*wind+s),.14)
    rod(root, tip, .033, silver, .23, -.24*s)
    rod(root, add(lerp(root,tip,.17),scale(right,-.085*s)), .056, black,.58)
    rod(tip, add(tip,scale(up,.052)), .018, sulphur,.3)
    // Two pairs of load-bearing limbs, feet fixed on the deck.
    for (const f of [-1, 1]) {
      const socket = add(hip,[s*.27,-.08,f*.42])
      const knee = [s*(f===1 ? 2.31 : 2.76), 1.94+.13*bass+.27*load-.22*kick, f*1.78-1.81+.4*lean]
      const heel = [s*(f===1 ? 3.39 : 3.94),.29,f*2.88-2.16]
      const toe = add(heel,[s*.19,-.29,f*.49])
      strut(socket,knee,.274)
      strut(knee,heel,.237,.41)
      hinge(knee,.238)
      hinge(heel,.106)
      part(heel,toe,.107,.091,silver,knife,.06,.07*s)
      part(heel,add(toe,[-.22*s,0,.1]),.074,.063,steel,knife,.15,.06*s)
    }

    const active = side === s
    const attack = active ? swing : 0
    const pull = active ? 0 : lean
    const raise = s * (.293*cos(.39*t) + .18*(1-lean))
    const shoulder = add(point(.72), [s*.29,0,.02])
    const elbow = [s*(1.66+.41*pull+.23*load),1.02+.37*load-.14*kick+.29*pull,1.23+.82*lean-.52*pull]
    const wrist = lerp([s*(2.45+.31*sin(.7*t+s)-.4*snare+.27*pull),
      2.96+raise+.57*load+.14*bass+.17*sin(.75*t+s)-.42*snare,1.95+.46*sin(.4*t+s)-1.08*pull],
      [s*(2.94-1.53*sweep),1.96-.38*sweep,3.27],attack)
    const claw = lerp([s*(1.08+.14*sin(t+s)-.22*load+.39*snare),
      1.20+raise*.72+.36*load-.49*snare-.19*kick,2.62+raise+.46*bass-.8*pull],
      [s*(2.51-2.97*sweep),0,4.77],attack)
    const arc = normalize(cross(subtract(claw,wrist), FRONT))
    const edge = (t: number) => add(lerp(wrist,claw,t), scale(arc, -s*.75*sin(Math.PI*t)))
    strut(shoulder,elbow,.281,.72)
    strut(elbow,wrist,.349,.81)
    for (let i = 0; i < 5; i++) {
      const base = lerp(elbow, wrist, .21+i*.115)
      part(add(base,[0,0,.08]),add(base,[-s*(.63-.04*i),.29,.22]),.109,.067,silver,knife,.012,.064*s)
    }
    hinge(shoulder,.229)
    hinge(elbow,.257)
    hinge(wrist,.342)
    part(wrist,claw,.448,.159,steel,knife,.041,-.75*s)
    for (let i = 0; i < 7; i++) {
      const q = i*.102+.08
      const a = edge(q)
      part(a, add(a,[-s*(.635-.32*q),.162,.05]),.115,.087,brass,knife,.04,-.068*s)
      const bolt = add(a,[0,0,.15*(1-q)])
      rod(bolt, add(bolt,[0,0,.065]), .043*(1-q), black)
    }
  }
  return count
}
