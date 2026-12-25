precision highp float;
uniform vec4 uStrokes;
uniform float uFlow, uPressure, uStroke, uWake, uOpen, uClock;
const vec2 source = vec2(11.,-471.);

// Signed distance to an outgoing wave packet in the horizontal river plane.
// Height, slope and crest strength drive geometry, reflection and scatter.
vec3 ring(float d, float k, float width) {
  float env = exp2(-d*d/(width*width));
  float crest = cos(d*k);
  return vec3(crest,-sin(d*k),max(0.,crest)*max(0.,crest))*env;
}
vec4 waves(vec2 q) {
  float r = length(q);
  float age = mod(uClock+.24,2.3);
  vec3 w = .51*ring(r-age*116.,.52,21.)*smoothstep(0.,.13,age)*exp(-1.4*age);
  // A fine train of ripples persists at the drip point between the larger impacts.
  float fine = .97*r-12.3*uClock;
  float fade = (1.-smoothstep(3.,46.,r))*(.84+.16*sin(3.*uClock-.12*r));
  float glint = max(0.,cos(fine));
  w += fade*vec3(.23*cos(fine),.38*sin(fine),1.45*glint*glint*glint);
  for (int i=0; i<4; ++i) {
    float t = uStrokes[i];
    float a = smoothstep(0.,.043,t)*(1.-smoothstep(.94,1.64,t));
    float d = r-342.*t;
    w += ring(d,.363,25.)*a*uStroke*(1.48+.86*uPressure)/(1.+1.24*t);
  }
  float transfer = .65*uOpen+.35*uWake;
  float front = r+65.-554.*transfer;
  float burst = smoothstep(.01,.133,transfer)*(1.-smoothstep(.81,1.,transfer));
  w += burst*ring(front,.184,41.)*3.56;
  return vec4(w,front);
}
