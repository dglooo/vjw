// One Euro filter: Casiez, Roussel, Vogel, "1€ Filter", CHI 2012, pp. 2527-2530 (https://gery.casiez.net/1euro/,
// DOI 10.1145/2207676.2208639). Written from the paper's formula (research_camera_point_tracking §4): a low-pass whose
// cutoff is fcmin + β·|ẋ|, ẋ itself low-passed at dcutoff. dt in s; a dt ≤ 0 returns the last value.
const alpha = (dt: number, fc: number) => {
  const r = 2 * Math.PI * fc * dt
  return r / (r + 1)
}

export function euro(fcmin = 1, beta = 0, dcutoff = 1) {
  let x = NaN
  let dx = 0
  return (v: number, dt: number) => {
    if (Number.isNaN(x)) return (x = v)
    if (!(dt > 0)) return x
    dx += alpha(dt, dcutoff) * ((v - x) / dt - dx)
    x += alpha(dt, fcmin + beta * Math.abs(dx)) * (v - x)
    return x
  }
}
