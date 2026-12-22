#version 300 es
precision highp float;
// СТЕНА ГЛАЗ · VeeJay Wizard. Coordinates on the A01 carving, Y down.
uniform highp sampler2D uArt;
uniform vec2 uRes, uTarget;
uniform vec4 uEye[20], uUpper[20], uLower[20], uPose[20];
uniform float uTime, uAge, uOpen, uTears;
out vec4 outColor;

const vec2 sheet = vec2(1672., 941.);
vec3 stone(vec2 p) { return textureLod(uArt, p/sheet, 0.).rgb; }
float detail(vec2 p) {
  return stone(p).g - textureLod(uArt, p/sheet, 2.).g;
}

float arc(vec4 lid, float t) {
  float end = t < 0. ? lid.x + lid.w : lid.z - lid.w;
  return lid.y + t*(lid.w + t*(end - lid.y));
}

float globe(vec4 eye, vec4 pose, vec2 q, vec2 rim, float original) {
  // Orthographic sphere intersection in iris radii. The far side compresses
  // as the meridian turns away from the viewer. Keep the limbus fixed on it.
  const float R = 2.13;
  vec3 p = vec3(q, sqrt(max(0., R*R - dot(q,q))));
  vec3 axis = vec3(pose.xy, sqrt(max(0., 1. - dot(pose.xy,pose.xy))));
  vec3 right = normalize(vec3(axis.z, 0., -axis.x));
  vec2 iris = vec2(dot(p,right), dot(p,cross(axis,right)));
  float r = length(iris);
  float top = smoothstep(.0, 1.02, rim.x);
  float lower = smoothstep(0., .24, rim.y);
  // Borrow fine vessels from a clear patch of sclera, never a second pupil.
  vec2 vessels = vec2(769.,156.) + vec2(14.,22.) * sin(iris * vec2(2.16,2.43) + eye.xy*.11);
  float white = (.65 + .22*p.z/R - .077*q.x + .81*detail(vessels))
              * (.075 + .925*top) * (.70 + .30*lower);
  white = mix(white, original, smoothstep(1.08,1.34,length(q))*(1.-pose.z));

  // Read this iris's own exposed lower fibres. The upper hemisphere in the
  // photograph contains a fixed studio reflection and is partly under stone.
  float edge = smoothstep(pose.w - .019, pose.w + .024, r);
  float radial = clamp((r - pose.w)/(1. - pose.w), 0., 1.);
  vec2 bundle = iris / max(r,.01) * mix(.329,.958,radial);
  vec2 fibre = eye.xy + eye.z*vec2(bundle.x,.89*abs(bundle.y));
  float tissue = stone(fibre).g + .38*detail(fibre);
  tissue = (.033 + tissue) * (1. - .56*smoothstep(.72,.99,r))
         * (.29 + .71*top) * (.77 + .23*lower);
  float irisLight = mix(.014 + .013*top, tissue, edge);
  float eyeLight = mix(irisLight, white, smoothstep(.943,1.114,r));

  // Convex clear cornea over the globe, with a slightly steeper central
  // radius. A rectangular softbox reflects independently of the iris fibres.
  vec3 cornea = normalize(p - 1.09*axis);
  vec2 spec = cornea.xy + vec2(.406,.349) - .032*uOpen*uTarget;
  spec = mat2(.962,.273,-.273,.962)*spec;
  vec2 box = abs(spec) - vec2(.164,.098);
  float key = 1. - smoothstep(-.011,.013,max(box.x,box.y));
  float edgeLight = .097 * exp(-15.*length(max(box,0.)));
  float damp = smoothstep(0.,.14,rim.x) * smoothstep(0.,.15,rim.y);
  return eyeLight + (.82*key + edgeLight)*damp;
}

vec3 socket(vec2 p, int i, vec3 art) {
  vec4 eye = uEye[i], pose = uPose[i];
  vec2 local = p - eye.xy;
  float t = local.x/eye.w;
  if (abs(t)>=1. || abs(local.y)>eye.z+53.) return art;
  float taper = 1. - smoothstep(.82,1.,abs(t));
  float upper = arc(uUpper[i],t), lower = arc(uLower[i],t);
  float travel = pose.z * max(0.,lower-upper);
  // Both margins roll onto the globe, the upper lid covering most of it.
  // The crease and the surrounding stone stay on their surveyed coordinates.
  float a = upper + .79*travel, b = lower - .21*travel;
  vec2 rim = vec2(p.y-a,b-p.y);
  float gap = min(rim.x,rim.y);
  if (p.y < upper-50. || p.y > lower+50.) return art;
  vec3 lid = art;
  if (travel > .001 && gap<2.) {
    float delta = rim.x < rim.y ? .79*travel : -.21*travel;
    float v = clamp(1. + gap/(50.+abs(delta)),0.,1.);
    float y = p.y - delta*mix(v,smoothstep(0.,1.,v),.62);
    lid = stone(vec2(p.x,y));
    // Keep the engraved edge dark where the two rims meet.
    lid *= 1. - .48 * pose.z * smoothstep(-5.,0.,gap);
  }
  float inside = smoothstep(-1.25,2.,gap) * smoothstep(.1,3.,b-a);
  if (inside>0.) {
    float value = globe(eye, pose, local/eye.z, rim/eye.z, art.g);
    lid = mix(lid, value*vec3(.998,1.,1.016), inside);
  }
  return mix(art,lid,taper);
}

