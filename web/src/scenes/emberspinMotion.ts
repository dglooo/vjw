import type { tensionMotion } from './tensionMotion'

type Beat = Pick<ReturnType<ReturnType<typeof tensionMotion>>, 'uOpen' | 'uClock' | 'uWave' | 'uBass'>
const { PI, cos, sin, exp } = Math
const tau = 2 * PI

// Coordinates on the 1672 × 941 focal plane, depth towards the audience.
// Each axis runs between the real joints. The profiles overlap at the hinges.
export function flare() {
  const joints = new Float32Array(28 * 6)
  const heels = new Float32Array(48 * 8)
  let angle = 0, prev = 0, kick = 0, last = 0, travel = 0
  let exit = 0, target = 0, history = 0
  return ({ uOpen: open, uClock: t, uWave, uBass: bass }: Beat) => {
    const dt = t - last
    last = t
    kick += (uWave[1] * exp(-6 * uWave[0]) - kick) * (1 - exp(-22 * dt))
    // Unwind an early release. Otherwise finish the turn from the displayed angle.
    if (!open) {
      angle = history = travel = 0
    } else if (open < prev) {
      if (!exit) {
        target = angle < 1.22 ? 0 : tau
        exit = (target - angle) / prev
      }
      angle = target - open * exit
    } else {
      exit = 0
      angle = (angle + dt * open * (3.37 + .53*sin(1.74*t) + .64 * bass + .86 * kick)) % tau
    }
    prev = open
    const lean = sin(1.24*t), reach = sin(1.96*t-.3)
    const yaw = angle + .102*lean + .21*kick
    const sink = 21*bass + 18*kick - 21*open*sin(2*angle)
    const dx = 12*lean + 20*kick
    const wrist = [836,829,0], elbow = [892+dx+sink,647+sink*.38,-12+sink]
    const near = [981+dx,498+sink,112], far = [976+dx,347+sink,142]
    const core = [976+dx,424+sink,63]
    const hip = [818+dx,452+sink+12*reach,-207]
    const neck = [1035+dx,413+sink,126]
    const swing = open*sin(angle+.5)
    const bend = [897+dx+12*reach,157+sink+27*swing,106+45*swing]
    const free = [721+dx+16*reach,239+sink-14*lean-40*swing,133-70*swing]
    let n=0
    const bone = (a: number[], b: number[]) => {
      joints.set(a,n)
      joints.set(b,n+3)
      n+=6
    }
    bone(hip,core)
    bone(core,neck)
    bone([1051+dx,510+sink,230],[1129+dx+10*reach,351+sink,180])
    for (const side of [-1,1]) {
      const left = side < 0
      const lift = left ? 21*lean-202*swing : 8*reach+open*(236+105*sin(angle+.8))
      const fold = open*(1-cos(angle*2+.7))*.5
      const h = left ? [hip[0]-45,hip[1]+14,-160] : [hip[0]+60,hip[1]-49,-235]
      const k = left ? [465+dx,455+sink+lift*.45,-135+95*fold]
        : [1265+dx,252+sink+lift*.48,-265-75*fold]
      const x = left ? 176+5*lean+70*fold : 1527+6*lean-84*fold
      const y = (left?443:129)+lift+sink
      const z = (left?-38:-128) - side*192*fold
      bone(h,k)
      bone(k,[x,y,z])
      bone([x-18*side,y,z],[x+(left?-145:94),y+(left?0:-39),z+(left?60:80)])
    }
    bone(near,elbow)
    bone(elbow,wrist)
    bone(far,bend)
    bone(bend,free)
    bone(wrist,[838,865,55])
    for (const [x,y,z,tx,ty,tz] of [
      [810,852,18,763,878,25],[816,862,39,787,886,78],[833,862,48,831,891,97],
      [851,861,46,893,889,85],[864,855,25,936,880,27],
    ]) bone([x,y,z],[tx,ty,tz])
    const hand = (x: number, y: number, z: number) => [free[0]+x,free[1]+y,free[2]+z]
    bone(hand(12,-7,0),hand(-58,22,35))
    for (const [x,y,xx,yy] of [
      [-38,0,-91,-34],[-55,4,-128,1],[-60,18,-129,45],[-50,29,-98,79],[-16,16,-1,87],
    ]) bone(hand(x,y,27),hand(xx,yy,50))
    bone([hip[0]-31,hip[1]+3,-201],[910+dx,394+sink,-47])
    bone([936+dx,324+sink,143],[1016+dx,431+sink,154])
    bone([928+dx,370+sink,154],[963+dx,500+sink,126])
    // Record both heels at 50 Hz in dance time. Store yaw with each sample.
    if (open) {
      const step = dt*50
      travel += step
      const span = Math.floor(travel)
      travel -= span
      if (span) heels.copyWithin((span+1)*8,8)
      for (let i=0;i<8;i++) {
        const at = (i<4 ? 30 : 48) + i%4
        const value = i%4===3 ? yaw : joints[at]*.16+joints[at+3]*.84
        let delta = history ? heels[i]-value : 0
        if (i%4===3) delta -= tau*Math.round(delta/tau)
        for (let j=1;j<=span;j++) heels[8*j+i] = value+delta*(j-1+travel)/step
        heels[i]=value
      }
      history = Math.min(47,history+span)
    }
    return { uJoints: joints, uYaw: yaw, uHeels: heels, uHistory: history, uTravel: travel }
  }
}

// Transverse radius, depth, offsets, at tenths along each bone. Asymmetric
// muscle bellies, patella, Achilles tendon and a round cranium tapering to chin.
export const forms = new Float32Array([
  [[0],[78,82],[96,91],[90,84,6],[81,70,13],[83,68,11],[94,78,6],[105,88],[117,81,-2],[98,72],[0]],
  [[0],[43],[48],[47],[45],[43],[40],[39],[35],[22],[0]],
  [[0],[34,42,3],[46,57,4],[52,66,1],[57,72],[61,74],[64,71],[62,67],[56,54],[40,37],[0]],
  [[0],[56,75],[72,91],[71,88],[65,81,5],[60,76,9],[54,69,8],[49,61,7],[40,48,4],[39,43],[0]],
  [[0],[39,42],[36,38],[42,47,-4],[48,52,-7],[44,49,-6],[36,44,-4],[28,33,-3],[23,27],[24,25],[0]],
  [[0],[26,27],[36,32],[31,32],[28,32],[31,36],[34,43],[37,46],[36,44],[29,34],[0]],
  [[0],[46,50],[57,56],[55,53],[47,49,1],[44,45,4],[42,44,4],[36,37,2],[29,32],[28,28],[0]],
  [[0],[29,30],[31,33],[37,37,-2],[37,38,-4],[32,34,-2],[29,30],[24,27],[21,23],[22,22],[0]],
  [[0],[23,19],[27,22],[34,25],[40,26],[44,25],[43,23],[39,20],[31,16],[20,12],[0]],
  [[0],[8],[9],[8],[7],[7.4],[6.9],[6.6],[6.5],[6],[0]],
  [[0],[45,39],[54,53],[65,61],[68,62],[68,66],[66,61],[61,51],[51,45],[34,32],[0]],
  [[0],[26,18],[35,21],[38,23],[40,24],[41,24],[41,23],[41,21],[38,19],[29,17],[0]],
].flatMap(rows => rows.flatMap(([a,b=a,c=0]) => [a,b,c])))
