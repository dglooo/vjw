import { BufferGeometry, Float32BufferAttribute, InstancedBufferGeometry } from 'three'
import { layers } from './motion'

const { sin, cos, PI, max } = Math

// Sections normal to a bone. The thinner exposure mesh shares all joints,
// the profile, the articulated thumbs and the cuts of the clothes.
export function costume(echo:boolean,tile=false) {
  const pos:number[]=[], seam:number[]=[], index:number[]=[]
  const fine=echo||tile?12:32
  function ring(n:number,i:number,j:number,material:number,z:number,
      sample:(a:number)=>number[]) {
    const base=pos.length/3
    for(let k=0;k<n;k++) {
      const a=2*PI*k/n
      const [x,y,w,hang=0,id=0]=sample(a)
      pos.push(x,y,z+w)
      seam.push(j,material,hang,id)
      if(!i) continue
      const l=base+k, r=base+(k+1)%n
      index.push(l-n,l,r,r,r-n,l-n)
    }
  }
  function cut(j:number,z:number,rows:number[][],kind=0,n=fine) {
    for(const [i,[x,r,y=0,nose=0]] of rows.entries()) {
      ring(n,i,j,kind,z,a=>{
        const pleat=kind===1?r*(.054*sin(7*a+x*.07)+.032*cos(11*a-x*.16)+.04*sin(x*.26+4*a)):0
        return [x,y+(r+pleat)*cos(a)+nose*max(0,cos(a))**23,.89*(r+pleat)*sin(a)]
      })
    }
  }
  for(let i=0;i<15;i++) {
    const b=max(0,i-2)*.5
    const r=[3,48,66,62,55,49,48,52,57,63,65,63,56,46,21][i]
    ring(echo?14:52,i,b,1,0,a=>{
      const t=r*(1+.025*sin(i*.73+9*a)+.034*sin(a*5+i*.36))
      return [i<2?(i-2)*29:37*b,t*cos(a),1.08*t*sin(a)]
    })
  }
  cut(7,0,[[-15,52],[9,49],[23,45],[36,33],[56,28],[79,33],[96,32]])
  cut(8,0,[[-48,2,34],[-46,9,32],[-39,22,20],[-34,34,12],
    [-29,40,7],[-25,40,5],[-22,41,7],[-18,42,4],[-15,42,6],[-10,43,3],
    [-7,44,2,6],[-3,44,2,14],[2,45,1,13],[11,46,0,4],[17,47],
    [23,49],[35,49,-1],[48,43,-2],[59,32,-4],[66,19,-5],[69,1,-5]],0,echo?18:60)
  cut(8,0,[[-31,1,-17],[-21,31,-19],[0,43,-15],[31,45,-11],[51,41,-7],[67,27,-6],[75,1,-7]],1)
  for(let k=0;k<2;k++) {
    const j=9+3*k, z=k?66:-66
    cut(j,z,[[-25,1],[-16,24],[5,33],[32,29],[76,25],[117,24],[135,21],[149,13],[151,1]],1)
    cut(j+1,z,[[-15,1],[-8,18],[12,23],[37,24],[78,19],[109,14],[121,12]],1)
    cut(j+2,z,[[-15,10],[8,13],[29,17],[41,16],[47,9],[50,2]])
    // Split the fingers into two phalanges and taper the thumb back to its base.
    for(let f=0;f<5;f++) {
      const root= -13+f*7, end=[-27,-17,7,19,34][f], len=[75,99,96,79,61][f]
      const r=f===4?5.7:4, b=f===4?19:36
      cut(j+2,z+f-2,[[b-8,r*1.4,root*.67],[b+3,r*1.14,root],
        [(b+len)*.5,r,root*.43+end*.57-(f<2?1:7)],[len-6,r*.78,end-4],
        [len-2,r*.73,end-2],[len,r*.47,end-1],[len+.63,.35,end-1]],0,echo?5:12)
    }

    if(echo) continue
    const l=15+3*k, d=k?-39:39
    cut(l,d,[[-39,6],[-21,48],[6,64],[41,62],[111,56],[189,52],[213,48],[232,47],[247,51],[268,40],[285,7]],1)
    cut(l+1,d,[[-24,15],[-8,49],[21,52],[56,47],[84,53],[113,44],[126,48],[139,47],[144,38],[173,34],[201,29],[249,26]],1)
    cut(l+2,d,[[-43,19,39],[-40,30,29],[-28,42,15],[-11,49,8],[12,48,8],[35,31,25],[51,24,32],[77,20,36],[87,16,40],[90,4,46]])
    cut(l+2,d,[[-42,4,55],[-39,8,55],[22,7,54],[79,8,55],[90,4,52],[91,1,50]])
  }

  function fringe(count:number,j:number,z:number,kind:number) {
    for(let i=0;i<count;i++) {
      const id=i*37.18+j*52
      const hair=kind===2, n=echo?8:34
      const len=hair?97+55*sin(id):j===0?312+142*sin(id):126+56*sin(id)
      const width=(.61+.38*cos(id*.81))*(hair?5.1:i%4?5:28)
      for(let u=0;u<=n;u++) {
        const v=u/n,r=width*(1-v**1.52)*(.93+.25*sin(28*v+id))
        ring(echo?3:5,u,j,kind,z,a=>[hair?26+27*cos(id):39+36*cos(id),
          (hair?-21:0)+(hair?19:26)*sin(id)+r*cos(a),30*sin(id*.62)+r*sin(a),v*len,id])
      }
    }
  }
  fringe(echo||tile?11:116,8,0,2)
  fringe(echo||tile?7:88,0,45,3)
  fringe(echo||tile?4:26,12,61,4)

  const g=echo?new InstancedBufferGeometry():new BufferGeometry()
  if(echo) g.instanceCount=2*layers
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('seam',new Float32BufferAttribute(seam,4))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
