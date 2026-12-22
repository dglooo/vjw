#version 300 es
precision highp float;
// ЧЁРНАЯ ГРАВИТАЦИЯ · VeeJay Wizard
uniform highp sampler2D uArt, uCamera, uMask;
uniform float uLive, uTime, uFlow;
uniform vec4 uFit;
in vec2 vArt, vStage;
in vec3 vNormal, vRest;
out vec4 color;

// Keep the original cast only above the outlets. All tails are drawn separately.
float seam(float x) {
  if (x<275.) return 128.;
  if (x<390.) return 311.;
  if (x<420.) return 232.;
  if (x<460.) return 230.;
  if (x<495.) return 266.;
  if (x<527.) return 283.;
  if (x<600.) return 226.;
  if (x<810.) return 607.;
  if (x<876.) return 611.;
  if (x<1050.) return 600.;
  if (x<1160.) return 240.;
  if (x<1210.) return 300.;
  if (x<1232.) return 238.;
  if (x<1327.) return 335.;
  return x<1393. ? 174. : 130.;
}

float box(vec3 d) { return exp2(-dot(d,d)); }

float studio(vec3 n) {
  float key = box((n-vec3(-.462,-.18,.86))*vec3(9.,3.6,3.));
  float rim = box((n-vec3(.64,.18,.75))*vec3(16.,2.6,3.));
  float strip = box((n-vec3(.08,.6,.8))*vec3(3.2,11.,3.));
  return .78*key + .91*rim + .68*strip;
}

vec3 obsidian(vec3 photo) {
  vec3 n = normalize(vNormal);
  float glint = studio(n);
  float shift = glint-studio(normalize(vRest));
  float shine = smoothstep(.008,.18,photo.g);
  vec3 film = photo*exp2(.82*shift);
  film += (.21*max(0.,shift)+.053*glint)*(.38+shine)*vec3(.94,.96,1.);
  return mix(film,photo,smoothstep(.62,.98,photo.g));
}

float guide(vec2 p) {
  return dot(textureLod(uCamera,p,0.).rgb,vec3(.299,.587,.114));
}

// The live surface follows the mask and relief of the actual performer. The
// two sampling distances separate cheek curvature from fine hair and seams.
vec3 liveCast() {
  vec2 uv = (vStage-vec2(836.,610.))*uFit.xy+uFit.zw;
  if (any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return vec3(1.);
  float mask = smoothstep(.37,.64,textureLod(uMask,uv,0.).r);
  if (mask<=0.) return vec3(1.);
  vec2 x = vec2(uFit.x,0.), y = vec2(0.,uFit.y);
  vec2 slope = vec2(guide(uv+4.*x)-guide(uv-4.*x),guide(uv+4.*y)-guide(uv-4.*y));
  vec2 broad = vec2(guide(uv+18.*x)-guide(uv-18.*x),guide(uv+18.*y)-guide(uv-18.*y));
  vec2 edge = vec2(textureLod(uMask,uv+8.*x,0.).r-textureLod(uMask,uv-8.*x,0.).r,
                   textureLod(uMask,uv+8.*y,0.).r-textureLod(uMask,uv-8.*y,0.).r);
  vec2 ripple = vec2(sin(vStage.y*.023-2.7*uTime),cos(vStage.x*.013+1.7*uTime));
  // Long studio strips wrap over the brow and shoulders. Recover gradients
  // in dark hair without lifting the black point on a bright shirt.
  float l = guide(uv);
  vec2 crown = (vStage-vec2(836.,355.))/vec2(184.,254.);
  vec2 curve = .55*crown*inversesqrt(1.+.46*dot(crown,crown));
  vec2 relief = (.92*slope+1.18*broad)*inversesqrt(.16+l);
  // Thin runs of oil deflect the strip lights. The crest travels down the
  // surface, bending around the performer's features without moving the image.
  vec2 p = vStage-vec2(836.,610.);
  float run = .025*p.y-2.1*uTime+.056*p.x;
  float track = .058*p.x+.71*sin(.032*p.x+.008*p.y)+.16*relief.x;
  float across = sin(track+.11*sin(run));
  float ridge = exp2(-49.*across*across)*(.54+.46*cos(run));
  vec2 film = ridge*vec2(5.9*across*cos(track),.084*sin(run));
  vec3 n = normalize(vec3(curve-relief-edge+(.043+.044*uFlow)*ripple+film,1.));
  float rim = smoothstep(.09,.88,length(edge));
  float fringe = box(vec3((length(edge)-.74)*4.6,0.,0.));
  float oil = .012+.105*sqrt(l)+.24*l*l+.84*studio(n)+.105*rim+.36*fringe;
  oil += .065*(1.-n.z)+.16*ridge;
  return mix(vec3(1.),oil*vec3(.965,.977,1.),mask);
}

void main() {
  vec3 art = texture(uArt,vArt/vec2(1672.,941.)).rgb;
  vec3 paper = vec3(1.);
  vec3 ink = paper;
  if (vArt.y<785.) {
    float cut = seam(vArt.x);
    if (uLive<1. && vArt.y<cut) ink = mix(obsidian(art),paper,smoothstep(cut-4.,cut,vArt.y));
    if (uLive>0.) ink = mix(ink,liveCast(),uLive);
  }
  color = vec4(ink,1.);
}
