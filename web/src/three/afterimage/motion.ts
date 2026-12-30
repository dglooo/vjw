import type { Density } from '../../scenes/density'

const { cos, sin, max, min, exp, sqrt, hypot, atan2, PI } = Math
export const bones = 22, layers = 18, cycle = 8.8, idleRate = .68
const width=bones*4, memory=160

function ease(x:number) {
  const f=max(0,min(1,x))
  return f*f*f*(10+f*(6*f-15))
}

// The centre of mass travels first. The longer recovery unwinds the same
// extension from the pelvis out to the hands, never reversing time.
function open(t:number) {
  const u=t-cycle*Math.floor(t/cycle)
  return ease((u-.16)/3.37)-ease((u-3.89)/4.15)
}

// Local X follows the bone. The final texel of each exposure stores the
// tension in the cloth, wrist and fingers at that point in the performance.
export function dance() {
  const poses = new Float32Array((layers*2+1)*width)
  const history=new Float32Array(memory*width), at=new Float64Array(memory)
  let last=0, kept=0
  let clock=0, wind=0, bass=0, kick=0, snare=0, hats=0
  let low=0, high=0
  const feet=[590,768,1320,759]
  function pose(t:number, row:number) {
    const base=row*width
    function set(i:number,x:number,y:number,a:number,s=1) {
      const j=base+i*4
      poses[j]=x
      poses[j+1]=y
      poses[j+2]=cos(a)*s
      poses[j+3]=sin(a)*s
    }
    const lead=open(t+.14), chest=open(t-.16)
    const stretch=open(t-.71), hand=open(t-.92)
    const breath=sin(2*PI*t/cycle)
    const lift=sin(PI*chest)
    const sit=sin(PI*open(t+.50))
    const hx=924+52*lead+6*breath+1.7*bass
    const hy=423-43*lead+13*sit-7*lift+2.7*kick-2*bass
    // A spreading extension through six vertebral groups. The thorax
    // opens over the waist before the head releases its weight.
    let x=hx, y=hy
    for(let i=0;i<=6;i++) {
      const u=i/6, arch=open(t+.06-u*.37)
      const angle=-1.475-.109*u-(.604+.979*u+.188*sin(PI*u))*arch
        +.052*sin(PI*lead)-.022*bass-.018*breath
      set(i,x,y,angle)
      if(i<6) { x+=37*cos(angle); y+=37*sin(angle) }
    }
    const neck=-1.46-1.529*open(t-.38)-.068*lift
    const gaze=-1.424-1.754*open(t-.53)-.112*lift-.055*breath-.032*bass
    set(7,x,y,neck)
    set(8,x+83*cos(neck),y+83*sin(neck),gaze)
    for(let k=0;k<2;k++) {
      const j=9+3*k, s=k?1:-1
      const ax=x-s*(13+8*lift)*(1.-chest)+s*6*chest
      const ay=y+10+s*(5+22*chest)
      const carry=open(t-.31), follow=open(t-.56)
      const a=k?2.25+.38*carry+.14*lift:1.04-2.68*carry-.06*lift
      const b=k?2.64+.47*follow+.12*lift:.43-follow-.02*lift
      const c=k?2.32+.38*stretch+.05*lift:.8-.77*stretch+.09*lift
      const ex=ax+134*cos(a), ey=ay+134*sin(a)
      set(j,ax,ay,a)
      set(j+1,ex,ey,b)
      set(j+2,ex+113*cos(b),ey+113*sin(b),c-.056*snare+.032*breath)
    }
    // Keep the front sole flat. Roll around the rear toe as weight
    // travels forward. The two legs have different projected lengths.
    for(let k=0;k<2;k++) {
      const j=15+3*k
      const a=k?0:.68+.72*lead
      const fx=feet[2*k]-76*cos(a)+56*sin(a)
      const fy=feet[2*k+1]-76*sin(a)-56*cos(a)
      const dx=fx-hx, dy=fy-hy, d=hypot(dx,dy)
      const thigh=k?225:239, shin=k?218:233
      const along=(d*d+thigh*thigh-shin*shin)/(2*d)
      const bend=sqrt(max(0,thigh*thigh-along*along))
      const kx=hx+(dx*along+dy*bend)/d, ky=hy+(dy*along-dx*bend)/d
      set(j,hx,hy,atan2(ky-hy,kx-hx),thigh/250)
      set(j+1,kx,ky,atan2(fy-ky,fx-kx),shin/250)
      set(j+2,fx,fy,a)
    }
    const arm=base+84
    poses[arm]=chest
    poses[arm+1]=hand
    poses[arm+2]=lift
    poses[arm+3]=breath
  }

  function advance(m:Density,dt:number,force:number) {
    if(m.reset) kept=low=high=kick=snare=hats=bass=0
    low=max(m.kick*force,low*exp(-dt*6))
    high=max(m.snare*force,high*exp(-dt*5))
    kick+=(low-kick)*(1-exp(-dt*24))
    snare+=(high-snare)*(1-exp(-dt*22))
    hats+=(m.hats*force-hats)*(1-exp(-dt*21))
    bass+=((.74*m.sub+.35*m.reese)*force-bass)*(1-exp(-dt*7))
    clock+=dt*(idleRate+.31*bass+.13*m.density*force+.073*kick+.042*snare)
    wind+=dt*(.79+.39*bass+.67*hats+.46*snare)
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
  for(let i=0;i<=2*layers;i++) pose(0,i)
  return { poses, feet, advance }
}
