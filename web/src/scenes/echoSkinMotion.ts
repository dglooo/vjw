import { firstLightBind, smooth } from './flight'

const { buoyancy, flutter, soar } = firstLightBind
export const echoSkinBind = {
  bass: { ...buoyancy, attack: .025, release: .16 },
  snare: { ...flutter, attack: 0, release: .23 },
  drop: soar,
}

const clamp = (x: number) => Math.max(-1, Math.min(1, x))
// Inter-iris space removes camera resolution, distance and head roll from the measurements.
export function facePose(p: Float32Array, aspect: number, mirror: boolean, jaw: number) {
  const dx = (p[473 * 3] - p[468 * 3]) * aspect, dy = p[473 * 3 + 1] - p[468 * 3 + 1]
  const x = (p[473 * 3] + p[468 * 3]) / 2, y = (p[473 * 3 + 1] + p[468 * 3 + 1]) / 2
  const span = Math.max(.02, Math.hypot(dx, dy)), sign = mirror ? -1 : 1
  const along = (i: number) => ((p[i*3] - x) * aspect * dx + (p[i*3+1] - y) * dy) / (span*span)
  const down = (i: number) => ((p[i*3+1] - y) * dx - (p[i*3] - x) * aspect * dy) / (span*span)
  return {
    crop: [x, y, dx / aspect, dy],
    pose: [
      sign * clamp(along(1) * 2.2), clamp((.49 - down(1)) * 3 - sign * dy / span),
      clamp(jaw * 1.6), clamp((down(152) - 1.45) * 2.4),
      clamp((along(291) - along(61) - .74) * 3), clamp((down(145) - down(159) - .11) * 9),
      sign * clamp((x - .5) * 3), clamp((.44 - y) * 3),
    ],
  }
}

// The ring stores only pose coefficients, sampled at ≤100 Hz. At the 60 BPM
// floor it still spans two beats. Integrating tempo keeps the echo continuous.
export function echoMotion() {
  const ring: { beat: number, pose: number[] }[] = []
  let last = -Infinity, source: string | null, sampled = -Infinity, i = 0, beat = 0
  let travel = 0, age = 99, progress = 99, high = false, swap = false
  return (time: number, bpm: number, drop: number, input: string | null, tracking?: number[], follow = 0, pace = 1, fxTime = time,
    muscles?: readonly number[]) => {
    if (input !== source || time < last || time - last > .5) {
      source = input
      last = time
      ring.length = i = beat = 0
      sampled = -Infinity
      progress = age = 99
      travel = 0
      high = swap = false
    }
    const dt = time - last
    last = time
    const beats = dt * Math.min(240, Math.max(60, bpm || 150)) / 60
    beat += beats
    age += beats
    progress += beats * pace
    if (drop >= .5 && !high && age > 6) {
      progress = age = 0
      swap = !swap
    }
    high = drop >= .5
    const sin = Math.sin
    const live = [.65 * sin(.94*fxTime), .55 * sin(1.33*fxTime), .1 + .09 * sin(2.4*fxTime), 0, 0, 0,
      .32 * sin(.71*fxTime), .42 * sin(.87*fxTime)]
    const prev = ring[(i + 255) % 256]
    const k = prev ? 1 - Math.exp(-dt * 18) : 1
    if (tracking && follow > 0) {
      for (let j = 0; j < live.length; j++) {
        const target = live[j] + follow * (tracking[j] - live[j])
        live[j] = prev ? prev.pose[j] + k * (target - prev.pose[j]) : target
      }
    }
    // Alter Ego appends its independent expression to the same timed sample.
    if (muscles) for (const value of muscles) {
      const before = prev?.pose[live.length] ?? value
      live.push(before + k * (value - before))
    }
    if (time - sampled >= .01) {
      ring[i] = { beat, pose: live }
      i = (i + 1) % 256
      sampled = time
    }
    let a = i, b = i
    for (let j = 0; j < ring.length; j++) {
      b = a
      a = (a + 255) % 256
      if (ring[a].beat <= beat - 2) break
    }
    const echo = ring[a].pose.slice()
    if (ring[a].beat < beat - 2 && a !== b) {
      const k = (beat - 2 - ring[a].beat) / (ring[b].beat - ring[a].beat)
      for (let j = 0; j < echo.length; j++) echo[j] += k * (ring[b].pose[j] - echo[j])
    }
    // Do not play the first camera expression on both faces during warmup.
    if (muscles && beat < 2) echo.fill(0, 8)
    const exchange = smooth((Math.max(progress, age - 3) - .5) / 2.5)
    const surge = smooth(age / .65) * (1 - smooth((age - 2) / 2))
    travel = (travel + dt*pace*(.26 + .43*surge)) % 1
    return { live, echo, swap: swap ? exchange : 1 - exchange, surge, travel }
  }
}
