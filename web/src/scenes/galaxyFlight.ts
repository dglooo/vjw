import { firstLightBind, smooth } from './flight'

const { buoyancy, swell, spray, fold, soar } = firstLightBind
export const galaxyBind = {
  bass: { ...buoyancy, attack: .014, release: .16 }, kick: swell, hats: spray, build: fold, drop: soar,
}
const unit = (x: number) => Math.min(1, Math.max(0, x))

// Travel is measured in world units. Integrate locally so a seek or tempo correction
// can't jump the camera. Both the star volume and the sheets repeat at 64 units.
export function galaxyFlight() {
  let age = 20, armed = 0, dropping = false, clock = 0, travel = 0, wave = 0, roll = 0
  let pressure = 0
  let confirmed = false, kicking = false, repeated = false, kickGap = 20
  const pose = {
    trigger: '', travel, wave, roll, clock, pressure, surge: 0, load: 0, speed: 0,
    trail: 0, lens: 0, x: 0, y: 0, aimX: 0, aimY: 0,
  }
  return (dt: number, bpm: number, bass: number, kick: number, hats: number, build: number, drop: number, camera: number, elapsed = dt) => {
    if (elapsed < 0 || elapsed > .5) {
      age = kickGap = 20
      armed = pressure = 0
      confirmed = repeated = false
      dropping = drop > .25
      kicking = kick > .45
    }
    dt = Math.min(.08, Math.max(0, dt))
    elapsed = Math.min(.08, Math.max(0, elapsed))
    const tempo = Math.min(200, Math.max(100, bpm || 174))
    const beats = elapsed * tempo / 60
    bass = unit(bass)
    kick = unit(kick)
    camera = unit(camera)
    clock += dt
    age += beats
    armed = build > .025 && bass < .32 ? 2 : Math.max(0, armed - elapsed)
    const edge = drop > .25 && !dropping
    dropping = drop > .25
    const returning = armed > 0 && bass > .84
    if (returning || edge) armed = 0
    pose.trigger = age > 5 && (returning || edge) ? edge ? 'drop' : 'bass return' : ''
    // A drop inside the bass launch guard confirms the same flight.
    confirmed = edge || (confirmed && age <= 5)
    if (pose.trigger) {
      age = 0
      kickGap = 20
      repeated = false
    }

    // Count fresh attacks on the bound kick envelope, never a held level.
    kickGap += beats
    if (!kicking && kick > .45 && bass > .4) {
      repeated = kickGap <= 6
      kickGap = 0
    }
    kicking = kick > (kicking ? .3 : .45)
    // Coast through fills. Ease back to the crest if the groove resumes mid-glide.
    if (confirmed && repeated && kickGap <= 4 && age > 2.6) {
      age = Math.max(2.6, age - 2 * beats)
    }
    const surge = smooth(age / .48) * (1 - smooth((age - 2.6) / 7.2))
    const load = unit(3 * build) * (1 - surge)
    const speed = .83 - .47 * load + .74 * bass + .89 * kick + 3.8 * surge
    travel = (travel + dt * speed) % 64
    pressure += (bass - pressure) * (1 - Math.exp(-elapsed * 12))
    wave += dt * tempo / 60 * (1.38 + 1.85 * pressure)
    roll += dt * (.16 + .46 * surge + .24 * Math.cos(clock * .61))
    pose.roll = camera * (.48 * Math.sin(roll) + .19 * Math.sin(.72 * clock))
    pose.x = camera * .11 * Math.sin(.57 * clock)
    pose.y = camera * .074 * Math.sin(.87 * clock)
    pose.aimX = camera * .048 * Math.sin(.63 * clock)
    pose.aimY = .106 + camera * .027 * Math.sin(.69 * clock)
    pose.trail = .22 + .37 * unit(hats) + .24 * kick + .76 * surge
    pose.lens = .72 + .09 * load - .11 * surge - .034 * kick
    pose.surge = surge
    pose.load = load
    pose.speed = speed
    pose.travel = travel
    pose.wave = wave
    pose.clock = clock
    pose.pressure = pressure
    return pose
  }
}
