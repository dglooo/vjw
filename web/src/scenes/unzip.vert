#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aPart;
uniform int uMesh;
uniform highp sampler2D uStudy;
uniform vec2 uGrid;
uniform float uAspect, uSlider, uAngle, uPitch, uSwing, uTime, uOpen, uBass, uKick, uPhase;
flat out int part;
out vec3 world, normal;
out vec2 art, local;
out float light;

const vec2 size = vec2(1672.,941.);
const float R = 220.;
const float pitch = 51.;

mat2 turn(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c,s,-s,c);
}

// S in units of arc length at the centre of each metal link. First a
// straight run up the closed seam, then a tangent arc and the separated run.
vec2 rail(float s, float limit, float y, out vec2 n) {
  float a = clamp(s/(R-24.),0.,limit);
  n = vec2(cos(a),sin(a));
  return vec2(R-11.,y) - R*n + (s-(R-24.)*a)*vec2(n.y,-n.x);
}

// Intersect the outer edge of the rubber tape with a horizontal cloth row.
float edge(float y, float a) {
  float r = R-149., h = max(0.,y);
  return R-11.-(h < r*sin(a) ? sqrt(max(0.,r*r-h*h)) : (r-h*sin(a))/cos(a));
}

vec2 atlas(vec2 p, float side) {
  return (vec2(836.,0.) + vec2(p.x*side,p.y))/size;
}

void main() {
  float side = (gl_InstanceID & 1) == 0 ? -1. : 1.;
  float row = float(gl_InstanceID/2);
  vec2 grid = vec2(float(gl_VertexID/2),row+float(gl_VertexID & 1))/uGrid;
  float angle = uAngle + side*.009*sin(uTime*2.24)*uBass;
  float bend = uSlider+55.;
  float advance = uSlider-550.;
  vec2 axis;
  part = uMesh;
  light = 1.;
  normal = vec3(0.,0.,1.);
  art = vec2(0.);
  if (uMesh == 0) {
    // Keep the attachment line clamped. The rest of each sheet carries
    // folds away from the moving fork, with the weave attached to the mesh.
    float y = mix(-60.,1080.,grid.y), d = -17.+grid.x*1140.;
    float ref = y-advance*smoothstep(-5.,bend,y);
    vec2 source = vec2(edge(605.-ref,.865)+d,ref);
    art = atlas(source,side);
    vec3 ridge = textureLod(uStudy,art,3.7).rgb;
    float relief = min(1.,3.6*ridge.g+.74*ridge.r);
    vec2 radial = vec2(d+24.,y-uSlider);
    float r = length(radial);
    float amp = smoothstep(0.,192.,d)*exp2(-.00125*r);
    float wave = amp*(5.+11.*uOpen+11.*uBass+23.*uKick)*sin(.036*r-11.*uTime+.9*side+.003*y);
    float ripple = amp*uOpen*(39.*uBass+49.*uKick)*sin(.021*r-4.71*uPhase+.65*side);
    // Advect along the wavefront at fixed radius. Pushing rows across the
    // front makes adjacent crests overtake each other on a strong kick.
    float shift = .56*wave+.95*ripple+amp*7.*sin(3.1*uTime+.009*d);
    vec2 q = turn(82.*tanh(shift/82.)/r)*radial;
    float py = uSlider+q.y;
    float px = edge(bend-py,angle)+q.x-24.;
    float height = -40.+relief*22.+32.*tanh((wave+.7*ripple)*.02);
    world = vec3(side*px,py,height);
    local = vec2(d,relief);
  } else if (uMesh == 1) {
    float s = mix(-580.,1750.,grid.y);
    float d = mix(-9.+43.*smoothstep(24.,149.,s),153.,grid.x);
    vec2 railPoint = rail(s,angle,bend,axis);
    railPoint += d*axis;
    float z = 3.5*exp2(-.005*(d-102.)*(d-102.)) + 3.*sin(d*.093);
    world = vec3(side*railPoint.x,railPoint.y,z);
    local = vec2(d,s-advance);
    light = smoothstep(61.,368.,s);
    // Rubber and nylon from the clean run of tape, between the two seams.
    float t = 785.-abs(mod(local.y-344.,882.)-441.);
    vec2 q = rail(t,.865,605.,axis);
    art = atlas(q+axis*clamp(d,69.,141.),side);
  } else if (uMesh == 2) {
    // Teeth on opposite banks differ by half a pitch. After interlocking
    // they stay still in the closed run while the carriage rolls over them.
    float s = (row-10.+.25*side)*pitch+advance;
    vec2 p = rail(s,angle,bend,axis);
    vec2 along = vec2(axis.y,-axis.x);
    local = aPosition.xy;
    float hook = 1.-smoothstep(6.,28.,local.x);
    float twist = .026*sin(8.*row+side);
    vec2 link = turn(twist)*local;
    p += link.x*axis + link.y*along;
    world = vec3(side*p.x,p.y,3.+aPosition.z+hook*5.);
    vec2 norm = axis*(aNormal.x+.34*hook*aNormal.z) + along*aNormal.y;
    normal = vec3(side*norm.x,norm.y,aNormal.z);
    art = (vec2(804.,667.) + vec2(local.x,local.y+18.*sin(row*9.)))/size;
    light = smoothstep(105.,270.,s);
  } else {
    part = int(aPart+.5);
    local = aPosition.xy;
    vec3 p = aPosition;
    normal = aNormal;
    art = (vec2(835.,550.)+local)/size;
    if (part == 5) {
      p.yz = turn(uPitch)*(p.yz-vec2(0.,66.))+vec2(0.,66.);
      p.xy = turn(uSwing)*p.xy;
      normal.yz = turn(uPitch)*normal.yz;
      normal.xy = turn(uSwing)*normal.xy;
    } else if (part == 6) {
      p.z += 10.*max(0.,1.-p.y*p.y/13500.);
      normal.y += .0015*p.y*normal.z;
    }
    world = p+vec3(0.,uSlider,0.);
  }
  float w = 1.-world.z/3350.;
  vec2 clip = (world.xy-vec2(0.,470.5))*vec2(1./uAspect,-1.)/470.5;
  gl_Position = vec4(clip, -world.z*.0018, w);
}
