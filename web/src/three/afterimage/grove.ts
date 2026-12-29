import { BufferGeometry, Float32BufferAttribute } from 'three'

export function grove() {
  const positions:number[]=[], section:number[]=[], index:number[]=[]
  const trunks=[
    // Lower centre, radius, lean and the foot of the trunk on the water.
    [35,22,34,726],[111,8,26,713],[144,13,44,688],[183,12,51,684],
    [373,9,61,691],[428,6,-16,676],[518,10,-16,676],[543,17,32,706],
    [670,6,-22,664],[735,10,27,662],[912,8,-15,672],[1015,7,-15,682],
    [1081,10,-6,691],[1125,18,-21,717],[1163,11,-4,702],[1287,8,16,675],
    [1353,9,20,683],[1404,7,21,716],[1553,18,-11,727],[1622,14,-20,688],
    [194,64,72,1021],[1448,59,46,1105],
  ]
  for(const [i,[x,r,lean,base]] of trunks.entries()) {
    for(let k=0;k<=128;k++) {
      const h=k/128,y=base-h*(base+80)
      const centre=x+h*lean+5*Math.sin(h*5+i)+2*Math.sin(11*h-i)-Math.cos(21*h+i)
      const w=r*(.97+.18*(1-h)**3+.035*Math.cos(i+23*h))
      const n=positions.length/3
      for(let side=-1;side<=1;side+=2) {
        positions.push(centre+side*w*1.24,y,base>800?510:-648)
        section.push(side*1.24,r,base)
      }
      if(k) index.push(n-2,n,n+1,n-2,n+1,n-1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('section',new Float32BufferAttribute(section,3))
  g.setIndex(index)
  return g
}

export const barkVertex=`
precision highp float;
in vec3 position,section;
uniform vec2 uSize;
uniform vec4 uMotion;
out vec3 vP,vS;
void main(){
  vP=position;
  vS=section;
  float sway=sin(.63*uMotion.x)*position.z*.023;
  vec2 xy=(vP.xy-vec2(836.+sway,470.5))*vec2(2.,-2.)/uSize;
  gl_Position=vec4(xy,-position.z/1000.,1.);
}`
