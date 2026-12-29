// ПОБЕГ. The two legs share one periodic curve. First contact is beat 0,
// toe-off at .47, maximum extension in flight, recovery past the loaded knee.
import type { Sync } from '../audio/sync'

const cycle = [
  // thigh, shin and shoe pitch in degrees, upper and lower arm in counterphase
  [36, -10, 0, -52, 21],
  [24, -26, 0, -20, 57],
  [6, -26, 10, 12, 91],
  [-21, -31, 35, 37, 132],
  [-43, -54, 76, 52, 131],
  [-53, -70, 104, 54, 135],
  [-46, -94, 122, 53, 134],
  [-24, -123, 145, 31, 122],
  [10, -134, 133, -12, 80],
  [43, -118, 109, -50, 24],
  [68, -85, 61, -85, -15],
  [83, -37, 25, -113, -38],
  [85, 8, 2, -113, -48],
  [76, 23, -6, -109, -43],
  [54, 18, -9, -94, -11],
  [43, 4, -2, -68, 5],
]

function stride(beat: number) {
  const t = beat * 8, i = Math.floor(t), s = t - i
  const at = (n: number) => cycle[((i + n) % 16 + 16) % 16]
  return at(0).map((b, j) => {
    const a = at(-1)[j], c = at(1)[j], d = at(2)[j]
    return (b + .5*s*(c-a + s*(2*a-5*b+4*c-d + s*(3*(b-c)+d-a)))) * Math.PI/180
  })
}

// Slew toward the nearest landing instead of jumping on grid acquisition or a seek.
export function stepBeat(beat: number, dt: number, sync: Sync) {
  const pace = sync.bpm > 0 ? Math.min(3.6, Math.max(1.45, sync.bpm / 60)) : 1.64
  const next = beat + dt * pace
  const delta = sync.beat - next
  return next + (delta - Math.round(delta)) * (1 - Math.exp(-dt*3.4)) * sync.confidence
}

type Point = [number, number]
function end([x, y]: Point, angle: number, length: number): Point {
  return [x + Math.sin(angle) * length, y + Math.cos(angle) * length]
}

const hipHeight = (beat: number) => 614 + 25*Math.cos(2*Math.PI*(beat-.16))

// Roll the shoe over its ball on push-off. Solve both bones against that
// point during stance, then ease out to the free swing before toe-off.
export function limb(beat: number) {
  const [a,b,shoe,upper,arm] = stride(beat)
  let thigh = a, shin = b
  const hip: Point = [900, hipHeight(beat)]
  const t = beat - 2*Math.floor((beat+.1)/2)
  if (t < .5) {
    const x = 274-1240*t - 112*Math.cos(shoe) + 50*Math.sin(shoe)
    const y = 1328-hip[1] - 112*Math.sin(shoe) - 50*Math.cos(shoe)
    const d = Math.hypot(x,y)
    const sweep = Math.atan2(x,y)
    const u = Math.min(1, (t+.1)*10, (.5-t)/.15)
    const lock = u*u*(3-2*u)
    const angle = (a: number,b: number) => Math.acos(Math.min(1,(a*a+d*d-b*b)/(2*a*d)))
    thigh += lock*(sweep + angle(371,343) - thigh)
    shin += lock*(sweep - angle(343,371) - shin)
  }
  const knee = end(hip,thigh,371), ankle = end(knee,shin,343)
  const toe: Point = [ankle[0]+112*Math.cos(shoe)-50*Math.sin(shoe), ankle[1]+112*Math.sin(shoe)+50*Math.cos(shoe)]
  return { hip, thigh, shin, shoe, upper, arm, knee, ankle, toe }
}

// The shadow is projected into a fixed 1800 × 1000 rectangle in the canopy.
// Draw anatomy in local bone space so feet and fists stay attached through swing.
export function runner() {
  const ctx = new OffscreenCanvas(900, 500).getContext('2d', { alpha: false })!
  const thigh = new Path2D('M-92 0 Q-116 45 -65 202 L-48 346 Q-32 411 39 389 Q60 378 60 312 Q96 166 89 101 C115 -51 73 -87 -19 -86 Q-72 -83 -92 0')
  const calf = new Path2D('M-41 -22 Q-32 -70 30 -42 Q64 -21 48 57 Q78 126 44 200 L26 340 Q-5 382 -25 348 L-39 211 Q-53 135 -41 -22')
  const foot = new Path2D('M-41 -14 Q-11 -38 25 -23 L71 -5 Q95 4 119 -1 Q151 0 147 30 Q131 57 57 54 L-40 54 Q-57 38 -41 -14')
  const upper = new Path2D('M-55 0 C-60 -111 107 -91 67 24 Q55 68 57 119 L35 240 Q16 294 -38 256 Q-52 244 -53 100 Z')
  const arm = new Path2D('M-38 10 Q-46 -44 14 -38 Q50 -36 48 44 Q44 98 25 169 L41 195 Q47 210 39 224 Q40 237 24 243 L14 257 Q8 263 -2 259 L-28 249 Q-44 241 -37 222 Q-42 208 -25 180 Q-53 59 -38 10')
  const torso = new Path2D('M-91 -10 Q-30 -109 24 -198 L112 -317 Q188 -431 245 -417 Q299 -401 350 -445 L402 -373 L337 -332 Q346 -256 275 -208 Q198 -149 160 -58 Q131 17 68 59 Q-75 151 -91 -10')
  const head = new Path2D('M340 -413 Q315 -435 328 -479 L303 -466 L330 -502 L309 -497 L339 -521 L319 -522 Q354 -551 382 -552 L372 -559 L413 -551 L404 -563 Q456 -561 475 -540 L470 -551 Q514 -519 483 -494 L489 -460 L482 -451 L503 -422 Q505 -414 485 -411 L483 -401 L474 -397 Q484 -393 474 -386 L470 -374 Q465 -363 450 -366 L416 -374 L378 -383 Z')
  function draw(path: Path2D, [x,y]: Point, rotation = 0) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(rotation)
    ctx.fill(path)
    ctx.restore()
  }
  return (beat: number, punch: number) => {
    const left = limb(beat), right = limb(beat+1)
    const { hip } = left
    const pitch = .023*Math.sin(2*Math.PI*beat)+.022*punch
    const shoulder = end(hip,2.528-pitch,410)
    ctx.resetTransform()
    ctx.fillStyle = '#000'
    ctx.fillRect(0,0,900,500)
    ctx.translate(0,7)
    ctx.scale(.5,.35)
    ctx.fillStyle = '#fff'
    draw(torso, hip, pitch)
    draw(head, hip, pitch)
    for (const leg of [left,right]) {
      draw(thigh,hip,-leg.thigh)
      draw(calf,leg.knee,-leg.shin)
      draw(foot,leg.ankle,leg.shoe)
      draw(upper,shoulder,-leg.upper)
      draw(arm,end(shoulder,leg.upper,237),-leg.arm)
    }
    const toe = left.toe[1] > right.toe[1] ? left.toe : right.toe
    return { canvas: ctx.canvas, toe: [(toe[0]-900)/1000, .014+toe[1]*.0007] }
  }
}
