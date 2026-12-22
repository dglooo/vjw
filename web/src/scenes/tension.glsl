#version 300 es
precision highp float;
precision highp int;

uniform vec2 uRes, uWave;
uniform float uClock, uOpen, uTwist, uPunch, uGap, uBass;

const float pi = 3.14159265;
const float bend = .735, rail = 1.19, bar = .309;
const float pitch = 2. * (rail + bend - bar);
const float camera = 4.6;

mat2 spin(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c,s,-s,c);
}

// Compression runs away from the loaded centre. Both members of an
// interlock bend on the same spine, retaining their points of contact.
float impact(float x) {
  float age = uWave.x - .041 * abs(x);
  return smoothstep(-.043,0.,age) * uWave.y * cos(29.*age) * exp(-9.*max(age,0.));
}
float roll(float link) {
  return uTwist + link * pi*.5 + min(1.,abs(link)) *
    (.11*sin(1.43*uClock+link) + .13*impact(link*pitch));
}
mat3 view() {
  float yaw = .56 + .081*sin(.48*uClock-.4) + .043*uBass;
  float slope = .332 + .044*sin(.62*uClock+.68) + .034*uPunch;
  mat2 y = spin(-yaw), z = spin(slope);
  return mat3(z[0]*y[0].x,y[0].y, z[1],0., z[0]*y[1].x,y[1].y);
}
vec3 mount(vec3 p, float link, float side) {
  p.yz = spin(roll(link)) * p.yz;
  p.x += pitch*link + side*uGap;
  float pulse = impact(p.x);
  p.y += .098*pulse + (.069+.06*uBass)*sin(uClock*1.37+p.x*.74)
       + (.16*uBass-.093)*cos(.7*p.x) + side*.068*uOpen*sin(3.1*uClock);
  p.z += .106*pulse + .063*cos(uClock*.94+p.x) + side*.059*uOpen;
  return view()*p;
}
vec4 project(vec3 p) {
  float d = camera-p.z;
  float zoom = 1.303 + .065*uOpen + .037*sin(.63*uClock) + .044*uPunch;
  vec2 scale = 2.*min(uRes.y, uRes.x*.77)/uRes;
  vec2 xy = zoom*p.xy + d*vec2(.047,.021);
  return vec4(scale*xy,1.02*d-.82,d);
}
