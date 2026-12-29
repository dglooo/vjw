import type { Density } from '../../scenes/density'

const { cos, sin, max, min, exp, sqrt, hypot, atan2, PI } = Math
export const bones = 21, layers = 18
const width=bones*4, memory=160

// Each row is a long exposure sample. Joints are origin + the local X axis.
// Units on the focal plane match the 1672 × 941 view, Y down.
export function dance() {
  const poses = new Float32Array((layers * 2 + 1) * width)
  const history=new Float32Array(memory*width), at=new Float64Array(memory)
  let last=0, kept=0
  let clock = 0, wind = 0, bass = 0, kick = 0, snare = 0, hats = 0
  let low = 0, high = 0
  const feet = [0, 0, 0, 0]
  function pose(t:number, row:number) {
    const base = row*width
    function set(i:number,x:number,y:number,a:number,s=1) {
      const j = base + i*4
      poses[j] = x
      poses[j+1] = y
      poses[j+2] = cos(a)*s
      poses[j+3] = sin(a)*s
    }
    const sweep = sin(1.12*t)
    const reach = sin(1.93*t-.26)
    const fold = .5-.5*cos(t*1.16)
    const hx = 982 + 45*sweep - 46*fold + bass*16 - 17*kick
    const hy = 353 + 35*fold + 16*sin(2.27*t) + 32*kick - 17*bass
    let x=hx, y=hy
    for(let i=0;i<=6;i++) {
      const u=i/6
      const a= -2.1 - 1.17*u - .19*sin(PI*u) + .39*fold + .095*reach
        - .086*bass - .11*kick + .054*sin(t*3.15-2*u)
      set(i,x,y,a)
      if(i<6) { x+=37*cos(a); y+=37*sin(a) }
    }
    const neck=-2.96 + .29*fold + .16*sin(t*1.85-.3) - .17*snare
    set(7,x,y,neck)
    set(8,x+92*cos(neck),y+92*sin(neck),neck-.2+.14*sin(t*2.32)-.1*bass)
    for(let k=0;k<2;k++) {
      const j=9+3*k
      const ax=x+(k?9:-5), ay=y+(k?24:-17)
      const wave=sin(1.63*t-.62*k)
      const a=k ? 2.59+.18*wave-.13*fold-.11*snare
        : -1.58+.58*wave+.48*fold+.28*snare
      const b=k ? 3.13+.18*sin(1.63*t-1.12)-.21*fold+.055*bass
        : -.59+.37*sin(1.63*t-.49)+.41*fold+.23*snare
      const ex=ax+135*cos(a), ey=ay+135*sin(a)
      const forearm=k?b:max(b,Math.asin(max(-1,(76-ey)/116)))
      const wx=ex+116*cos(forearm), wy=ey+116*sin(forearm)
      set(j,ax,ay,a)
      set(j+1,ex,ey,forearm)
      const hand=forearm+(k?-.39:.47)+.21*sin(2.6*t-.84)+.13*hats
      set(j+2,wx,wy,k?hand:max(hand,-.08))
    }
    // Reverse solve to the boot tops. The front foot bears the weight and
    // the far toe brushes the water, breaking free in the recovery.
    for(let k=0;k<2;k++) {
      const j=15+3*k
      const lift=max(0,-sin(t*1.8))**3
      const a=k?0:1.2+.24*sin(1.32*t)+.14*snare
      const toeX=k?1320:589+35*sweep-17*lift
      const toeY=k?759:768-lift*(23+39*bass)-10*kick
      const fx=toeX-76*cos(a)+56*sin(a), fy=toeY-76*sin(a)-56*cos(a)
      const dx=fx-hx, dy=fy-hy, d=hypot(dx,dy)
      const bend=sqrt(max(0,(k?229:272)**2-.25*d*d))*(k?.68:.44)
      const kx=(fx+hx)*.5+dy/d*bend, ky=(fy+hy)*.5-dx/d*bend
      set(j,hx,hy,atan2(ky-hy,kx-hx),hypot(kx-hx,ky-hy)/250)
      set(j+1,kx,ky,atan2(fy-ky,fx-kx),hypot(fx-kx,fy-ky)/250)
      set(j+2,fx,fy,a)
      if(row===0) { feet[k*2]=toeX; feet[k*2+1]=toeY }
    }
  }

  function advance(m:Density,dt:number,force:number) {
    if(m.reset) kept=low=high=kick=snare=hats=bass=0
    low=max(m.kick*force,low*exp(-dt*6))
    high=max(m.snare*force,high*exp(-dt*5))
    kick+=(low-kick)*(1-exp(-dt*24))
    snare+=(high-snare)*(1-exp(-dt*22))
    hats+=(m.hats*force-hats)*(1-exp(-dt*21))
    bass+=((.74*m.sub+.35*m.reese)*force-bass)*(1-exp(-dt*7))
    clock+=dt*(.45+1.06*bass+.32*m.density*force+.78*kick+.46*snare)
    wind+=dt*(1.28+bass+1.7*hats+snare)
    pose(clock,0)
    // Record in dance time, so changing the layer speed cannot exhaust the ring.
    if(!kept || clock-at[last]>=.012) {
      last=(last+1)%memory
      kept=min(memory,kept+1)
      at[last]=clock
      history.set(poses.subarray(0,width),last*width)
    }
    let j=last, back=0
    for(let i=1;i<=layers;i++) {
      const offset=i/layers*(1.15+.25*bass), t=clock-offset
      pose(clock+offset,layers+i)
      while(back+1<kept && at[j]>t) {
        j=(j+memory-1)%memory
        back++
      }
      // Extrapolate left on startup until real history fills the entire trail.
      if(at[j]>t || j===last) pose(t,i)
      else {
        const k=(j+1)%memory
        const f=(t-at[j])/(at[k]-at[j])
        for(let a=0;a<width;a++) {
          poses[i*width+a]=(1-f)*history[j*width+a]+f*history[k*width+a]
        }
      }
    }
    return { clock,wind,bass,kick,snare,hats }
  }
  return { poses, feet, advance }
}
