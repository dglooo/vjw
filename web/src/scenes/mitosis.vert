#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec2 uRes, uOrigin, uAxis, uCores;
uniform float uGap, uFlow, uStream, uCrowd, uKick, uMid;
out vec3 vTint;

void main() {
  ivec2 id = ivec2(gl_VertexID & 255, gl_VertexID >> 8);
  vec4 seed = texelFetch(uNoise,id,0);
  vec4 key = texelFetch(uNoise,id+ivec2(0,64),0);
  float scale = uRes.y / 941.;
  float diameter = 1.8 + 2.35 * key.y * key.y;
  vec2 q;
  if (seed.w < .135) {
    // Each fibre carries a stream of grains. Its loose ends retreat into the daughters.
    float along = fract(seed.x + (.49+.4*key.x) * uStream);
    float x = mix(uCores.x,uCores.y,along);
    x += sign(x) * max(0.,uGap+5.) * (1.-smoothstep(0.,110.,abs(x)));
    float thread = floor(seed.z*11.) - 5.;
    float s = x / (x<0. ? uCores.x : uCores.y);
    float y = thread * (.54 + 6.5*s*s) + (key.z-.5)*3.;
    y += (1.4 + 6.*s) * sin(thread*2.1 + .036*x + uFlow);
    q = vec2(x,y);
    vTint = vec3(.08,.45,.21);
  } else {
    float side = seed.y < .5 ? -1. : 1.;
    float core = side < 0. ? uCores.x : uCores.y;
    float angle = 6.283185 * key.x + side * uFlow * (.21 + .71 * seed.x);
    float radius = sqrt(-log(max(.001,.999-seed.x))) * (27.+100.*seed.z*seed.z);
    radius *= .9 + .36*uKick + .12*uCrowd;
    float bend = sin(uFlow * 2.7 + seed.y*18. + radius*.045);
    q = vec2(cos(angle),sin(angle)*.86) * radius;
    q.y += (2.+uMid*7.)*bend;
    q.x += core - side * (6.+17.*uMid)*key.w*bend;
    vTint = mix(vec3(.014,.44,.17),vec3(.34,1.,.62),key.z*key.z);
  }
  vTint *= (.26 + .78*key.w) * min(1., scale*2.4);
  vec2 p = uOrigin + mat2(uAxis,vec2(-uAxis.y,uAxis.x))*q;
  gl_Position = vec4(p*(2.*scale)/uRes,0.,1.);
  gl_PointSize = max(1.,diameter * scale);
}
