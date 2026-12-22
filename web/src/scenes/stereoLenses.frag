#version 300 es
// СТЕРЕО · VeeJay Wizard
precision highp float;
uniform highp sampler2D uArt, uGlass, uCamera;
uniform highp sampler2DArray uFilm;
uniform vec2 uRes;
uniform vec4 uXf;
uniform float uOpen, uPhase, uTime, uIntensity, uBass, uKick, uSpark, uHats;
uniform float uLive, uTap, uDelay;
out vec4 outColor;

const vec2 sheet = vec2(1672.,941.);
const vec3 ruby = vec3(1.,.026,.041);
vec3 art(vec2 p, float lod) { return textureLod(uArt, p / sheet, lod).rgb; }
float peak(float x) { return exp2(-x*x); }

// Two convex mirrors. Rotate the incident beam in pitch and yaw, intersect
// the reflected plane, then pull the close relief forward through the crowd.
vec2 project(vec2 d, vec2 n, float side, float relief, float live) {
  float beat = uPhase - (side > 0. ? uDelay : 0.);
  float swing = cos(1.5707963*beat);
  float glide = sin(1.5707963*beat);
  float strike = uKick + .65*uBass;
  float move = uIntensity*(.17*strike + uOpen);
  float bank = .064*move*(glide + .55*side + .5*uSpark);
  float yaw = .117*move*(.68*swing - .4*side + .38*sin(.86*uTime));
  float pitch = .078*move*(.92*glide + .46*strike);
  vec3 ray = vec3(d/510.,1.);
  ray.xy *= mat2(cos(bank),-sin(bank),sin(bank),cos(bank));
  ray.xz *= mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
  ray.yz *= mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch));
  float pull = .087*strike + uOpen*(.60 + .181*swing + .07*sin(.81*uTime));
  float zoom = 1. + uIntensity*pull*mix(.81 + .29*relief,.57,live);
  float curve = mix(.058*move,.105,live) * (dot(n,n) - .76);
  vec2 view = (510.*ray.xy/max(.55,ray.z)) * (1.+curve)/zoom;
  // The foreground slips across the opposite screen edge on each beat.
  return view + move*(relief-.5)*vec2(38.*glide,16.*swing)*(1.-live);
}

vec3 video(vec2 p, float side) {
  vec2 q = p/vec2(744.,426.);
  vec2 over = max(abs(q)-.42,0.);
  q = sign(q)*(min(abs(q),.42) + over/(1.+over*12.5));
  vec2 uv = (q+.5)*uXf.xy + uXf.zw;
  vec3 frame = side < 0. || uDelay == 0.
    ? textureLod(uCamera,uv,0.).rgb
    : textureLod(uFilm,vec3(uv,uTap),0.).rgb;
  float luma = dot(frame,vec3(.299,.587,.114));
  float red = smoothstep(.055,.87,pow(luma,.77));
  return ruby*(.023+.967*red) + vec3(.044,.205,.179)*smoothstep(.64,1.,luma);
}

vec2 glass(vec2 p) { return (p-vec2(0.,176.))/vec2(1672.,448.); }

vec3 lens(vec2 p, vec3 base, float lod) {
  float mask = textureLod(uGlass,glass(p),lod+.8).r;
  if (mask < .001) return base;
  float side = p.x < 840. ? -1. : 1.;
  vec2 center = vec2(side < 0. ? 394. : 1326.,396.);
  vec2 focus = side < 0. ? vec2(408.,401.) : vec2(1392.,376.);
  vec2 n = (p-center)/vec2(365.,206.);
  float edge = smoothstep(.62,1.12,dot(n,n));
  float lamp = textureLod(uGlass,glass(p),3.5).b;
  vec3 reflection = base;
  if (uLive < 1.) {
    float foreground = textureLod(uGlass,glass(p),5.).g;
    vec2 source = focus + project(p-focus,n,side,foreground,0.);
    if (side > 0.) source.x += 35.*uOpen*uIntensity;
    vec3 material = textureLod(uGlass,glass(source),3.).rgb;
    vec3 portrait = art(source,lod);
    // Remove the travelling copy of each lamp from the back plane.
    if (material.b > .0) {
      float travel = smoothstep(0.,12.,distance(source,p));
      portrait = mix(portrait, art(source+vec2(0.,23.),lod),material.b*travel);
    }
    reflection = mix(base,portrait,smoothstep(.38,.97,material.r));
  }
  vec3 low = art(p,2.8);
  float scuff = clamp((base.g-low.g)*1.8-.025,0.,.45);
  if (uLive > 0.) {
    vec2 plane = project(p-center,n,side,0.,1.);
    vec3 screen = video(plane,side)*(1.-.54*edge);
    reflection = mix(reflection,screen,uLive);
  }
  reflection = mix(reflection,max(reflection,base),smoothstep(.01,.63,lamp));
  float offset = .79*sin(1.64*uTime + side + 1.2*uHats);
  float sweep = peak((dot(n,vec2(1.,.37*side))-offset)*10.);
  float shine = uSpark*uIntensity*(.51*sweep + .45*edge);
  float coat = scuff*max(uLive,uOpen);
  reflection += vec3(1.,.6,.57)*(coat + shine*(.055 + .7*base.g));
  return mix(base, reflection, mask);
}

void main() {
  vec2 screen = vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  float rush = uOpen*(1.-uOpen);
  float dolly = 1.+uIntensity*(.087*uOpen + .115*rush + .009*uBass + .015*uKick);
  float pitch = sheet.x/uRes.x/dolly;
  vec2 p = .5*sheet + (screen-.5*uRes)*pitch;
  p.y -= 68.*(1.-1./dolly);
  float lod = max(0.,log2(pitch)-.27);
  // On a taller frame let the forehead and chin fall off into shadow.
  // The source aspect and the full width of the glasses stay intact.
  float border = min(p.y,sheet.y-p.y);
  float pad = smoothstep(0.,65.,.5*(pitch*uRes.y-sheet.y));
  vec2 sampleAt = vec2(p.x,sheet.y-abs(sheet.y-abs(p.y)));
  vec3 base = art(sampleAt,lod + 3.3*pad*(1.-smoothstep(-70.,20.,border)));
  vec3 color = lens(p,base,lod);
  // Let a paid accent rake across the chrome. Hats move this reflection.
  float rim = smoothstep(.39,.83,base.g)*(1.-smoothstep(195.,240.,abs(p.y-385.)));
  float spot = peak((abs(p.x-839.)-395.-264.*sin(1.82*uTime+1.3*uHats))*.013);
  color += vec3(.42*rim*spot*uSpark*uIntensity);
  color *= mix(1.,smoothstep(-88.,59.,border),pad);
  outColor = vec4(clamp(color,0.,1.),1.);
}
