#version 300 es
// ТАБЛО · VeeJay Wizard. One continuous gaze under the yellow cards.
precision highp float;
precision highp int;
uniform highp sampler2D uArt, uFace, uVideo;
uniform vec4 uXf;
uniform vec2 uRes;
uniform vec2 uCameraCenter;
uniform float uSlots;
uniform int uPart;
uniform float uLive, uFocus, uPhase, uPressure, uCenter;
in vec2 vUV, vQ;
flat in vec4 vBox, vAxis;
flat in vec3 vPose;
out vec4 pixel;

const vec2 sheet = vec2(1672.,941.);
vec3 art(vec2 p) { return texture(uArt,p/sheet).rgb; }

vec3 portrait(vec2 p) {
  vec2 uv = p/sheet;
  float breathe = .013*sin(uPhase*1.24) + .027*uPressure;
  vec2 center = mix(vec2(uCenter,.846),vec2(.5,.548),uFocus);
  vec2 scale = mix(vec2(1.21,.68),vec2(.966,min(.55,.966*uRes.y/uRes.x)),uFocus)*(1.-breathe);
  vec2 printed = vec2(.504,.311) + (uv-center)*scale;
  printed.x += .008*sin(.81*uPhase);
  float mono = texture(uFace,printed).r;
  mono *= smoothstep(0.,.052,min(printed.x,printed.y)+.017);
  if (uLive > 0.) {
    // Exclude closed cards from the video crop. A single opening gets the
    // centre, a pair get adjacent halves, three share one unbroken frame.
    float card = .5*(vBox.x+vBox.y)/sheet.x;
    float shift = (card-uCenter)*(.5*(3.-uSlots));
    vec2 frame = (uv-vec2(uCenter+shift,.86))*(.94*(1.-breathe)/uSlots)+uCameraCenter;
    vec3 video = texture(uVideo,frame*uXf.xy+uXf.zw).rgb;
    float luma = dot(video,vec3(.299,.587,.114));
    mono = mix(mono,clamp(1.18*luma-.034,0.,1.),uLive);
  }
  float slit = smoothstep(.72,.84,uv.y)*(1.-smoothstep(.852,.975,uv.y));
  return vec3(.015 + .95*mono*mix(.19+.81*slit,1.,uFocus));
}

void main() {
  vec2 p = vUV;
  bool gold = vAxis.y > 0.;
  vec3 ink = art(p);
  float dx = min(p.x-vBox.x,vBox.y-p.x);
  float dy = min(p.y-vBox.z,vBox.w-p.y);
  float along = vAxis.y * (p.y-vAxis.x);
  float c = vPose.x, s = vPose.y;
  float edge = min(dx,dy);
  if (uPart == 3) {
    // The axle, its cut-outs and both journals stay bolted to the rack.
    if (abs(along) > 3.6 && dx > 16.5) discard;
    pixel = vec4(ink,1.);
    return;
  }
  if (uPart == 2) {
    vec3 metal = gold ? vec3(.93,.56,.048) : vec3(.46,.43,.36);
    float band = pow(1.-vQ.y,3.) + .43*pow(vQ.y,7.);
    float scuff = .89+.25*ink.g;
    pixel = vec4((metal*(.33+.66*band)+.61*pow(1.-vQ.y,13.))*scuff,1.);
    return;
  }
  if (uPart == 0) {
    float back = gold && along > 0. ? vPose.z : 0.;
    float rim = smoothstep(.8,3.7,edge);
    if (back > 0. && rim > 0.) {
      vec3 face = portrait(p);
      face *= .7+.3*smoothstep(0.,12.,edge);
      ink = mix(ink,face,rim*back);
    }
    if (vPose.z > 0.) {
      // A lifted black card reveals the recessed metal, never a second glyph.
      if (along > 0.) ink *= 1.-.91*vAxis.w*vPose.z*smoothstep(-.5,3.,edge);
      // Project the paddle along the raking light. The cast shadow gets
      // softer at the raised end and contracts to a contact line at the pin.
      float height = s*vAxis.z;
      float tail = vAxis.z*c + vAxis.y*height*.69;
      float at = clamp(along*tail/max(1.,tail*tail),0.,1.);
      float blur = 2.+.105*height*at;
      float side = p.x - at*height*.29;
      float depth = min(min(side-vBox.x,vBox.y-side),.5*abs(tail)-abs(along-.5*tail));
      float shade = smoothstep(-blur,blur,depth);
      float contact = exp(-abs(along)/(.16*height+3.));
      ink *= 1. - vPose.z*((.72-.46*at)*shade+.26*contact);
    }
  } else {
    if (length(max(vec2(10.)-vec2(dx,dy),0.))>10.) discard;
    if (abs(along)<(gold ? 35. : 28.) && dx < 16.) {
      p.x = clamp(p.x,vBox.x+17.,vBox.y-17.);
      ink = art(p);
    }
    if (vPose.z < 0.) ink = vec3(.016);
    float normal = sign(vPose.z)*vAxis.y*s;
    float reflection = pow(max(0.,.87*normal+.493*abs(c)),14.);
    float bevel = 1.-smoothstep(.7,2.8,edge);
    ink *= 1. - .42*s + .27*normal;
    ink += reflection*vec3(.25,.225,.18) + bevel*.14*s;
    float contact = .52+.48*smoothstep(0.,.105,vQ.y);
    ink *= mix(contact,1.,vAxis.w*(1.-abs(vPose.z)));
  }
  pixel = vec4(ink,1.);
}
