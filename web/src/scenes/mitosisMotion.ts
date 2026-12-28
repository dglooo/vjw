import type { Density } from './density'

export function mitosisMotion() {
  let flow = 0, stream = 0, kick = 0, snare = 0, hats = 0, split = 0
  return (v: Density, dt: number, rate: number, intensity: number) => {
    const t = Math.min(.1, dt) * rate
    if (v.reset) flow = stream = kick = snare = hats = split = 0
    const drive = (x: number) => Math.min(1, x * intensity)
    const sub = drive(v.sub), reese = drive(v.reese), mid = drive(v.mid), crowd = drive(v.density)
    const punch = drive(v.kick)
    kick += (punch - kick) * (1 - Math.exp(-t * (punch > kick ? 32 : 8)))
    hats = Math.max(drive(v.hats), hats * Math.exp(-t * 7))
    // Keep the impulse long enough to pull the two walls clear. They heal more slowly.
    snare = Math.max(drive(v.snare), snare * Math.exp(-t * 5.2))
    const pull = Math.min(1, 2.7 * snare)
    split += (pull - split) * (1 - Math.exp(-t * (pull > split ? 19 : 5)))
    flow += t * (.32 + .95 * crowd + .87 * reese + .65 * kick)
    stream += t * (.09 + .87 * reese + .38 * mid + .26 * crowd)
    const angle = .345 + .05 * Math.sin(flow * .83) + .095 * mid - .064 * reese
    return {
      uAxis: [Math.cos(angle), Math.sin(angle)],
      uOrigin: [19 + 16 * Math.sin(flow), 7 + 11 * Math.sin(.64 * flow) + 18 * (sub - mid)],
      uCores: [-141 - 84 * split - 30 * sub + 31 * kick, 117 + 71 * split + 33 * reese - 16 * kick],
      uGap: -19 + 60 * split * split + 7 * crowd,
      uFlow: flow, uStream: stream, uSub: sub, uMid: mid, uReese: reese, uCrowd: crowd,
      uKick: kick, uHats: hats,
    }
  }
}
