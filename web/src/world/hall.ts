import * as T from 'three'

const vertexShader = `
varying vec3 v;
void main(){
  v = (modelMatrix * vec4(position,1.)).xyz;
  gl_Position = projectionMatrix*viewMatrix*vec4(v,1.);
}`
const noise = `
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), s = fract(p);
  s = s*s*(3.-2.*s);
  return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
}
float pool(vec2 v){return exp(-dot(v,v));}
`
const floorShader = `
varying vec3 v;
uniform vec3 paws[8];
uniform vec4 contacts[2];
uniform vec3 key;
uniform mat4 mirrorMatrix;
uniform vec2 texel;
uniform sampler2D mirror;
uniform float wet, frost;
uniform vec3 anchors[2];

vec3 polish(vec3 base, float rough, float sheen) {
  if (wet <= 0.) return base;
  vec4 clip = mirrorMatrix * vec4(v, 1.);
  if (clip.w <= 0.) return base;
  vec2 uv = .5 + .5*clip.xy/clip.w;
  vec2 margin = min(uv,1.-uv);
  float fade = smoothstep(0.,.028,min(margin.x,margin.y));
  if (fade <= 0.) return base;
  float d = min(distance(anchors[0],v),distance(anchors[1],v));
  for (int i=0;i<8;i++) d = min(d,distance(paws[i],v));
  float spread = smoothstep(.04,2.8,d);
  vec2 r = texel*(.3 + frost*(1.35+spread*7.));
  uv += r*(vec2(rough,sheen)-.5)*.78;
  vec3 reflected = texture2D(mirror,uv).rgb*.32;
  reflected += .17*(texture2D(mirror,uv+vec2(r.x,0.)).rgb+texture2D(mirror,uv-vec2(r.x,0.)).rgb);
  reflected += .17*(texture2D(mirror,uv+vec2(0.,r.y)).rgb+texture2D(mirror,uv-vec2(0.,r.y)).rgb);
  float grazing = 1.-clamp(normalize(cameraPosition-v).y,0.,1.);
  float k = wet*(.23+.61*pow(grazing,3.))*(1.-.68*frost)*(.55+.31*rough+.14*sheen);
  return mix(base,reflected,fade*clamp(k,0.,1.));
}

${noise}
void main(){
  vec2 p = v.xz;
  float chip = noise(p*137.);
  float rough = noise(p*12.)*.33+noise(p*2.)*.36+noise(p*.6)*.31;
  float grit = .32+chip*.39+rough*.76;
  vec2 line = abs(fract((p+1.4)/3.)-.5)*3.;
  float crack = min(line.x,line.y);
  float seam = abs(p.x+.70*p.y-1.4);
  float g = 1.-.8*(1.-smoothstep(.002,.012,crack));
  vec3 cool = vec3(.12,.38,.72);
  vec3 warm = key*.2;
  float light = pool((p+vec2(1.55,.0))/vec2(2.8,1.65));
  float sheen = noise(p*vec2(3.,50.));
  vec3 c = vec3(.011,.018,.026)+cool*(.28*pool((p-vec2(2.,-5.))/vec2(5.,3.))
        +.14*pool((p-vec2(1.6,-1.))/vec2(.6+rough,7.))*sheen);
  c += warm*light*(.25+.17*sheen);
  c += warm*.20*pool((p+vec2(4.,1.))/vec2(.6+rough,7.))*sheen;
  float refl = pow(max(0.,sin(p.x*1.7+sheen*.19+1.3)),22.);
  c += cool*refl*(rough*rough+sheen*.12)*(1.-smoothstep(-3.,1.5,p.y));
  c += warm*.33*pool((p+vec2(5.1,1.))/vec2(.25+rough*.36,6.))*sheen*sheen;
  c *= (grit*.86+sheen*.24)*g;
  c += warm*.12*pool((p+vec2(1.55,.0))/vec2(2.8,1.65))*pow(chip,5.);
  c *= .5+.5*smoothstep(-.3,.32,rough-.3);
  c = polish(c, rough, sheen);
  c *= .32+.68*smoothstep(.038,.06,seam);
  c += warm*(.42+1.3*chip)*(.26+light)*(1.-smoothstep(.016,.027,abs(seam-.044)));
  for (int i=0;i<2;i++){
    vec4 body = contacts[i];
    if (body.w <= 0.) continue;
    vec2 r = (p-body.xy)/body.w;
    vec2 axis = vec2(sin(body.z),cos(body.z));
    vec2 q = vec2(dot(axis,r),dot(axis,vec2(-r.y,r.x)));
    float sh = pool(i==0 ? (q-vec2(.36,-.15))/vec2(1.96,.62) : q/vec2(2.107,.627));
    c *= pow(1.-.96*sh,2.);
  }
  for (int i=0;i<8;i++){
    vec2 d = p-paws[i].xz;
    float a = .85*smoothstep(-.48,-.08,-paws[i].y);
    c *= 1.-a*pool(d/vec2(.35,.18));
    c *= 1.-a*pool(d/vec2(.17,.11));
    c *= 1.-a*.74*pool(vec2((d.x-.36)*1.6,(d.y+d.x*.32)*6.));
  }
  float fog = smoothstep(6.,27.,distance(v,cameraPosition));
  gl_FragColor = vec4(mix(c,vec3(.069,.162,.27),fog),1.);
}`

