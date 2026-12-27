#version 300 es
// МУАР · original VeeJay Wizard two-centre spiral field.
precision highp float;
uniform vec2 uRes;
uniform float uDensity;
uniform vec4 uSheet, uPrevious, uStrokes;
out vec4 color;

vec2 axis(float a) { return vec2(cos(a), sin(a)); }

// Logarithmic spacing crowds the print at each lip. The wider, skewed
// outer turns lean into the diagonal where the two sheets meet.
vec3 well(vec2 p, vec4 sheet, float side) {
  float join = sheet.x, t = sheet.y, bass = sheet.z;
  float spin = mix(side, 1., join);
  vec2 c = vec2(-.348*side-.011, .113*side-.037);
  c += .011*axis(t*side*.81);
  vec2 q = p - mix(c, .035*axis(.63*t), join);
  float slope = mix(.16*side, .36, smoothstep(.20,.52,length(q)));
  q.y -= q.x*(mix(slope,.17,join) + .052*sin(t*spin));
  q.y -= join*.079*sin(q.x*6.3-.74*t);
  q.y *= 1.27 + .14*join;
  float r = length(q);
  float lip = r - mix(.195-.012*side, .302, join) - .012*bass;
  vec2 dir = q / max(.00001,r);
  vec2 tip = mix(side*vec2(.52,-.85), axis(.51*t-.6), join);
  float curl = .5 + .5*dot(dir,tip);
  float turns = 5.05*log(1.+36.*max(0.,lip));
  turns += (3.8 + 3.4*join)*curl*curl + .65*dot(dir,axis(1.12*t*spin+.87));
  return vec3(turns, atan(q.y,q.x + .000001)/6.2831853, lip);
}

vec3 field(vec2 p, vec4 sheet) {
  vec3 a = well(p,sheet,1.), b = well(p,sheet,-1.);
  float d = a.x-b.x;
  float ridge = sqrt(d*d+.023);
  float distanceToLip = min(a.z,b.z);
  float along = dot(p,vec2(.76,.65));
  float ripple = sin(7.*ridge+69.*along-3.4*sheet.y);
  float neck = (1.-smoothstep(.16,.72,sheet.x))*exp2(-.58*ridge);
  float phase = .5*(a.x+b.x-ridge) + neck*(4.3+(.07+.11*sheet.w)*ripple);

  // The kick only bends the nearby turns as its pressure front travels out.
  vec4 delta = (uStrokes - .53*distanceToLip)*19.;
  vec4 front = exp2(-delta*delta);
  phase += .16*dot(front,vec4(1.))*smoothstep(0.,.07,distanceToLip);
  // Opposite winding numbers leave one continuous spiral after the pinch.
  return vec3(uDensity*phase-.66*sheet.y, 3.*a.y-2.*b.y, distanceToLip);
}

void main() {
  vec2 p = (gl_FragCoord.xy-.5*uRes)/min(uRes.y,uRes.x*.72);
  vec3 now = field(p,uSheet);
  vec3 before = field(p,uPrevious);
  // Only unwrap the angular terms. Preserve full turns of motion on D.
  vec3 radial = vec3(dFdx(now.x),dFdy(now.x),now.x-before.x);
  vec3 angle = vec3(dFdx(now.y),dFdy(now.y),now.y-before.y);
  vec3 span = radial + (fract(angle+.5)-.5);
  float w = clamp(length(span*vec3(1.,1.,.75)),.0001,1.);
  // Integrate the square wave over the pixel and the shutter interval.
  vec2 edges = abs(fract(now.x+now.y + vec2(-.5,.5)*w)-.5);
  float ink = .5 + .5*(edges.y-edges.x)/w;
  float aa = max(.0001,.55*fwidth(now.z)+.35*abs(now.z-before.z));
  ink *= smoothstep(-aa, aa+.003, now.z);
  color = vec4(vec3(ink),1.);
}
