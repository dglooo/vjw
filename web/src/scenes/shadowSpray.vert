#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTravel, uReveal, uHats, uInk, uBass, uRecoil;
out float opacity;

// Droplets shed from the torn edge at different depths. Each launch has a
// stable address, so slowing the layer also slows gravity and the fine spray.
vec3 random3(float x) {
  vec3 p = fract(vec3(x) * vec3(.1031,.1030,.0973));
  p += dot(p,p.yzx + 33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}
void main() {
  float id = float(gl_VertexID) + 1.;
  vec3 r = random3(id);
  float clock = uTravel * (.36 + .6*r.y) + r.z;
  vec3 seed = random3(id+113.*floor(clock));
  float t = fract(clock);
  float leap = smoothstep(.08,.74,uReveal);
  float tear = 4.*leap*(1.-leap);
  float fine = 1.-r.x;
  float lift = seed.y*2.-1.;
  float pressure = .19+.61*leap+.34*tear+.15*uHats*fine;
  vec3 p = vec3(.84+.26*seed.x,.48+.29*seed.x,0.);
  p += vec3(-.7-.68*r.y,lift*.95,(seed.z-.5)*1.52) * t * pressure;
  p.y -= (.15+.35*leap)*t*t;
  p.x -= .04*uRecoil*(1.-t);
  float focal = 1.8 / (1.8 - p.z);
  vec2 scale = min(uRes.y,uRes.x*9./16.) / uRes;
  vec2 pos = (p.xy-vec2(.88889,.5)) * focal;
  gl_Position = vec4(pos*2.*scale,0.,1.);
  float size = (.0013+.013*pow(r.x,13.))*focal*(.75+.42*leap+.23*uBass);
  gl_PointSize = max(1.3,size*uRes.y*scale.y);
  float count = uInk*(.12+.56*leap+.27*tear+.28*fine*uHats);
  opacity = smoothstep(0.,.12,t)*(1.-smoothstep(.72,1.,t))*(1.-smoothstep(count,count+.1,r.z));
  opacity *= smoothstep(.06,.17,pos.y+.5);
}
