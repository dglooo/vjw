#version 300 es
precision highp float;
uniform vec3 uFeet[8];
uniform float uPluck[8];
uniform float uTime, uOpen, uLeap, uShock, uSilk, uLens, uPixel;
uniform vec2 uFrame;
uniform bool uDew;
out vec2 vUv;
flat out float vWidth;

float rand(float x) { return fract(sin(x*146.71+1.85)*852.37); }
vec3 pin(int i) {
  if (i==0) return uFeet[0];
  if (i==1) return uFeet[1];
  if (i==2) return uFeet[3];
  if (i==3) return uFeet[2];
  if (i==4) return vec3(-184.,-522.,-180.);
  if (i==5) return vec3(-7.,-599.,-158.);
  if (i==6) return vec3(529.,-509.,-175.);
  if (i==7) return uFeet[4];
  if (i==8) return vec3(862.,-43.,-210.);
  if (i==9) return uFeet[5];
  if (i==10) return uFeet[6];
  if (i==11) return uFeet[7];
  if (i==12) return vec3(-147.,493.,-183.);
  return vec3(-428.,442.,-191.);
}

vec3 thread(int strand, float t) {
  int row = strand/14, i = strand%14;
  vec3 hub = vec3(41.,13.,-270.+uOpen*174.+104.*uLeap);
  vec3 a = pin(i), b = pin((i+1)%14);
  float r = row==1 ? .745 : row==2 ? 1. : 1.32;
  float radial = t*2.5;
  vec3 p = row==0 ? mix(hub,a,radial) : mix(hub,mix(a,b,t),r);
  // Continue a tie line beyond its foot without crossing the lens plane.
  if (row==0 && radial>1.) p.z = a.z;
  float sag = sin(3.141593*t);
  if (row!=0) p.y += sag*length(a-b)*(.073+.104*rand(float(strand)))*(1.-.55*uOpen);
  int index = i==0 ? 0 : i==1 ? 1 : i==2 ? 3 : i==3 ? 2 : i==7 ? 4 : i==9 ? 5 : i==10 ? 6 : 7;
  float dist = length(p-hub);
  float wave = max(0.,uShock - dist*.00041);
  float impact = sin(wave*72.) * exp(-wave*8.);
  float quiver = row==0 ? sin(6.283185*radial) : sag;
  float bend = 23.*impact + sin(uTime*2.+float(i))*.97 + uLeap*36.*sin(.011*dist+uTime*24.);
  bend += 19.*uPluck[index]*sin(14.*t+uTime*51.);
  p.xy += vec2(.68,1.)*uSilk*quiver*bend;
  return p;
}

vec2 project(vec3 p) { return p.xy/(1.-p.z/uLens); }
void main() {
  int n = gl_InstanceID;
  int strand = uDew ? n/7 : n;
  float id = float(n);
  float x = (gl_VertexID%2==0) ? -1. : 1.;
  float y = (gl_VertexID<2) ? -1. : 1.;
  float t = uDew ? (float(n%7)+.21+.62*rand(id)) / 7. : float(gl_VertexID/2)/40.;
  vec3 p = thread(strand,t);
  vec2 q = project(p);
  if (uDew) {
    float size = rand(id+471.);
    float radius = 2.1 + 4.*size*size + 12.5*pow(size,12.);
    q += vec2(x,y+.44)*radius;
    vUv = vec2(x,y);
    vWidth = radius;
  } else {
    vec2 tangent = project(thread(strand,t+.001))-q;
    vWidth = strand<14 ? mix(.95,2.68,rand(id)) : mix(.41,.91,rand(id));
    vWidth *= 1.+.8*abs(uLeap);
    vUv = vec2(x*(vWidth+uPixel),t);
    q += vUv.x*normalize(vec2(-tangent.y,tangent.x));
  }
  gl_Position = vec4(q*uFrame, -p.z*.00059, 1.);
}
