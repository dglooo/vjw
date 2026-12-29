import { BufferGeometry, Float32BufferAttribute, type PerspectiveCamera, Vector3 } from 'three'

type Point = InstanceType<typeof Vector3>
const { PI, sin, cos, exp } = Math
const tau = 2*PI
const pitch = Math.atan(.38/1.1)
const rows = [.696,.565,.438,.317,.202,.095,-.009]

export function frame(camera:InstanceType<typeof PerspectiveCamera>, aspect:number, t:number, open:number) {
  camera.aspect=aspect
  camera.fov=360/Math.PI*Math.atan(.5/1.1*Math.max(1,1.66/aspect))
  camera.rotation.x=pitch
  camera.position.set(.078*sin(.43*t),.57+.023*sin(.63*t),.17*sin(.42*t)-.19*open)
  camera.updateProjectionMatrix()
}

// Each wrap and its two adjacent spans share this fixing point on the trunk.
export function fixing(side: number, level: number) {
  const t = (.5 - rows[level]) / 1.1
  const y = .57 + 10.96*(t + Math.tan(pitch))/(1 - t*Math.tan(pitch))
  return new Vector3(side*(2.86 - .028*y + .022*sin(level*3.7+side)), y + .047*side*cos(level*4), -10.96)
}

export function forest(tile: boolean) {
  const position: number[] = [], surface: number[] = [], index: number[] = []
  let seed = 314159
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function point(x:number, y:number, z:number, kind:number, flex=0) {
    position.push(x,y,z)
    surface.push(kind,flex)
  }
  function ring(n:number) {
    const start = position.length/3 - n
    for (let j=0; j<n; j++) {
      const a=start+j, b=start+(j+1)%n
      index.push(a-n,b-n,a, a,b-n,b)
    }
  }
  const up=new Vector3(), cross=new Vector3(), axis=new Vector3()
  function limb(path:Point[], width:number[], n:number, kind=0) {
    up.set(0,0,1)
    for (const [i,p] of path.entries()) {
      axis.subVectors(path[i+1] ?? p,path[i-1] ?? p).normalize()
      if (Math.abs(axis.dot(up)) > .98) up.set(1,0,0)
      cross.crossVectors(axis,up).normalize()
      up.crossVectors(cross,axis)
      for(let j=0; j<n; j++) {
        const a=tau*j/n, r=width[i]*(1+.084*sin(7*a)+.07*sin(11*a+i*.36)+.052*random())
        const s=r*sin(a), c=r*cos(a)
        point(p.x+c*up.x+s*cross.x,p.y+c*up.y+s*cross.y,p.z+c*up.z+s*cross.z,kind)
      }
      if (i) ring(n)
    }
  }
  // Pendulous spruce boughs. A spray is a bent twig with asymmetrical burrs.
  function bough(start:Point, side:number, length:number, near:boolean) {
    const p=start.clone(), slope=.56*random()-.51, dz=.46*(random()-.5)
    const n=tile ? 7 : near ? 20 : 12
    const path=[start], width=[.017*length]
    for(let i=1; i<=n; i++) {
      const u=i/n, x=length*u
      p.set(start.x+side*x,start.y+x*slope+.025*length*random()-.071*length*sin(u*PI),start.z+x*dz)
      path.push(p.clone())
      width.push(length*(.001+.012*(1-u)))
      const count=tile ? 1 : near ? 6 : 3
      for(let j=0;j<count;j++) {
        const h=(.035+.164*random())*length*(1.36-u)
        const vx=side*(random()-.28), vz=random()-.5
        const step=near && !tile ? 9 : 5
        for(let k=0;k<=step;k++) {
          const a=k/step
          const s=h*a, w=h*(.011+.076*random())*(1-a)
          for (const sign of [-1,1]) {
            const x=p.x+s*vx*(1-.51*a)+sign*w
            point(x,p.y-s-random()*w,p.z+s*vz+sign*w*vz,1,a)
          }
          if(k) {
            const q=position.length/3
            index.push(q-4,q-3,q-2,q-2,q-3,q-1)
          }
        }
      }
    }
    limb(path,width,4)
  }

  function tree(x:number,d:number,r:number,lean:number,branches:number) {
    const path: Point[]=[], width:number[]=[]
    const near=d<12, n=tile ? 11 : near ? 44 : 12
    const phase=random()*tau
    for(let i=0;i<=n;i++) {
      const u=i/n, y=1.22*d*u*u-.32
      const bend=r*(.079*sin(14*u+phase)+.033*sin(32*u+3*phase)+.052*random())
      path.push(new Vector3(x+lean*y+bend,y,-d+.07*r*cos(phase+8*u)))
      width.push(r*(1-.16*u*u+.26*exp(-1.5*Math.max(0,y)/r)))
    }
    limb(path,width,tile ? 9 : near ? 51 : 11)
    if(near) for(let i=0;i<(tile ? 5 : 14);i++) {
      const a=tau*i/14, reach=(1.63+2.53*random())*r
      const roots:Point[]=[], rad:number[]=[]
      for(let j=0;j<=10;j++) {
        const t=j/10, b=a+.22*random(), s=r*.68+reach*t
        const y=r*(1.56*exp(-9.1*t)+.076*random()-.062)
        roots.push(new Vector3(x+s*sin(b),y,-d+s*cos(b)))
        rad.push(r*(.29*exp(-3.7*t)+.019))
      }
      limb(roots,rad,tile ? 4 : 8)
    }
    for(let i=0;i<branches;i++) {
      const s=i%2 ? 1 : -1
      const start=path[Math.round((.645+random()*.307)*n)]
      const reach=d*(.112+.212*random())+r
      const gap=near ? .332 : .058
      const span=x*s<0 ? Math.min(reach,Math.abs(start.x)-gap*d) : reach
      if(span>r) bough(start,s,span,near)
    }
  }
  for(const side of [-1,1]) {
    tree(side*4.24,7.22,1.015,-side*.023,17)
    tree(side*3.18,11.34,.566,-side*.024,9)
    tree(side*7.11,14.6,.613,-side*.043,9)
    tree(side*4.01,17.9,.52,-side*.023,10)
    tree(side*4.74,24,.75,-side*.022,10)
    for(let i=0;i<(tile ? 25 : 78);i++) {
      const d=15+random()*35
      tree(side*(3.6+d*.92*random()),d,.17+.53*random(),.102*(random()-.5),i<30 ? 4 : 1)
    }
    for (let i=0;i<rows.length;i++) {
      const c=fixing(side,i)
      for(let turn=-1;turn<=1;turn++) {
        const path:Point[]=[], width:number[]=[]
        for(let j=0;j<=24;j++) {
          const a=tau*j/24
          path.push(new Vector3(c.x+.089*turn+.076*cos(a+turn),c.y+.173*sin(a+.12*turn),
            c.z+.129*cos(a)+.031*turn))
          width.push(.074)
        }
        limb(path,width,9,2)
      }
    }
  }
  point(-45,0,-2,3)
  point(45,0,-2,3)
  point(-45,0,-59,3)
  point(45,0,-59,3)
  const q=position.length/3
  index.push(q-4,q-3,q-2,q-2,q-3,q-1)

  // One back-lit figure. The centre-back vent and the cuffs catch the wind.
  function cloth(rows:number[][],side=0,fold=0) {
    const n=side ? 18 : 56
    for(const [i,[h,w,r,z,x=0]] of rows.entries()) {
      for(let j=0;j<n;j++) {
        const a=j*tau/n, seam=cos(a)
        const pleat=.74*sin(15*a+1.7*h)+.42*cos(8*a-1.4*h)+.53*sin(9*a)
        const swell=1+fold*pleat*(1.74-h)
        point(side*x+w*sin(a)*swell,h+fold*exp(-190*a*a),z+r*seam*swell-10.64,4,fold)
      }
      if(i) ring(n)
    }
  }
  cloth([
    [.055,.386,.242,.013],[.183,.356,.211,.01],[.37,.315,.189,.006],[.6,.263,.17,0],
    [.79,.214,.145,0],[.995,.193,.137,0],[1.087,.174,.114,0],[1.23,.186,.136,-.007],
    [1.39,.218,.126,.006],[1.46,.205,.092,.009],[1.504,.114,.085,0],
    [1.53,.105,.088,0],[1.558,.098,.082,0],[1.557,.054,.051,0],
  ],0,.065)
  cloth([
    [1.48,.061,.066,0],[1.59,.072,.089,-.013],[1.65,.089,.107,-.021],
    [1.708,.083,.097,-.021],[1.744,.069,.075,-.021],[1.764,.044,.051,-.02],
    [1.773,.025,.031,-.02],[1.776,0,0,-.02],
  ])
  for(const s of [-1,1]) {
    cloth([[0,.07,.155,-.04,.112],[.091,.067,.101,-.021,.11],[.206,.064,.072,0,.107]],s)
    cloth([[.731,.012,.019,-.037,.264],[.769,.027,.044,-.026,.262],
      [.834,.029,.044,-.01,.269],[.849,.054,.071,-.01,.269],
      [.888,.055,.078,-.005,.269],[1.072,.052,.076,.013,.251],
      [1.16,.069,.078,.017,.243],[1.381,.068,.089,-.009,.19],
      [1.436,.056,.078,-.008,.18],[1.473,.023,.049,-.009,.163]],s,.043)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('surface',new Float32BufferAttribute(surface,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
