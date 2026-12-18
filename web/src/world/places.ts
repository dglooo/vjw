import * as T from 'three'
import type { WorldPlace } from './spec'

// V1 layout and shaders from the VeeJay Wizard places study (49f7f04).
export interface Place {
  group: InstanceType<typeof T.Group>
  /** Stage-space bounds of the solid scenery. Sky is at infinity. */
  bounds: InstanceType<typeof T.Box3>
  dispose(lost?: boolean): void
}

type Rand = (cell: number) => number

const noise = `
float hash(vec2 i){
  vec3 h=fract(i.xyx*vec3(.103,.173,.137));
  h+=dot(h,h.yzx+17.19);
  return fract((h.x+h.y)*h.z);
}
float mist(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}`

const valley = {
  city: 'vec3(.006,.012,.037),vec3(.18,.49,.85)',
  mountain: 'vec3(.016,.011,.033),vec3(.52,.19,.16)',
  planet: 'vec3(.002,.004,.016),vec3(.008,.024,.068)',
}

function paint(kind: WorldPlace['kind'], body: string, key: InstanceType<typeof T.Vector3>, side = T.FrontSide) {
  const sky = side === T.BackSide
  const vary = 'varying vec3 p,n,local,dimensions;'
  return new T.ShaderMaterial({
    side, depthWrite: !sky, uniforms: { key: { value: key } },
    // Rotate the sky with each eye. Keep all its fragments at the far plane,
    // including in the reflected camera's oblique projection.
    vertexShader: sky ? `
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }` : vary + `
      void main(){
        local=position;
        vec4 v=vec4(position,1.);
        dimensions=vec3(1.);
        #ifdef USE_INSTANCING
          v=instanceMatrix*v;
          dimensions=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        #endif
        ${side === T.DoubleSide ? `
          // Ease both ridge flanks into the same mist as the front and rear edges.
          float flank=abs(v.x)/((12.5-v.z)*1.04);
          v.y=mix(v.y,-2.,smoothstep(.63,.99,flank));
        ` : ''}
        p=(modelMatrix*v).xyz;
        n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: (sky ? 'varying vec3 p;' : vary) + noise + `
      uniform vec3 key;
      void main(){
        vec3 ray=normalize(${sky ? 'p' : 'p-cameraPosition'});
        vec3 sun=normalize(key);
        vec3 c;
        ${body}
        ${sky ? '' : `
          float haze=smoothstep(10.,75.,distance(p,cameraPosition));
          c=mix(c,vec3(.113,.196,.294),haze*.135);
        `}
        // Both the cut edges at y=-2 and everything behind them must see
        // the same mist along a ray. Above the stage, keep both eyes clear.
        float height=${sky ? 'cameraPosition.y+ray.y*(128.+length(cameraPosition))' : 'p.y'};
        if(height<0.){
          float reach=clamp((cameraPosition.y+1.2)/max(.012,-ray.y),0.,84.);
          vec2 drift=(cameraPosition.xz+ray.xz*reach)*vec2(.19,.32);
          float cloud=.68*mist(drift)+.32*mist(drift*3.6);
          cloud=mix(cloud,.5,smoothstep(20.,48.,reach));
          float glow=smoothstep(0.,50.,reach+6.*(cloud-.5));
          vec3 bank=mix(${valley[kind]},glow)*(.55+.9*cloud);
          ${kind === 'planet' ? 'bank*=1.-.93*smoothstep(36.,78.,reach);' : ''}
          ${kind === 'planet' && sky ? 'bank=mix(bank,c,smoothstep(30.,60.,reach));' : ''}
          c=mix(bank,c,smoothstep(-1.9,0.,height));
        }
        gl_FragColor=vec4(c,1.);
      }`,
  })
}

const skies = {
  city:`
    float fog=exp(-3.8*abs(ray.y-.05));
    float v=mist(ray.xy*6.+.2*mist(ray.xy*14.));
    c=mix(vec3(.012,.021,.063),vec3(.35,.93,1.63),fog*fog*(.72+v*.28));
    c+=vec3(1.86,.6,.14)*exp(-20.*length(ray.xy-vec2(.13,.19)))*v;`,
  mountain:`
    vec2 uv=ray.xy*vec2(2.,20.);
    float v=.56*mist(uv)+.27*mist(uv*2.4)+.17*mist(uv*5.);
    c=mix(vec3(1.85,.72,.35),vec3(.085,.115,.29),smoothstep(.13,.43,ray.y));
    c+=vec3(.94,.44,.22)*smoothstep(.39,.85,v);
    c+=vec3(2.,.82,.22)*exp(-5.*distance(ray.xy,vec2(.33,.22)));`,
  planet:`
    vec2 q=ray.xy*242.;
    float d=length(fract(q)-.5);
    float s=hash(floor(q));
    c=vec3(.0009,.0016,.006)+vec3(.02,.03,.06)*pow(mist(ray.xy*4.),3.);
    c+=vec3(.61,.78,1.)*pow(s,60.)*(1.-smoothstep(0.,.27,d));`
}

const windows = `
  vec2 wall=abs(n.x)>.5 ? p.zy:p.xy;
  vec2 cell=wall*vec2(3.7,2.8);
  float block=hash(floor(cell*vec2(.19,1.)));
  float seat=hash(floor(cell)+dimensions.yy);
  vec2 f=fract(cell);
  float bar=smoothstep(.08,.2,f.x)*(1.-smoothstep(.84,.94,f.x))
    *smoothstep(.13,.25,f.y)*(1.-smoothstep(.56,.69,f.y));
  float level=step(.84,block)*step(.25,seat)+step(.98,seat);
  float attic=(.5-local.y)*dimensions.y;
  float trim=1.-smoothstep(.03,.063,abs(attic-.15));
  float side=.064+.93*max(dot(sun,n),0.);
  c=vec3(.035,.106,.164)*side*(.56+.44*seat)+vec3(.001,.005,.013);
  vec3 bulb=mix(vec3(.07,1.,1.42),vec3(2.24,.74,.18),step(.79,block)*step(.63,hash(dimensions.xy)));
  float crown=1.-step(1.2,dimensions.y);
  float mast=1.-step(.23,dimensions.x);
  if(n.y<.5) c+=bulb*(bar*level*.94+trim*max(.34,step(.65,hash(dimensions.yz))));
  c+=mix(vec3(.016,.034,.06),bulb*1.28,trim)*crown;
  c+=mast*mix(vec3(.034,.08,.15),vec3(4.2,.52,.06),1.-smoothstep(.09,.24,attic));
  if(n.y<.5) c+=bulb*.13*step(.964,fract(wall.x*.72))*step(8.,dimensions.y);
  c=mix(c,vec3(.17,.39,.63),smoothstep(5.,55.,-p.z)*.80);
  c+=vec3(.054,.094,.132)*exp(-.5*max(0.,p.y));`

function city(rand: Rand) {
  const blocks: number[][] = []
  function tower(x: number, z: number, w: number, h: number, d: number, spire = false) {
    blocks.push([x, h/2-1, z, w, h+2, d])
    // Reserve room for the remaining blocks even if every cell has a spire.
    if (spire && blocks.length < 57) {
      const m = x < 0 ? -.14 : .14
      blocks.push([x,h+.44,z,w*.81,.88,d*.84], [x+m,h+1.22,z,w*.55,.7,d*.58],
        [x+m,h+1.94,z,w*.27,.74,d*.34], [x+m,h+3.65,z,.114,2.8,.114])
    }
  }

  tower(-10, -5, 3, 6.5+rand(1)*2, 3.6)
  tower(10.9, -5.6, 3.2, 10, 3.3)
  for (let i = -6; i <= 6; i++) {
    if (i >= 0 && i <= 2) continue
    const id = (i+7)*4
    const tall = i === -3 || i === 4
    tower(i*3.25, -15-rand(id)*4, 1.95+rand(id+1),
      tall ? 6.8+rand(id+2)*1.7 : 2+rand(id+2)*4, 2.85, tall || rand(id+3) > .65)
  }
  for (let i = -17; i <= 17; i++) {
    if (i >= 0 && i <= 2) continue
    const id = (i+18)*5+100
    tower(i*2.62, -37-rand(id)*6, 1.75+rand(id+1)*1.36,
      3+Math.min(5, Math.abs(i-1))*.74+rand(id+2)*8, 2.9,
      (Math.abs(i) < 6 && i%3 === 0) || rand(id+3) > .84)
  }
  return blocks
}

const facets = `
  vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
  float lit=dot(normal,sun);
  float light=smoothstep(-.1,.88,lit);
  vec2 rock=p.xy+vec2(p.z*.6,p.x*.38);
  float grain=mist(rock*3.)*.35+mist(rock*13.)*.19+.62;
  c=mix(vec3(.014,.018,.043),vec3(.155,.102,.155),max(0.,normal.y)*.62);
`
const shale = facets + `
  c+=vec3(1.22,.38,.123)*light*smoothstep(3.,14.,p.y);
  c+=smoothstep(12.,17.,p.y+grain*2.)*smoothstep(.4,.9,normal.y)*vec3(.82,.58,.46);
  c*=grain;
  c=mix(c,vec3(.47,.22,.26),smoothstep(0.,54.,-p.z)*.52);
  c+=vec3(.39,.144,.087)*exp(-.37*max(0.,p.y-2.))*smoothstep(4.,19.,-p.z);`

const basalt = facets + `
  c*=vec3(.18,.28,.46)*grain;
  c+=vec3(.10,.33,.58)*pow(light,3.)*grain;`

function ridge(g: InstanceType<typeof T.BufferGeometry>, rand: Rand, ledge: boolean) {
  const rows = ledge ? 9 : 64, cols = 96
  const pos: number[] = [], indices: number[] = []
  const peak = -.26+rand(101)*.18
  const saddle = -.04+rand(102)*.26
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const id = 1000+j*(cols+1)+i
    const r = rand(id)-.5
    const u = (i-48)/48+(rand(id+9999)-.5)*.01
    const depth = 4+j*.65+r*.39
    const x = u*(depth+12.5)*1.04
    const toe = Math.max(0, Math.abs(u)-.18)
    const shelf = (.82+toe*7.2+(rand(i)-.5)*1.24)*Math.max(0,1-Math.abs(j-4)/4)
    const mid = (4+Math.abs(u-saddle)*11+1.26*Math.cos(19*u)+rand(i+311)*1.42)
      *Math.max(0,1-Math.abs(j-21-Math.sin(u*19)*1.3)/12)
    const crest = 21-Math.min(12,Math.abs(u-peak)*39,Math.abs(u-.4)*56+2.1)+rand(i+431)*2.1
    const far = crest*Math.max(0,1-Math.abs(j-53-2*Math.sin(u*27))/23)
    const lip = (.82+toe*6.6+.41*Math.sin(23*u)+.34*rand(i>>2))*Math.max(0,1-Math.abs(j-4)/4)
    const h = (ledge ? lip+r*.32 : Math.max(shelf,mid,far)+r*(j>10 ? 1.6 : .81))-.46
    const a = pos.length/3
    pos.push(x, j === 0 || j === rows ? -2 : h, -depth)
    if (i && j) indices.push(a-cols-2, a-cols-1, a, a, a-1, a-cols-2)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(indices)
}

const moon = `
  vec3 N=normalize(n);
  float edge=1.-clamp(dot(-ray,N),0.,1.);
  float lava=mist(p.xy*3.)+.22*mist(p.xy*17.);
  float crescent=max(dot(sun,N),0.);
  c=vec3(.002,.005,.013)+vec3(1.93,1.11,.51)*sqrt(crescent)*(.57+lava*.57);
  c+=vec3(.28,.56,.76)*pow(edge,6.);`
const limb = `
  vec3 N=normalize(n);
  float edge=1.-clamp(dot(-ray,N),0.,1.);
  float light=.25+.75*smoothstep(-.4,.62,dot(sun,N));
  vec2 uv=N.xy*vec2(19.,61.);
  float fog=mist(uv*1.4+mist(uv*3.5)*1.4);
  fog=fog*.61+mist(uv*5.)*.27+mist(uv*14.)*.12;
  c=vec3(.006,.046,.157)+vec3(.051,.34,.73)*pow(edge,2.);
  c+=vec3(.31,.53,.72)*smoothstep(.42,.86,fog);
  c+=vec3(.23,1.06,2.31)*pow(edge,4.)+vec3(2.4,3.7,4.9)*pow(edge,12.);
  c*=light;`

/** Build from validated v1 settings. All surfaces follow the stage's live key vector. */
export function buildPlace({ kind, seed }: WorldPlace, key: InstanceType<typeof T.Vector3>): Place {
  const group = new T.Group()
  const bounds = new T.Box3()
  const resources: { dispose(): void }[] = []
  function own<R extends { dispose(): void }>(resource: R) {
    resources.push(resource)
    return resource
  }
  function dispose(lost = false) {
    group.removeFromParent()
    group.clear()
    if (!lost) for (const resource of resources) resource.dispose()
    resources.length = 0
  }

  function rand(id: number) {
    let x = seed ^ Math.imul(id, 0x9e3779b1)
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296
  }
  function orb(x: number, y: number, z: number, radius: number, shader: string) {
    const sphere = new T.Mesh(own(new T.SphereGeometry(radius, 64, 32)), own(paint(kind, shader, key)))
    sphere.position.set(x, y, z)
    group.add(sphere)
  }

  try {
    const sky = new T.Mesh(own(new T.SphereGeometry(95, 32, 16)), own(paint(kind, skies[kind], key, T.BackSide)))
    sky.frustumCulled = false
    group.add(sky)
    if (kind === 'city') {
      const blocks = city(rand)
      const towers = own(new T.InstancedMesh(own(new T.BoxGeometry()), own(paint(kind, windows, key)), blocks.length))
      const transform = new T.Matrix4()
      blocks.forEach(([x,y,z,w,h,d], i) => towers.setMatrixAt(i, transform.makeScale(w,h,d).setPosition(x,y,z)))
      group.add(towers)
    } else {
      const ledge = kind === 'planet'
      const geometry = own(new T.BufferGeometry())
      ridge(geometry, rand, ledge)
      group.add(new T.Mesh(geometry, own(paint(kind, ledge ? basalt : shale, key, T.DoubleSide))))
      if (ledge) {
        orb(-12+rand(875)*4.5, 9.95+rand(861)*1.26, -19, 2.12+rand(834)*.55, moon)
        orb(7, -33.5, -49, 43.5, limb)
      }
    }
    for (const object of group.children) if (object !== sky) bounds.expandByObject(object)
    return { group, bounds, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
