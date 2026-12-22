#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D uStudy;
uniform float uSlider, uPitch, uSwing, uHeat;
flat in int part;
in vec3 world, normal;
in vec2 art, local;
in float light;
out vec4 pixel;

const vec3 ember = vec3(1.,.105,.012);
const vec3 steel = vec3(1.,.92,.87);
float band(float x) { return exp2(-x*x); }
float sat(float x) { return clamp(x,0.,1.); }

// The oval shadow follows the rotating bow of the pull.
float occlusion(vec2 p) {
  float c = cos(uSwing), s = sin(uSwing);
  vec2 q = mat2(c,-s,s,c)*p;
  q.y /= max(.3,cos(uPitch));
  float width = 48.+.175*clamp(q.y,0.,230.);
  float sh = smoothstep(-32.,30.,q.y)*(1.-smoothstep(260.,310.,q.y))
           * (1.-smoothstep(width-8.,width+27.,abs(q.x)));
  sh *= smoothstep(.65,1.2,length((q-vec2(0.,215.))/vec2(77.,50.)));
  return sh;
}

vec3 textile(vec3 sampleRGB) {
  vec3 n = normalize(cross(dFdy(world),dFdx(world)));
  float slope = dot(n.xy,vec2(-.7*sign(world.x),-.5));
  float sheen = clamp(slope,-.65,.65)*smoothstep(0.,.55,local.y);
  float rim = band((slope-.43)*6.)*local.y*.065;
  return sampleRGB*(1.02+.48*sheen) + ember*rim*(1.+.44*uHeat);
}

float stitch(float d, float y) {
  float x = mod(y,18.)-9.;
  float strand = band((d+x*.094)*.72)*smoothstep(0.,4.,9.-abs(x));
  return .21*strand*sat(.66+.33*cos(.42*x))-.08*band(.4*d);
}

vec3 tape(vec3 sampleRGB) {
  float d = local.x, y = local.y;
  float width = max(1.,fwidth(y));
  float yarn = sin(1.44*d)*sin(1.93*y)*smoothstep(0.,1.,2.8-width);
  float thread = stitch(d-75.,y)+stitch(d-132.,y+8.);
  float ribbon = smoothstep(79.,85.,d)*(1.-smoothstep(122.,126.,d));
  vec3 base = min(sampleRGB,vec3(.19,.17,.17));
  vec3 color = .82*base + vec3(.022+.019*yarn+.024*ribbon+.55*thread);
  color += vec3(.064*band(d-120.)+.048*band(d-84.));
  color *= .28+.72*smoothstep(52.,70.,d);
  color += ember*light*(.35+.36*uHeat)*band((d-35.)*.29);
  return color*(.57+.43*light);
}

vec3 link(vec3 grain, vec3 n, vec3 r) {
  float d = local.x, y = local.y;
  float top = smoothstep(.07,.95,n.z);
  float wear = .63+.65*grain.g;
  float stripe = band((d+16.*r.y-28.)*.084);
  float nose = band((d-8.)*.12);
  vec3 face = steel*wear*(.37+.15*stripe+.15*nose+.006*y);
  vec3 side = vec3(.094,.042,.027)+ember*(.21+.4*light)*sat(-n.x*sign(world.x)-.4*n.y);
  vec3 c = mix(side,face,top);
  float hot = 1.+.32*uHeat;
  c += hot*steel*(.68*band((r.y+.7)*3.)+.3*band((y-9.)*1.22))*sat(.12-n.y*3.);
  c += (ember+.17*steel)*hot*light*(.55*band((d-4.)*.45)+.48*band((y-10.)*.61));
  c *= .96-.27*smoothstep(41.,54.,d);
  return c*(.53+.47*light);
}

vec3 slider(vec3 finish, vec3 n, vec3 r, vec2 p) {
  if (part == 3) {
    // The study has the pull flat. Expose uninterrupted brushed steel
    // underneath its moving outline, leaving the cast cheeks intact.
    float border = max(55.,56.+.20*local.y);
    float under = (1.-smoothstep(border,border+11.,abs(local.x)))*smoothstep(-31.,-22.,local.y);
    vec2 sampleAt = vec2(765.,500.)+.4*vec2(local.x,local.y);
    vec3 clean = texture(uStudy, sampleAt/vec2(1672.,941.)).rgb;
    finish = mix(finish,min(clean,vec3(.32))*.72,under);
    finish *= 1.-.77*occlusion(p);
  }
  float facing = smoothstep(.20,.94,n.z);
  vec3 side = vec3(.095,.038,.019) + ember*.38*sat(-n.y+.27);
  float lamp = .60*band(3.4*(r.y+.74))+.32*band(5.*(abs(r.x)-.7));
  vec3 c = mix(side,finish,facing) + steel*lamp;
  if (part == 5) {
    // Strip lights cross the brushed face as the pull lifts on its pin.
    c += facing*steel*(.32*band((local.y-264.-310.*r.y)*.024)-.018);
  }
  if (part == 4) c = steel*(.085+.69*band(3.*(n.y+.43)))+ember*.1*abs(n.y);
  return c + ember*(1.-facing)*(.31+.48*uHeat)*sat(.3-n.y);
}

void main() {
  vec3 albedo = texture(uStudy,art).rgb;
  vec3 n = normalize(normal);
  vec3 view = normalize(vec3(0.,470.5,3350.)-world);
  vec3 r = reflect(-view,n);
  vec2 p = world.xy-vec2(0.,uSlider+9.);
  vec3 c;
  if (part == 0) c = textile(albedo);
  else if (part == 1) c = tape(albedo);
  else if (part == 2) c = link(albedo,n,r);
  else c = slider(albedo,n,r,p);
  if (part == 1 || part == 2) {
    float sh = 1.-smoothstep(.78,1.15,length(p/vec2(128.,135.)));
    c *= 1.-.87*max(sh,occlusion(p));
  }
  pixel = vec4(c,1.);
}
