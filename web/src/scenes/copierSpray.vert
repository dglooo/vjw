#version 300 es
// КОПИР · VeeJay Wizard. Embedded dots and detached flecks share the same two inks.
precision highp float;
uniform sampler2D uNoise;
uniform vec2 uRes, uShift;
uniform vec4 uRoll, uShots[4];
uniform float uFan, uLoad, uFlow;
out vec4 vInk;

void main() {
  int id = gl_VertexID, layer = id & 7;
  ivec2 cell = ivec2(id & 255, id >> 8);
  vec4 r = texelFetch(uNoise, cell, 0);
  vec4 j = texelFetch(uNoise, cell+ivec2(0,113), 0);
  float diameter = 1.1 + 5.*pow(r.z,4.);
  float alpha = .96;
  bool carbon = layer == 1;
  vec2 p;
  if (layer < 4) {
    // The screen breaks into four irregular fans along the cut edges.
    vec2 origin = vec2(567.,374.), path = vec2(-318.,-256.);
    if (layer == 1) { origin = vec2(795.,314.); path = vec2(223.,-362.); }
    if (layer == 2) { origin = vec2(748.,524.); path = vec2(241.,349.); }
    if (layer == 3) { origin = vec2(866.,600.); path = vec2(529.,-242.); }
    float reach = r.x*r.x;
    float spread = .72 + .45*uLoad + .23*uFan;
    vec2 drift = (r.yw+j.xy-1.)*(137. + 174.*reach);
    p = origin + (path*reach + drift)*spread;
    p += 19.*sin(j.zw*6.28 + uFlow*(.44+r.x));
    if (!carbon) p += uShift;
    if (layer == 0) diameter += 32.*pow(j.w,82.)*(1.-reach);
    diameter *= (.64+.52*uLoad+.32*uFan)*(1.-.56*reach);
    float lever = p.x-694.;
    p.y -= lever*(uRoll.z+.001*lever*uRoll.w);
    p += uRoll.xy;
  } else {
    vec4 impact = uShots[layer-4];
    float age = impact.x, force = impact.y;
    if (age >= 1. || force == 0.) {
      gl_Position = vec4(2.,2.,0.,1.);
      gl_PointSize = 1.;
      vInk = vec4(0.);
      return;
    }
    float theta = r.x*6.283185;
    float travel = (1.-pow(1.-age,3.))*(115.+521.*r.y*r.y)*force;
    vec2 v = vec2(cos(theta),sin(theta));
    p = vec2(694.,419.) + impact.zw + (j.xy+j.zw-1.)*83.;
    p += vec2(1.28*v.x,v.y-.28*v.x)*travel + vec2(0.,89.*age*age);
    carbon = j.x < .45;
    diameter = (diameter+16.*pow(j.z,24.))*(.62+.7*force)*(1.-.64*age);
    alpha *= 1.-smoothstep(.42,1.,age);
  }
  float scale = min(uRes.y,.72*uRes.x)/941.;
  gl_PointSize = max(1.,diameter*scale);
  gl_Position = vec4((p-vec2(836.,470.5))*vec2(2.,-2.)*scale/uRes,0.,1.);
  vec3 ink = carbon ? vec3(.06,.055,.056) : vec3(.009,.175,.815);
  vInk = vec4(ink + .087*(j.y-.5), alpha*min(1.,diameter*scale));
}
