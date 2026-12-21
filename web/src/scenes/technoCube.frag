#version 300 es
// Технокуб · original VeeJay Wizard. Analytic intersections in installation coordinates.
precision highp float;
uniform vec2 uRes;
uniform vec3 uLens;
uniform vec4 uAngles;
uniform float uOpen, uClock, uFlow, uSpark, uBass, uLaser, uHaze;
out vec4 outColor;

const vec3 ice = vec3(.83, .924, 1.);
const vec3 steel = vec3(.56, .665, .764);
const vec3 red = vec3(1., .026, .014);

float lo(vec2 v) { return min(v.x,v.y); }
float lo(vec3 v) { return min(v.x,min(v.y,v.z)); }
float hi(vec3 v) { return max(v.x,max(v.y,v.z)); }
float bell(float d) { return 1./(1.+d*d); }
float strip(float d, float width, float px) {
  return (1.-smoothstep(max(0.,width-.62*px),width+.62*px,abs(d))) * min(1.,2.5*width/px);
}
float led(float d, float width, float px) {
  return 1.36*strip(d,width,px) + .32*bell(65.*d) + .084*bell(21.*d);
}

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.11369,.13787));
  q += dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float mist(vec2 p) {
  vec2 i = floor(p), f = smoothstep(0.,1.,fract(p));
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}

// Distances to the projected silhouette and the three front creases.
// a and b are ray times at the near and far planes on each axis.
vec2 frame(vec3 a, vec3 b, vec3 scale) {
  vec3 rim = min(b-a.yzx,b.yzx-a)*scale;
  vec3 gap = hi(a)-a;
  return vec2(lo(rim),lo((gap+gap.yzx)*scale));
}
vec3 edgeScale(vec3 v) {
  return v*v.yzx*inversesqrt(v*v+v.yzx*v.yzx);
}

// Each module has four tapered walls. Intersect all four, then put real
// light bars on the first hit so the outer lip occludes the deep reflections.
vec3 moduleLight(vec2 uv, vec2 slope, float px, float side) {
  vec2 id = clamp(floor(1.5*uv+.5),-1.,1.);
  vec2 st = uv-(2./3.)*id;
  vec2 angle = inversesqrt(1.+slope*slope);
  float lip = lo((.273-abs(st))*angle);
  float seam = lo((1./3.-abs(st))*angle);
  float grain = hash(floor(uv*vec2(515.,181.)));
  float key = bell((uv.x+.43*uv.y+.15)*2.1);
  float metal = (.026+.065*key+.052*grain)*(.94-.37*side);
  metal *= .39+.61*smoothstep(.002,.006+px,seam);
  metal += (.14+.25*grain)*strip(seam-.009,.0017,px);
  metal += (.26+.32*key)*strip(lip+.012,.002,px);

  vec4 wall = max(vec4(slope,-slope)+.446,.0001);
  vec4 depth = (.273-vec4(st,-st))/wall;
  vec2 hit = min(depth.xy,depth.zw);
  float z = clamp(lo(hit),0.,.61);
  vec2 w = mix(wall.xy,wall.zw,step(depth.zw,depth.xy))*angle;
  float normal = hit.x<hit.y ? w.x : w.y;
  vec2 corner = (.273-.446*z-abs(st+slope*z))*angle;
  float rail = max(corner.x,corner.y);

  float phase = 1.53*id.x + 2.32*id.y + side - .77*uClock;
  float wave = .5+.5*cos(phase+6.2*z-.35*uFlow);
  float power = (.23+.94*wave*wave+.18*uSpark)*(.98-.36*side);
  float depthFade = (1.-smoothstep(.18,.62,z))*smoothstep(.0,.043,z);
  float r = abs(fract(z/.119+.148*uFlow+.06*phase)-.5)*.119*normal;
  float bar = led(r,.0052,px)*depthFade;
  float line = led(rail,.0033,px)*(.3+.6*wave)*(1.-smoothstep(.08,.58,z));
  float light = (bar+line)*power;
  float rim = led(lip,.0045,px)*(.23+.62*power);
  vec3 lamp = mix(ice,red,uOpen*.94);
  vec3 body = mix(steel*metal,steel*(.009+.021*power)+lamp*light,smoothstep(-px,px,lip));
  return body + lamp*rim;
}

