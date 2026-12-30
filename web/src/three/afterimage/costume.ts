import { BufferGeometry, Float32BufferAttribute, InstancedBufferGeometry } from 'three'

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
  // Keep independent front/back contours. The near arm and far leg have
  // different depths, but their joints stay inside one uninterrupted sleeve.
  function profile(j:number,z:number,rows:number[][],kind=0,n=fine) {
    // Round the tailored sections before they bend over a flexed joint.
    if(kind===1 && rows.length>6 && !echo) {
      const curve=[rows[0]]
      for(let i=1;i<rows.length;i++) {
        const a=rows[i-1], b=rows[i]
        for(const f of [.27,.73]) curve.push(a.map((v,k)=>v+f*(b[k]-v)))
      }
      curve.push(rows[rows.length-1])
      rows=curve
    }
    for(const [i,[x,lo,hi,depth,detail=0]] of rows.entries()) {
      const joint=j===0?max(0,x/37):j
      ring(n,i,joint,kind,z,a=>{
        const pleat=kind===1?.042*sin(7*a+x*.053)+.026*cos(13*a-x*.094)+.019*sin(6*a+x*.32):0
        const c=cos(a), s=sin(a)
        const y=(lo+hi)*.5+(hi-lo)*.5*(1+pleat)*c
        return [x,y+detail*max(0,c)**28,depth*(1+pleat)*s]
      })
    }
  }
  // Pelvis, floating ribs, sternum, clavicles. The back narrows into
  // the waist behind the belt, with a softer line over the stomach.
  profile(0,0,[[-55,-21,4,19],[-49,-39,16,39],[-39,-52,29,54],
    [-17,-60,43,65],[0,-56,47,69],[17,-50,44,68],[33,-42,42,63],
    [49,-41,44,57],[62,-40,43,54],[78,-41,43,52],[94,-43,44,54],
    [113,-49,47,60],[132,-54,50,64],[148,-56,53,69],[164,-59,55,71],
    [174,-59,55,73],[181,-58,55,74],[194,-58,52,77],[208,-55,48,80],
    [218,-53,44,73],[222,-51,43,65]],1,echo?14:48)
  profile(7,0,[[-18,-46,43,73],[-1,-51,44,69],[8,-49,40,57],
    [16,-46,36,46],[25,-37,31,33],[36,-31,27,25],[44,-27,25,23],
    [57,-26,24,24],[72,-25,25,24],[83,-20,17,21]])
  // Jawline and lips in profile. A narrow ridge raises the bridge and
  // tip of the nose without inflating the cheeks or the eyebrow.
  profile(8,0,[[-44,24,29,6],[-43,17,33,10],[-41,10,36,14],
    [-38,-2,37,17],[-35,-10,36,20],[-32,-16,35,22],[-30,-19,35.4,23],
    [-28,-21,37.6,24],[-26,-23,38.3,25],[-24,-25,36,26],[-22,-28,39,27],
    [-20,-30,39.4,28],[-16,-32,37.5,29],[-13,-34,37,30],
    [-11,-35,37,30,4],[-9,-36,37,31,9],[-7,-37,37,31,10.5],[-5,-38,37,32,10.5],
    [-2,-40,37,32,8],[5,-41,35,32,5],[10,-42,35,32,3],
    [14,-42,38,33,1.1],[17,-42,39,34],[21,-41,38,34],[28,-40,37,34],
    [33,-38,36,32],[40,-35,32,30],[47,-28,27,25],[52,-20,19,18],[55,-12,13,13],
    [56,-4,3,4]],0,echo?18:48)
  profile(8,-1,[[-29,-32,-9,14],[-16,-45,-2,24],[9,-49,8,34],[24,-47,17,37],
    [35,-44,32,36],[40,-41,34,33],[48,-35,31,30],[55,-27,25,22],
    [60,-19,19,16],[63,-10,10,8],[64,-3,3,3]],1)

  for(let k=0;k<2;k++) {
    const j=9+3*k, z=k?64:-64
    profile(j,z,[[-21,-5,5,8],[-16,-19,15,19],[-8,-26,21,23],[3,-28,25,27],
      [14,-28,26,27],[29,-26,25,25],[49,-22,23,22],[68,-22,21,21],[88,-21,21,20],
      [103,-21,20,19],[114,-19,17,18],[123,-19,15,18],[129,-20,15,17],
      [135,-21,15,17],[143,-21,15,18],[154,-22,18,19],[166,-19,19,19],
      [184,-18,19,19],[204,-14,17,16],[222,-12,14,14],[237,-10,11,12],
      [243,-13,12,13],[247,-11,11,11]],1)
    profile(j+2,z,[[-8,-10,11,11],[3,-10,10,10],[16,-13,14,9],
      [23,-14,16,10],[32,-14,15,9],[40,-12,12,7],[44,-8,9,4],[46,-2,2,2]])
    // MCP, first and second knuckles, nail, fingertip. The last two
    // fingers turn inward a little and overlap in the camera plane.
    const fingers=[
      [[32,-10],[46,-12],[58,-14],[69,-16],[76,-17]],
      [[34,-3],[48,-4],[62,-6],[73,-6],[80,-4]],
      [[32,3],[44,3],[56,4],[65,8],[72,11]],
      [[29,8],[40,10],[50,10],[56,14],[60,16]],
      [[11,6],[19,13],[23,20],[31,27],[40,30]],
    ]
    for(const [f,path] of fingers.entries()) {
      const thumb=f===4, n=echo?6:12
      const side=k?-1:1, id=f+1
      function digit(i:number,x:number,y:number,r:number) {
        const [px,py]=path[Math.max(0,Math.min(i-1,3))], [nx,ny]=path[Math.min(4,i+1)]
        const angle=side*Math.atan2(ny-py,nx-px)
        ring(n,i,j+2,5,z+side*(f-2)*3,a=>[
          x-r*sin(angle)*cos(a),y*side+r*cos(angle)*cos(a),r*sin(a),0,id,
        ])
      }
      for(const [i,[x,y]] of path.entries()) {
        const r=(thumb?5.3:f===3?3.6:4.4)*[1.27,1.05,1,.88,.79][i]
        digit(i,x,y,r)
        if(i===4) {
          digit(5,x+1.8,y+.54,r*.82)
          digit(6,x+3,y+.72,.91)
        }
      }
    }
    if(echo) continue
    const l=15+3*k, d=k?-39:39
    profile(l,d,[[-34,-24,24,19],[-15,-43,53,38],[8,-54,58,53],
      [45,-55,58,56],[71,-56,55,52],[95,-55,51,49],[117,-54,47,47],
      [162,-49,43,47],[187,-42,40,43],[204,-40,43,46],[228,-41,39,41],
      [243,-44,36,39],[255,-40,35,37],[272,-35,37,38],[280,-40,35,38],
      [294,-39,40,39],[321,-37,45,43],[351,-36,41,42],[363,-38,46,44],
      [378,-34,42,40],[391,-35,39,39],[397,-31,35,35],[408,-30,33,33],
      [414,-34,38,37],[422,-31,33,31],[431,-25,27,27],
      [445,-24,24,25],[480,-20,21,22],[502,-20,22,21]],1)
    profile(l+2,d,[[-35,26,41,12],[-34,17,50,16],[-29,-1,53,20],[-23,-17,53,22],
      [-13,-21,52,23],[7,-17,51,24],[16,-11,48,24],[25,4,49,25],
      [36,17,51,23],[49,24,54,25],[66,25,54,22],[72,28,52,18],
      [77,35,50,15],[79,43,47,9]])
    profile(l+2,d,[[-36,49,57,17],[-33,48,60,20],[-6,48,60,22],
      [2,47,56,21],[15,44,51,21],[32,46,56,23],[43,46,59,25],[70,46,59,23],
      [76,45,56,18],[80,43,50,12],[81,43,46,6]])
    // Rolled trouser cuffs and loose boot ties add asymmetry at the feet.
    for(let i=0;i<3;i++) {
      const a=420+i*9
      profile(l+1,d,[[a-253,-25,25,26],[a-250,-29,29,29],[a-247,-24,24,24]],1)
    }
    for(let i=0;i<4;i++) {
      for(let s=0;s<=19;s++) {
        const t=s/19, a=t*2*PI
        const x=17+(23+4*i)*sin(a*.5)+8*sin(a)
        const y=2-10*i+12*cos(a+i)-30*t
        ring(5,s,l+2,0,d+6*i,b=>[x+.91*cos(b),y+.91*sin(b),1.9*cos(a)])
      }
    }
  }

  function fringe(count:number,j:number,z:number,kind:number) {
    for(let i=0;i<count;i++) {
      const panel=Math.floor(i/9), thread=i%9
      const id=kind===3?panel+.087*thread:i*37.18+j*52
      const hair=kind===2, n=echo||tile?8:48
      const len=hair?157+48*sin(id):j===0?344+58*cos(panel*1.16)+52*sin(i*.74):122+47*sin(id)
      const width=(.62+.37*cos(i*1.71))*(hair?i%6?2.8:6.8:j===0?thread?5:32:i%5?1.8:6)
      for(let u=0;u<=n;u++) {
        const v=u/n,r=width*(1-v**1.52)*(.98+.18*sin(24*v+id))
        ring(echo?3:5,u,j,kind,z,a=>{
          if(kind===3) {
            const belt=panel/13
            const cut=r*(1+.29*cos(17*v+panel))*(1-.77*v**3)
            return [13+5*cos(id)+cut*.13*sin(a),-24+44*belt,cut*cos(a),v*len,id]
          }
          const x=hair?i%3?16+39*cos(id):43+10*cos(id):54+46*cos(id)
          const y=hair?i%3?-22+14*sin(id):9+12*sin(id):16*sin(id)
          return [x,y+r*cos(a),23*sin(id*.62)+r*sin(a),v*len,id]
        })
      }
    }
  }
  fringe(echo||tile?16:173,8,0,2)
  fringe(echo||tile?13:126,0,0,3)
  fringe(echo||tile?4:27,12,61,4)

  const g=echo?new InstancedBufferGeometry():new BufferGeometry()
  if(echo) g.instanceCount=12
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('seam',new Float32BufferAttribute(seam,4))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
