// Live camera treatments. Credit: VeeJay Wizard. The shader and both K2 routes use this order.
export const camTreatments = {
  normal: 'Оригинал', mono: 'Чёрно-белый', solar: 'Солнечная плазма', fire: 'Огонь', chrome: 'Хром',
  thermal: 'Тепловизор', negative: 'Негатив', neon: 'Неоновый контур', halftone: 'Растр', duotone: 'Дуотон',
} as const
export type Treatment = keyof typeof camTreatments
export const treatments = Object.keys(camTreatments) as Treatment[]
export const bodyEffect = (id: Treatment) => id === 'solar' || id === 'fire'

// Use explicit LOD for every neighbour.
export const CAMERA_TONES = `
const vec3 REC709 = vec3(.2126,.7152,.0722);

// VeeJay Wizard, after the paired magnetic poles in escape.frag and atletikaDj.frag.
// Procedural grain keeps the camera plate independent of the scenes' texture banks.
float cloud(vec2 p) {
  vec4 a = floor(p).xyxy + vec4(0.,0.,1.,1.);
  vec4 n = fract(a.xzxz * .1031 + a.yyww * .13787);
  n *= n * (n + 33.33);
  n = fract(n * n * 2.);
  vec2 f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(n.x,n.y,f.x), mix(n.z,n.w,f.x), f.y) - .5;
}
vec3 solar(vec2 c, float luma, float body) {
  vec2 size = vec2(textureSize(uCam, 0));
  vec2 p = (c-.5)*size/size.y;
  float t = uTone.y*.52;
  vec2 wind = vec2(-.37,.64)*t;
  vec2 q = p + .075*vec2(cloud(8.*p+wind), cloud(8.*p.yx-wind));
  q += .028*vec2(cloud(23.*q-wind),cloud(23.*q.yx+wind));
  float grain = cloud(94.*q+wind);
  q += .005*grain;
  vec2 a = q-vec2(.13,-.21), b = q-vec2(-.17,-.05);
  vec2 d = q-vec2(.21,.24), e = q-vec2(-.13,.33);
  float flux = atan(a.x*b.y-a.y*b.x,dot(a,b)+1e-9) + atan(d.x*e.y-d.y*e.x,dot(d,e)+1e-9);
  float path = 13.*q.y + 5.*q.x - t;
  float fan = .5+.5*cos(5.*flux+path);
  float threads = .5+.5*cos(29.*flux+3.*sin(path)+2.*t);
  float veins = 1.-smoothstep(.015,.095,abs(cloud(39.*q-wind)+.25*grain));
  float heat = .12 + .58*luma + .18*grain + .21*fan + .36*veins;
  heat += (.15+.46*fan)*pow(threads,5.);
  vec3 fire = vec3(1.68*heat,.79*heat*heat,.17*pow(heat,4.));
  vec2 r = .008*size.y/size;
  float inner = min(min(textureLod(uMask,c+vec2(r.x,0.),0.).r,textureLod(uMask,c-vec2(r.x,0.),0.).r),
                    min(textureLod(uMask,c+vec2(0.,r.y),0.).r,textureLod(uMask,c-vec2(0.,r.y),0.).r));
  return mix(min(vec3(1.),fire), vec3(1.,.87,.24), body*(1.-smoothstep(.32,.85,inner)));
}

vec3 flame(vec2 c, float y, float body) {
  vec2 size = vec2(textureSize(uCam,0));
  vec2 p = (c-.5)*size/size.y;
  // Camera Y points down. Stretch the folds vertically and advect their fine edges faster.
  float t = uTone.y;
  vec2 q = vec2(8.,4.)*p + vec2(0.,.93*t);
  q.x += 1.85*cloud(q*.84) + .6*cloud(q*2.4+vec2(0.,.55*t));
  q.y += .55*cloud(q.yx*1.35);
  float curl = cloud(q*1.9) + .37*cloud(q*4.3+vec2(0.,.9*t));
  float wick = 1.-smoothstep(.015,.23,abs(curl));
  float tongue = smoothstep(-.24,.16,cloud(q)+.38*curl);
  float rim = 1.-smoothstep(.24,.9,textureLod(uMask,c-vec2(0.,.012),0.).r);
  float heat = .032 + .98*y + (.10+.43*wick)*tongue + .35*rim*body;
  vec3 hot = vec3(smoothstep(.08,.59,heat),smoothstep(.42,.96,heat),smoothstep(.76,1.15,heat));
  return hot + vec3(.0,.018,.061)*(1.-hot.r);
}

float camLight(vec2 c) {
  return dot(textureLod(uCam,c,0.).rgb, REC709);
}

vec3 cameraTone(vec2 c, vec3 rgb, bool cutout) {
  float id = uTone.x, y = dot(rgb,REC709);
  if (id == 1.) return vec3(y);
  if (id == 2. || id == 3.) {
    // The overlay clips the result. On a whole source, a missing mask or the room must not glow as a rim.
    float body = cutout ? 1. : smoothstep(.35,.65,textureLod(uMask,c,0.).r);
    if (id == 2.) return solar(c,y,body);
    return flame(c,y,body);
  }
  if (id == 4. || id == 7.) {
    // A two-pixel relief in source space, shared by the mirror and neon edges.
    vec2 size = vec2(textureSize(uCam,0));
    vec2 d = max(vec2(1.),vec2(.0028*size.y))/size;
    float l = camLight(c-vec2(d.x,0.)), r = camLight(c+vec2(d.x,0.));
    float u = camLight(c-vec2(0.,d.y)), b = camLight(c+vec2(0.,d.y));
    vec2 slope = vec2(r-l,b-u);
    float mean = .25*(l+r+u+b);
    if (id == 4.) {
      // Reflected strip lights and a dark horizon in a cold, polished surface.
      float h = mix(mean,y,.43) + dot(slope,vec2(.16,-.38));
      float band = .5+.5*cos(14.*h+.6);
      float glint = 1.-smoothstep(.006,.062,abs(h-.292));
      vec3 metal = mix(vec3(.026,.038,.092),vec3(.81,.91,1.),band*band);
      return min(vec3(1.),metal*(.65+.72*y)+vec3(.84,.89,.93)*glint+.28*y*y);
    }
    float edge = length(slope) + 2.*abs(mean-y);
    float core = smoothstep(.085,.32,edge);
    vec3 tube = mix(vec3(.01,.87,1.),vec3(1.,.02,.56),smoothstep(.2,.48,mean));
    return min(vec3(1.),vec3(.04,.022,.12)*y + tube*smoothstep(.018,.16,edge) + .63*core);
  }
  if (id == 5.) {
    float heat = mix(y,rgb.r,.32);
    vec3 col = mix(vec3(.01,.01,.075),vec3(.22,.04,.93),smoothstep(.01,.24,heat));
    col = mix(col,vec3(.97,.015,.24),smoothstep(.2,.47,heat));
    col = mix(col,vec3(1.,.84,.012),smoothstep(.44,.68,heat));
    return mix(col,vec3(1.),smoothstep(.65,.97,heat));
  }
  if (id == 6.) return 1.-rgb;
  if (id == 8.) {
    // Screen-locked diamond grid. The transition spans one output pixel.
    float pitch = clamp(uRes.y/72.,5.,18.);
    vec2 cell = fract(mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/pitch)-.5;
    float ink = length(cell) - .62*sqrt(y);
    float dotMask = 1.-smoothstep(-.6/pitch,.6/pitch,ink);
    return mix(vec3(.04,.018,.09),vec3(1.,.82,.44)+.18*y,dotMask);
  }
  return mix(vec3(.11,.012,.37),vec3(.24,1.,.82),smoothstep(.055,.76,y));
}
`