// The core has its own yaw. Travelling nested frames shrink into the glass.
vec3 infinityCore(vec3 eye, vec3 ray, float px, vec3 behind) {
  float turn = .125+.166*sin(.77*uClock)+.067*sin(.58*uFlow);
  mat2 spin = mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
  eye.xz = spin*eye.xz;
  ray.xz = spin*ray.xz;
  vec3 v = max(-sign(eye)*ray,.0001);
  vec3 scale = edgeScale(v), t = abs(eye)/v, halfTime = 1./v;
  float radius = .425+.058*uBass+.024*sin(1.88*uFlow);
  vec2 box = frame(t-radius*halfTime,t+radius*halfTime,scale);
  float d = min(box.x,box.y);
  float face = smoothstep(-px,px,box.x);
  vec3 glass = mix(behind,vec3(.015,.008,.009)+.19*red*bell(11.*d),face);
  float light = led(d,.0085,px);
  glass += red*(light+.47*bell(29.*d)+.18*bell(8.*d));
  glass += ice*strip(d,.0041,px)*(.84+.21*uSpark);
  if (box.x <= 0.) return glass;

  for (int i=0; i<5; i++) {
    float f = (float(i)+fract(.69*uFlow))/5.;
    float r = radius*(1.-f);
    vec2 inner = frame(t-r*halfTime,t+r*halfTime,scale);
    float edge = min(inner.x,inner.y);
    float fade = smoothstep(0.,.17,f)*(1.-smoothstep(.24,1.,f));
    float stripLight = led(edge,.005,px);
    glass += (red + vec3(.08,.19,.115)*bell(14.*(f-.34))) * fade * stripLight;
  }
  return glass;
}

// Look through a bank of suspended light bars. Each rank intersects the
// sight line at a different depth. The wave travels along both grid axes.
vec3 bank(vec3 eye, vec3 ray, vec2 span, float px, float plane) {
  vec3 c = vec3(.008,.006,.008);
  float stepZ = 1./ray.z;
  float view = inversesqrt(1.+ray.x*ray.x*stepZ*stepZ);
  for (int i=0; i<9; i++) {
    float z = -.92+.23*float(i);
    float t = (z-eye.z)*stepZ;
    if (t<span.x || t>span.y) continue;
    vec3 p = eye+t*ray;
    float side = max(abs(p.x),abs(p.y));
    float x = clamp(floor(p.x/.23+.5),-4.,4.)*.23;
    float h = .36*sin(3.5*x+2.73*z+1.67*uFlow)+.22*sin(4.2*z-1.36*uFlow);
    float y = abs(p.y-h);
    float dx = abs(p.x-x)*view;
    float gate = 1.-smoothstep(.08,.21+.16*uBass,y);
    float tip = bell((y-.23)*29.);
    float depth = .38+.58*(1.-smoothstep(.18,1.98,t-span.x));
    float rail = abs(abs(p.y)-.865);
    float line = led(dx,.005,px);
    float strand = .18+.55*gate+.43*tip;
    vec3 bulbs = red*strand + ice*(.66*tip+.48*bell(68.*rail));
    float cut = abs(p.y-plane);
    float edge = 1.-smoothstep(.94,1.,side);
    vec3 pair = bulbs*line + red*led(rail,.0029,px)*.33;
    pair += uLaser*line*bell(8.*cut)*vec3(.73,.19,.12);
    c *= 1.-.74*strip(dx,.006,px)*edge;
    c += pair*edge*depth;
  }
  return c;
}