const sky = `
varying vec3 v;
${noise}
void main(){
  vec3 ray = normalize(v-cameraPosition);
  vec2 p = vec2(atan(ray.x,-ray.z), ray.y);
  float haze = exp(-abs(p.y)*7.)*(.64 + noise(p*4.)*.4);
  float rays = noise(vec2(p.x-p.y*.5,.5)*13.);
  float slit = abs(p.x-.13);
  vec3 c = vec3(.004,.011,.021);
  c += vec3(.06,.16,.29)*haze*(.58+rays*rays);
  c += vec3(.19,.44,.73)*pool((p-vec2(.13,.01))/vec2(.32,.15));
  c += vec3(.49,.80,1.)*(1.-smoothstep(.015,.022,slit))*(1.-smoothstep(.12,.137,p.y));
  c += vec3(.12,.045,.013)*pool((p-vec2(-.92,.12))/vec2(.4,.25));
  float beam = pow(noise(vec2(45.*(p.x-.7*p.y),.2)),4.);
  c += vec3(.07,.19,.34)*beam*haze;
  c += vec3(.11,.042,.008)*pool((p+vec2(.47,-.128))/vec2(.27,.22));
  gl_FragColor = vec4(c,1.);
}`

export function floorPlane(scene: InstanceType<typeof T.Scene>) {
  const paws = Array.from({ length: 8 }, () => new T.Vector3(0, 10, 0))
  const contacts = [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)]
  const key = new T.Color()
  const floor = new T.Mesh(
    new T.PlaneGeometry(100, 100),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: floorShader,
      uniforms: {
        contacts: { value: contacts }, paws: { value: paws }, key: { value: key },
        mirrorMatrix: { value: new T.Matrix4() }, texel: { value: new T.Vector2() },
        wet: { value: 0 }, frost: { value: 0 }, mirror: { value: null },
        anchors: { value: [new T.Vector3(), new T.Vector3()] },
      },
    }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  return { paws, contacts, key, floor }
}

export function hall(scene: InstanceType<typeof T.Scene>) {
  scene.add(
    new T.Mesh(
      new T.SphereGeometry(65, 48, 24),
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader: sky,
        side: T.BackSide,
      }),
    ),
  )
  const ground = floorPlane(scene)
  scene.fog = new T.FogExp2(0x375273, 0.037)
  const steel = new T.MeshStandardMaterial({ color: 0x0c192a, metalness: 0.42, roughness: 0.56 })
  const brass = new T.MeshBasicMaterial({ color: 0xb65d22 })
  const strips = new T.MeshBasicMaterial({ color: new T.Color(7.6, 2.4, 0.32) })
  const blue = new T.MeshBasicMaterial({ color: new T.Color(1.6, 4.5, 9.0) })
  const boxes = new T.BoxGeometry()
  for (const sign of [-1, 1])
    for (const z of [-3, -9, -16]) {
      const box = (x: number, y: number, w: number, h: number, d: number, mat = steel, rz = 0, dz = 0) => {
        const b = new T.Mesh(boxes, mat)
        b.scale.set(w, h, d)
        b.position.set(sign * (x + 2.85), y, z + dz)
        b.rotation.z = sign * rz
        scene.add(b)
      }
      box(6.1, 4.5, 0.58, 9, 0.92)
      box(6.4, 3.63, 0.08, 4.25, 0.16, brass, 0, 0.62)
      box(6.1, 2.5, 0.96, 0.17, 1.22)
      box(6.05, 2.52, 0.57, 0.045, 0.08, strips, 0, 0.62)
      box(6.01, 4.9, 0.59, 0.23, 0.19, steel, 0, 0.6)
      box(6.01, 4.9, 0.49, 0.13, 0.05, strips, 0, 0.72)
      box(7.62, 2.86, 0.23, 0.2, 15, steel)
      box(7.62, 2.93, 0.18, 0.035, 15, blue)
      box(7.62, 2.31, 0.5, 0.36, 15, steel)
      box(6.1, 0.61, 1.07, 1.22, 1.48)
      box(6.1, 1.28, 1.16, 0.14, 1.55)
      box(6.1, 3.7, 0.86, 7.4, 0.15, steel, 0, 0.5)
      box(5.78, 3.7, 0.07, 4.18, 0.05, blue, 0, 0.59)
      box(4.94, 6.43, 0.58, 3.8, 0.75, steel, 0.68)
      box(1.71, 8.62, 9.16, 0.69, 0.81)
      box(6.1, 0.98, 1.1, 0.16, 1.51, brass)
      box(6.1, 1.53, 0.46, 0.085, 0.05, strips, 0, 0.59)
      box(5.67, 3.3, 0.075, 3.6, 0.15, strips, 0, -0.06)
    }
  const dust = new T.BufferGeometry()
  let seed = 391
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const motes = Array.from({ length: 1250 }, () => [random() * 20 - 10, random() * 7, -random() * 13 - 1]).flat()
  dust.setAttribute('position', new T.Float32BufferAttribute(motes, 3))
  scene.add(
    new T.Points(
      dust,
      new T.PointsMaterial({
        size: 0.024,
        color: 0xffdaac,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  )
  const bounce = new T.PointLight(0xff914c, 2.4, 5)
  bounce.position.set(-2.95, 1.72, 2.06)
  const edge = new T.PointLight(0x6bcaff, 12, 6)
  edge.position.set(2.2, 2.96, 1.8)
  scene.add(bounce, edge)
  // Collect before the runtime attaches its actors. The trusses share geometry and materials.
  const resources = new Set<{ dispose(): void }>()
  for (const item of scene.children) {
    if (item.geometry) resources.add(item.geometry)
    if (item.material) resources.add(item.material)
  }
  function dispose() {
    for (const resource of resources) resource.dispose()
    resources.clear()
  }
  return { ...ground, dispose }
}
