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

// Rotate into the incident face, with xy tangent and z normal to the sheet.
vec3 chart(vec3 p, vec3 times) {
  return times.x>=max(times.y,times.z) ? p.zyx : times.y>=times.z ? p.xzy : p;
}

float repeatDist(float x, float pitch) {
  return abs(fract(x/pitch+.5)-.5)*pitch;
}

float pin(float r, float size, float px) {
  float bulb = strip(r,size,px);
  return bulb*(1.33+.32*uSpark)+.41*bell(r*69.)+.11*bell(r*36.);
}

// The four crossbars retract into the outer girders. Follow the ray through
// the full thickness of its opening before showing anything behind the frame.
vec4 truss(vec2 uv, vec2 slope, float side, float px, float cut) {
  float opening = .305+.667*uOpen;
  vec2 s = abs(uv);
  slope *= mix(vec2(-1.),vec2(1.),step(0.,uv));
  vec2 outer = step(opening,s);
  vec2 lower = mix(vec2(-opening+.032),vec2(opening+.032),outer);
  vec2 upper = mix(vec2(min(opening-.032,.889)),vec2(.889),outer);
  vec2 left = s-lower, right = upper-s;
  vec2 dist = min(left,right);
  vec2 unit = inversesqrt(1.+slope*slope);
  float front = lo(dist);
  vec2 wall = min(left/max(-slope,.0001),right/max(slope,.0001));
  float h = clamp(lo(wall),0.,.087);
  vec2 rear = s+.087*slope;
  float clear = min(lo(dist*unit),lo(min(rear-lower,upper-rear)*unit));
  float opacity = 1.-smoothstep(-px,px,clear);

  bool across = dist.x<dist.y;
  float along = across ? uv.y : uv.x;
  float x = across ? s.x : s.y;
  bool rim = x>.889;
  float d = rim ? 1.-x : abs(x-opening);
  float lane = rim ? d-.051 : d;
  float joint = repeatDist(along+.167,.334);
  float key = bell((along+.36*sin(.63*uClock+side))*2.2);
  float brushed = hash(floor(vec2(along*32.,d*437.)));
  float face = (1.-.27*side)*(.14+.21*key+.073*brushed);
  face += .34*strip(front+.008,.0038,px)+.28*strip(d-.009,.0028,px);
  face *= .26+.74*smoothstep(.003,.008+px,joint);
  face *= .22+.78*smoothstep(.009,.018,abs(lane));
  float channel = (1.-smoothstep(.105,.126,joint))*strip(lane,.0045,px);
  float rivet = length(vec2(lane,joint-.143));
  face *= smoothstep(.008,.014,rivet);
  float chase = .5+.5*sin(5.*along+1.9*side-.95*uFlow);
  float tape = channel*(.31+.73*chase) + pin(rivet,.0085,px);
  vec3 lamp = mix(ice,red,uOpen*(rim ? .32 : .84));
  vec3 metal = steel*face + lamp*tape;
  if (rim) {
    float collar = abs(abs(along)-.854);
    float stud = length(vec2(d-.052,collar));
    float edge = strip(collar-.032,.0038,px);
    float bolt = strip(stud-.012,.0027,px);
    float clampLight = .21+.19*key+.13*brushed+.39*edge+.42*bolt-.2*bell(115.*stud);
    metal = mix(metal,ice*clampLight,1.-smoothstep(.034,.039+px,collar));
    metal += red*uOpen*(.21+.41*chase)*bell((d-.091)*102.);
  }

  // Machined lips, transverse braces, recessed bus and ceramic LEDs.
  vec2 q = s+h*slope;
  float path = wall.x<wall.y ? q.y : q.x;
  float brace = repeatDist(path+abs(h-.047)*1.7,.15);
  float socket = length(vec2(h-.057,repeatDist(path,.075)));
  float inner = .18*bell(80.*(h-.021))+.082*strip(brace,.006,px);
  float recess = strip(h-.037,.0025,px)+.33*strip(h-.081,.002,px);
  vec3 lining = steel*(.036+inner) + lamp*(.52*pin(socket,.0068,px)+.43*recess);
  vec3 c = mix(metal,lining,smoothstep(-px,px,lo(dist*unit)));
  c += ice*(.38+.36*key)*strip(front,.0032,px);
  c += red*uOpen*(.14*bell(front*30.)+uLaser*.74*bell(cut*28.));
  return vec4(c,opacity);
}

