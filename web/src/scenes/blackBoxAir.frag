#version 300 es
precision highp float;
uniform sampler2D uMetal, uNoise;
uniform vec2 uRes;
uniform float uDust, uDrift, uOpen;
out vec4 outColor;
const vec3 ruby = vec3(1.,.024,.038);
vec2 grain(vec2 p) { return textureLod(uNoise,p/256.,0.).rg; }
float bell(float x) { return 1./(1.+x*x); }
float dust(vec2 p, float grid, float speed) {
  float zoom = 1.+speed*uOpen;
  vec2 q = (p/zoom - speed*uDrift*vec2(.022,.031))*grid;
  vec2 seed = grain(floor(q)+.5);
  vec2 r = fract(q) - .16 - .68*seed;
  vec2 scatter = grain(floor(q).yx+vec2(13.5,37.5));
  r.y += r.x*(scatter.x-.5)*1.27;
  r.x *= .55+.58*scatter.x;
  float px = grid / (zoom*uRes.y);
  float size = px*.45 + (.018+.016*speed)*scatter.y;
  float cover = 1.-smoothstep(max(0.,size-.39*px),size+.48*px,length(r));
  return cover*scatter.y*smoothstep(.42,.96,seed.x);
}
float red(vec4 texel) { return max(0.,texel.r-1.24*max(texel.g,texel.b)); }

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 p = (gl_FragCoord.xy-.5*uRes)/min(uRes.y,uRes.x*.93);
  vec4 obj = texture(uMetal,uv);
  vec4 local = vec4(0.);
  float glow = 0.;
  for (int i=0; i<4; ++i) {
    vec2 stepUV = (vec2(i%2,i/2)*2.-1.)/uRes;
    local += texture(uMetal,uv + .57*stepUV);
    glow += red(texture(uMetal,uv+2.42*stepUV)) + .52*red(texture(uMetal,uv+7.31*stepUV));
  }
  obj = mix(obj,.25*local,.255);
  float ray = p.y-p.x*.52+.023;
  vec2 smoke = grain(28.*vec2(p.x,ray)-uDrift*.18);
  float band = bell(8.94*(ray+.07*(smoke.x-.5)));
  float aura = bell((length(p)-.43)*5.);
  float light = uOpen*(.092*aura+.112*bell((p.y+.08)*6.));
  float cloud = (.64+.62*smoke.y)*(.004+.021*band);
  vec3 behind = vec3(cloud) + ruby*light*(.43+.75*smoke.x);
  float speck = dust(p,97.,.17)+dust(p+1.4,48.,.33);
  behind += uDust * speck * (.12+.91*band+.4*uOpen)*mix(vec3(1.),vec3(1.,.41,.35),uOpen);
  vec3 c = obj.rgb + (1.-obj.a)*behind + ruby*glow*.069;
  c += uDust * ruby * dust(p-.76,18.,.78) * (.039+.47*uOpen);
  outColor = vec4(c,1.);
}
