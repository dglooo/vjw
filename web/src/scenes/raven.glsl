#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uTime, uWing, uStroke, uWind, uSub, uHats, uRecoil, uBass, uOpen, uSurge;

mat2 turn(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}

float scale() {
  return min(uRes.y/978.,uRes.x/1724.);
}

vec3 flap(vec3 p) {
  float side=sign(p.x-836.);
  p.x=abs(p.x-836.);
  float x=p.x, fold=1.-uOpen;
  float phase=uWing-.065*side;
  float flapSize=(.078+.121*fold)*uStroke;
  float power=sin(phase)+uRecoil*.36;
  // The primaries twist and trail the wrist. The elbow folds back in Z.
  vec3 wrist=vec3(412.,223.,-18.);
  float hand=smoothstep(355.,544.,x);
  p-=wrist;
  p.xy=turn(hand*(.87*fold+.12*fold*sin(phase-1.)+.044*sin(phase-1.3)*uStroke))*p.xy;
  p.xz=turn(hand*(-.99*fold+.15*cos(phase-.8)))*p.xz;
  p+=wrist;
  vec3 elbow=vec3(241.,286.,-46.);
  float forearm=smoothstep(192.,315.,x);
  p-=elbow;
  p.xy=turn(forearm*(-.39*fold+.042*sin(phase-.61)*uStroke))*p.xy;
  p.xz=turn(forearm*(.54*fold+.084*sin(phase-.26)))*p.xz;
  p+=elbow;
  vec3 root=vec3(67.,321.,0.);
  float arm=smoothstep(52.,143.,x);
  p-=root;
  p.xz=turn(arm*(-.56*fold-.084*uBass+.07*cos(phase)))*p.xz;
  p.xy=turn(arm*(.42*fold+.097+flapSize*power-.041*uBass))*p.xy;
  p+=root;
  p.x=836.+side*p.x;
  return p;
}

vec3 fly(vec3 p) {
  p.xy-=vec2(836.,470.);
  p.xz=turn(.062*sin(uTime*.79)+.035*cos(uWing*.5))*p.xz;
  p.xy=turn(.023*sin(uTime*.86)+.011*cos(uWing))*p.xy;
  p.z+=68.*uSub-288.*(1.-uOpen);
  p.x+=18.*sin(.94*uTime);
  p.y+=14.*(1.-uOpen)-12.*sin(uWing-.94)-8.*uRecoil+5.*sin(uTime*.72);
  return p;
}

vec4 project(vec3 p) {
  return vec4(p.xy*vec2(2.,-2.)*scale()/uRes,-p.z/1600.,1.-p.z/5200.);
}