// A solid rotor with a stepped light well. Signed slab intervals allow a full
// turn even when the eye moves through the extension of a side face.
vec3 rotor(vec3 eye, vec3 ray, float px, vec3 behind, out float stop) {
  eye -= vec3(.067*sin(.76*uClock),.105+.031*sin(.85*uFlow),.054*cos(.59*uClock));
  float turn = .31*uClock + .18*sin(.74*uFlow);
  mat2 spin = mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
  float roll = .29*sin(.76*uClock)+.085*cos(.82*uFlow);
  mat2 tilt = mat2(cos(roll),-sin(roll),sin(roll),cos(roll));
  eye.xz = spin*eye.xz;
  ray.xz = spin*ray.xz;
  eye.xy = tilt*eye.xy;
  ray.xy = tilt*ray.xy;
  vec3 v = max(abs(ray),.0001);
  vec3 scale = edgeScale(v), t = -eye*sign(ray)/v;
  float radius = .244+.157*uOpen+.044*uBass+.017*sin(1.88*uFlow);
  vec3 a = t-radius/v;
  vec2 box = frame(a,t+radius/v,scale);
  stop = box.x>0. ? hi(a) : 100.;
  vec3 hue = mix(ice,red,uOpen);
  if (box.x < -px) return behind+hue*.21*bell(26.*box.x);

  vec2 uv = chart(eye+hi(a)*ray,a).xy;
  float d = min(box.x,box.y);
  float rim = radius-max(abs(uv.x),abs(uv.y));
  float along = abs(uv.x)>abs(uv.y) ? uv.y : uv.x;
  float key = bell(5.*(uv.x+uv.y+.1*sin(uClock)));
  float panel = (.18+.29*key)*(1.-smoothstep(.014,.056,rim));
  float slot = smoothstep(.002,.009,repeatDist(along,.075));
  float socket = length(vec2(repeatDist(along,.075),rim-.031));
  vec3 glass = steel*(.029+.038*key+panel*slot);
  glass += hue*(.58+.42*uOpen)*(.54*led(d,.0052,px)+.21*bell(26.*d)+.27*bell(50.*(rim-.049)));
  glass += ice*(.59*pin(socket,.0065,px)+.54*slot*strip(d,.0042,px));
  for (int i=0; i<4; i++) {
    float f = (float(i)+fract(.44*uFlow))*.25;
    float r = radius*.84*(1.-f);
    vec2 inner = frame(t-r/v,t+r/v,scale);
    float edge = min(inner.x,inner.y);
    float fade = smoothstep(0.,.18,f)*(1.-smoothstep(.37,.98,f));
    float line = mix(.86*strip(edge,.004,px)+.12*bell(89.*edge),led(edge,.0057,px),uOpen);
    glass += fade*(hue*line+ice*.51*uOpen*strip(edge,.003,px));
  }
  return mix(behind,glass,smoothstep(-px,px,box.x));
}

// Ten ranks of ten strings, each strung with ten LED spheres. The grid
// makes the nearest bulb in each rank a direct lookup. Project the actual
// sphere centre onto this ray, then composite the ranks back to front.
vec3 installation(vec3 eye, vec3 ray, vec2 span, float px, float plane) {
  vec3 back = eye+span.y*ray;
  vec3 end = abs(back);
  float rib = 2.-end.x-end.y-end.z+lo(end);
  vec3 c = steel*(.012+.29*led(rib-.061,.005,px));
  c += red*uOpen*uLaser*.48*led(back.y-plane,.003,px);
  float stop;
  c = rotor(eye,ray,px,c,stop);
  float transmission = stop<span.y ? .47+.22*uOpen : 1.;
  bool flip = eye.x>eye.z;
  vec3 o = flip ? eye.zyx : eye, d = flip ? ray.zyx : ray;
  vec3 unit = normalize(d);
  float view = abs(d.z)*inversesqrt(d.x*d.x+d.z*d.z);
  float sweep = 1.23*uFlow;
  const float pitch = .18;
  for (int i=0; i<10; i++) {
    float z = (float(i)-4.5)*pitch;
    float t = (z-o.z)/d.z;
    if (t<span.x || t>min(stop,span.y)) continue;
    vec2 p = o.xy+t*d.xy;
    float x = clamp(floor(p.x/pitch),-5.,4.)*pitch+.09;
    vec2 site = flip ? vec2(z,x) : vec2(x,z);
    float phase = dot(site,vec2(3.9,2.71))+sweep;
    float h = .37*sin(phase)+.19*cos(phase-.59*sweep-5.*site.y);
    float jig = h*(.026+.043*uOpen);
    float y = clamp(floor((p.y-jig)/pitch),-5.,4.)*pitch+.09+jig;
    vec3 delta = vec3(p-vec2(x,y),0.);
    float r = length(delta-unit*dot(unit,delta));
    float tube = abs(p.x-x)*view;
    float power = bell((y-h)*6.9);
    float scan = uOpen*uLaser*bell((y-plane)*18.);
    float pulse = .5+.5*sin(phase-5.3*y);
    float radius = .009+.005*power+.002*pulse;
    float depth = 1.-.69*smoothstep(.13,2.35,t-span.x);
    float bright = .27+.48*pulse+.41*power;
    float hot = uOpen*(.68+.31*sin(phase+6.3*y));
    vec3 hue = mix(ice,red,hot);
    float bulb = pin(r,radius,px);
    float bead = strip(r,.0058,px);
    vec3 glow = hue*bright*bulb + ice*bead*(.39+.63*power+.86*scan);
    float sheath = 1.-smoothstep(.015,.068+.04*uBass,abs(p.y-h));
    vec3 cable = steel*.13 + hue*(sheath*(.66+.27*pulse)+.34*power);
    cable += red*uLaser*uOpen*1.34*bell((p.y-plane)*31.);
    glow += cable*(strip(tube,.0026,px)+.13*bell(tube*92.));
    c *= 1.-.78*transmission*strip(r,.011,px);
    c += depth*transmission*glow;
  }
  float y = eye.y+span.x*ray.y-plane;
  float laser = .57*led(y,.0036,px)+.11*bell(21.*y);
  c += uLaser*uOpen*(red*laser+vec3(.64,.25,.14)*strip(y,.0017,px));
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
    vec3 dir = chart(ray,a);
    vec2 uv = chart(p,a).xy;
    float side = a.x>=range.x ? 1. : a.y>=range.x ? 1.62 : 0.;
    vec4 shell = truss(uv,dir.xy/abs(dir.z),side,px,p.y-slice);
    vec3 field = shell.rgb;
    if (shell.a < 1.) {
      vec3 inner = installation(eye,ray,range,px,slice);
      field = mix(inner,field,shell.a);
    }
    color = mix(color,field,smoothstep(-px,px,edge.x));
  }
  float rail = led(rim,.0025,px);
  color += ice*rail*(.41+.14*uSpark);
  color += mix(steel,red,uOpen)*uHaze*.042*bell(8.*rim);
  outColor = vec4(color,1.);
}
