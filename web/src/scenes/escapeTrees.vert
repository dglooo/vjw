#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTravel, uTime, uBend, uKick, uScale, uWave, uForce;
uniform vec2 uOrigin;
uniform sampler2D uMask, uNoise;
uniform vec4 uFit;
uniform int uCols;
out vec2 uv;
flat out float light;

float silhouette(vec2 pos) {
  vec2 st = pos*uFit.xy+uFit.zw;
  vec2 b = min(st,1.-st);
  return smoothstep(0.,.015,min(b.x,b.y))*textureLod(uMask,st,0.).r;
}

void main() {
  float aspect = uRes.x/uRes.y;
  float stepX = .034;
  float start = floor((uTravel-.5*aspect-.14)/stepX);
  vec2 cell = vec2(float(gl_InstanceID%uCols)+start,float(gl_InstanceID/uCols));
  vec2 a = textureLod(uNoise,(cell+.5)/256.,0.).rg;
  vec2 b = textureLod(uNoise,(cell+90.5)/256.,0.).rg;
  vec2 c = textureLod(uNoise,(cell+124.5)/256.,0.).rg;
  vec2 world = (cell+1.48*a)*vec2(stepX,.023) - vec2(0.,.05);
  vec2 pos = world - vec2(uTravel,0.);
  float slope = .015*sin(world.x*5.3 + world.y*10.);
  pos.y += slope;
  float creek = .81+.22*cos(world.x*2.87)+.034*sin(world.x*15.)+.016*sin(world.x*37.)+.009*sin(world.x*82.);
  float h = .097+.068*b.x+.021*sin(world.x*8.+world.y*21.);
  float bank = pos.y-creek;
  if (bank>-.009) h = min(h,max(0.,bank-.007+.018*c.y));
  vec2 d = vec2(float(gl_VertexID&1), float(gl_VertexID>>1));
  uv = (d+floor(vec2(c.x,c.y)*vec2(3.999,1.999)))*vec2(.25,.5);
  vec2 shade = pos - vec2(0.,h*.56);
  vec2 e = vec2(.046,0.);
  vec2 away = vec2(silhouette(shade-e)-silhouette(shade+e),
                   silhouette(shade-e.yx)-silhouette(shade+e.yx));
  float lean = -.08+.16*b.y + .051*sin(7.*world.x + 3.1*uTime + 3.7*world.y);
  lean += .165*pos.x-.17*uBend;
  vec2 wake = shade-uOrigin;
  float radius = length(wake);
  float roll = (1.-uWave)*(1.-smoothstep(.0,.094,abs(radius-uWave*.78)));
  vec2 gust = (.032*roll*wake/(radius+.001)-vec2(.006*uKick,0.))*uForce;
  pos += vec2((d.x-.5)*(.49+.18*c.x)*h, (d.y-1.)*h);
  pos += (1.-d.y)*(vec2(lean*h,0.)+away*(.011+.015*uBend)*uScale+gust);
  float n = textureLod(uNoise,(world*6.5+vec2(.4*uTime,0.))/256.,0.).r;
  light = (.81+.62*b.x)*(.69+.57*n);
  gl_Position = vec4(pos.x*2./aspect, 1.-2.*pos.y, 0.,1.);
}
