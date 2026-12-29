// A mass on a damped suspension. The expelled liquid peaks later than the diaphragm.
export function stroke(ages: Float32Array, sub: number, force: number) {
  let push = 0, jet = 0
  for (const t of ages) {
    if (t >= 1) continue
    push += Math.exp(-11 * t) * Math.cos(33 * t - .38)
    jet += 26 * t * Math.exp(-10 * t)
  }
  return {
    cone: .094 * Math.tanh(force * (.98 * push + .49 * sub)),
    plume: Math.min(1.35, force * (jet + .36 * sub)),
  }
}