// The five black tears in the study have individual sources and lengths.
// Resurface the narrow old tails so the new oil can draw back to the corner.
vec3 oil(vec2 p, vec3 art, vec4 duct) {
  vec2 d = p - duct.xy;
  if (abs(d.x)>14. || d.y < -3. || d.y > duct.w+12.) return art;
  float seed = duct.x * .107;
  float t = .5 - .5*cos(uTime*(1.35+.47*sin(seed))+seed);
  if (d.y < duct.z+6. && duct.z>0.) {
    float clear = (1.-smoothstep(6.,9.,abs(d.x))) * smoothstep(0.,6.,d.y);
    vec3 rock = mix(stone(vec2(duct.x-9.,p.y)), stone(vec2(duct.x+9.,p.y)), .5+d.x/18.);
    art = mix(art, rock, clear);
  }
  float flow = uOpen*smoothstep(0.,1.1,uAge+.14*sin(seed));
  float reach = mix(duct.z*(.46+.51*t),duct.w*(.74+.26*t),flow) * min(1.,uTears);
  float size = uTears * smoothstep(0.,15.,reach);
  if (size<.01 || d.y>reach+8.*size) return art;
  float x = d.x - (1. - cos(.051*d.y))*sin(seed)
                 - 1.5*sin(.026*d.y)*cos(.66*uTime+seed);
  float bead = exp(-.025*(d.y-reach)*(d.y-reach));
  float width = size * (1.63 + exp(-.15*max(0.,d.y))*3.8 + 2.47*bead + .36*flow);
  vec2 uv = vec2(x,max(0.,d.y-reach));
  float mask = (1. - smoothstep(width-.72,width+.72,length(uv))) * smoothstep(-3.,1.,d.y);
  float shine = exp(-7.*pow(abs(x/width+.55),2.))*(.23+.65*bead);
  float tar = .013 + shine*(.48+.52*sin(d.y*.24-uTime*3.+seed)) + .05*abs(x/width);
  return mix(art, vec3(tar),mask);
}

// Project the stone course between the second and third rows into the
// additional headroom of a narrow stage. The carving itself stays 1:1.
vec3 cornice(vec2 p, float edge, float pad) {
  float u = p.x/sheet.x;
  float v = clamp((26.-edge)/(26.+pad),0.,1.);
  vec2 uv = p.y < 100. ? vec2(1.-u,v) : vec2(u,1.-v);
  vec2 rock = vec2(315.,428.) + uv*vec2(1346.,103.);
  return stone(rock) * mix(.85,.32,smoothstep(0.,1.,v));
}

void main() {
  float width = clamp(941.*uRes.x/uRes.y,1600.,1672.);
  vec2 view = uRes * (width/uRes.x);
  vec2 p = sheet*.5 + (vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y)-.5)*view;
  float pad = max(0.,.5*(view.y-sheet.y));
  float edge = min(p.y,sheet.y-p.y);
  int i = int(p.x/334.4) + 5*clamp(int(p.y/235.25),0,3);
  vec3 base = textureLod(uArt,p/sheet,max(0.,log2(1672./uRes.x)-.32)).rgb;
  vec3 color = socket(p, i, base);
  color = oil(p,color,vec4(412.,182.,63.,132.));
  color = oil(p,color,vec4(1455.,160.,67.,125.));
  color = oil(p,color,vec4(273.,394.,78.,148.));
  color = oil(p,color,vec4(716.,622.,90.,165.));
  color = oil(p,color,vec4(1048.,861.,74.,84.));
  color = oil(p,color,vec4(1002.,153.,0.,129.));
  color = oil(p,color,vec4(1332.,146.,0.,102.));
  color = oil(p,color,vec4(1397.,397.,0.,145.));
  color = oil(p,color,vec4(647.,619.,0.,109.));
  if (pad>0. && edge<26.) {
    float feather = min(26.,2.*pad);
    color = mix(cornice(p,edge,pad),color,smoothstep(0.,feather,edge));
  }
  // Raking light grazes the chisel marks without displacing the wall.
  vec2 uv = p/sheet;
  float roll = sin(4.5*uv.x + 2.6*uv.y - .71*uTime - uTarget.x*uOpen);
  float relief = dFdx(color.g) - dFdy(color.g);
  color += uOpen*(.19*roll*relief - .11*(1.-roll)*color);
  outColor = vec4(clamp(color,0.,1.),1.);
}