vec3 inside(vec3 eye, vec3 ray, vec2 span, float px, float plane) {
  vec3 front = eye+span.x*ray, back = eye+span.y*ray;
  vec3 c = bank(eye,ray,span,px,plane);
  // A luminous cross section catches the rear face, the core, then the lip.
  float rear = back.y-plane;
  c += uLaser*red*(.66*led(rear,.005,px)+.23*bell(7.*rear));
  c = infinityCore(eye,ray,px,c);
  float y = front.y-plane;
  float volume = smoothstep(-.026,.026,-y)*smoothstep(-.026,.026,rear);
  float burn = led(y,.007,px)+.33*bell(19.*y)+.16*bell(7.*y);
  c += uLaser*(red*(burn+.137*volume) + vec3(.88,.48,.31)*strip(y,.0037,px))*(1.+.18*uSpark);
  // A soft shoulder keeps coincident ranks distinct on the strongest bass peaks.
  vec3 excess = max(c-.74,0.);
  return min(c,.74)+.26*excess/(.26+excess);
}

vec3 atmosphere(vec2 q, float plane, float px) {
  float path = q.y - plane;
  vec2 p = 2.7*vec2(q.x,path*2.) - vec2(.052,.017)*uClock;
  float smoke = .49*mist(p)+.32*mist(2.35*p)+.19*mist(5.1*p);
  float spill = bell((q.y+.36*q.x)*1.9) * bell(length(q)*.8);
  float drape = bell((length(q)-1.19)*2.7);
  float white = (.006+.079*spill+.082*drape)*smoke*smoke;
  float flare = .63*strip(path,.0041,px)+.2*bell(42.*path)+.083*bell(12.*path);
  float attenuation = bell((abs(q.x)-1.27)*1.73);
  float scatter = bell(3.7*path)*smoke*smoke;
  vec3 c = steel*white*uHaze;
  c += red*uOpen*attenuation*(uLaser*flare + uHaze*(.37*scatter+.064*drape));
  return c;
}

void main() {
  float span = min(uRes.y,.92*uRes.x)*uLens.y;
  vec2 q = (gl_FragCoord.xy-.5*uRes)/span+vec2(0.,uLens.z);
  float sy = uAngles.x, cy = uAngles.y, sp = uAngles.z, cp = uAngles.w;
  vec3 forward = vec3(sy*cp,-sp,cy*cp);
  vec3 eye = uLens.x*forward;
  vec3 ray = -forward + vec3(cy,0.,-sy)*q.x + vec3(sy*sp,cp,cy*sp)*q.y;
  vec3 v = max(-sign(eye)*ray,.0001);
  vec3 a = (abs(eye)-1.)/v, b = (abs(eye)+1.)/v;
  vec2 edge = frame(a,b,edgeScale(v));
  float rim = min(edge.x,edge.y);
  vec2 range = vec2(hi(a),lo(b));
  float px = clamp(range.x,uLens.x-1.74,uLens.x+1.74)/span;
  float slice = uOpen*(.35*sin(1.07*uFlow)+.145*cos(.89*uClock));
  // Outside the rig continue the plane through the two opposite side corners.
  float level = slice*cp/(uLens.x+slice*sp);
  float slope = (sy-cy)/(sy+cy)*(sp+level*cp);
  vec3 color = atmosphere(q*uLens.x,(level+slope*q.x)*uLens.x,px);
  if (edge.x > -px) {
    vec3 p = eye+range.x*ray;
    vec3 local = p.xyz, dir = ray;
    float side = 0.;
    if (a.x>=range.x) {
      local = p.zyx;
      dir = ray.zyx;
      side = 1.;
    } else if (a.y>=range.x) {
      local = p.xzy;
      dir = ray.xzy;
      side = 1.67;
    }
    float cut = min(.948*uOpen-abs(p.y),rim-.04);
    vec3 field = vec3(0.);
    if (cut < px || uOpen==0.) {
      field = moduleLight(local.xy,dir.xy/abs(dir.z),px,side);
    }
    if (uOpen>0.) {
      float open = smoothstep(-px,px,cut);
      if (open>0.) {
        field = mix(field,inside(eye,ray,range,px,slice),open);
      }
      float line = led(cut,.004,px)+.22*bell(27.*cut);
      field += uOpen*red*line;
    }
    color = mix(color,field,smoothstep(-px,px,edge.x));
  }
  float rail = led(rim,.0042,px);
  color += mix(ice,vec3(1.,.86,.8),uOpen)*rail*(.88+.23*uSpark);
  color += mix(steel,red,uOpen)*uHaze*.049*bell(8.*rim);
  outColor = vec4(color,1.);
}
