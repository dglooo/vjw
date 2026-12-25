precision highp float;
uniform vec2 uRes;
uniform sampler2D uPlate, uNoise, uReflection;
uniform vec4 uDrops[4];
uniform mat4 uSkull;
uniform vec3 cameraPosition;
uniform float uClock, uPressure, uOpen;
in vec3 vPoint;
out vec4 frag;
const vec2 film = vec2(1672.,941.);
void main() {
  vec2 p = film*.5 + vec2(vPoint.x,-vPoint.y)*(-1190./vPoint.z);
  float x = p.x, y = p.y;
  float left = 1052.-339.*smoothstep(675.,743.,y)+583.*smoothstep(790.,881.,y);
  float right = 1168.+458.*smoothstep(743.,810.,y);
  float edge = min(min(x-left,right-x),min(y-647.,905.-y));
  if (edge < 0.) discard;

  vec2 q = vPoint.xz;
  vec2 breeze = texture(uNoise,q*vec2(.00013,.00048)+uClock*vec2(.007,.019)).xy-.5;
  vec2 tilt = breeze*(.91+.58*uPressure);
  float silver = 0.;
  for(int i=0; i<4; i++) {
    vec4 drop = uDrops[i];
    float age = drop.w - sqrt(max(0.,drop.y-vPoint.y)/1080.);
    vec2 dir = q-drop.xz;
    float radius = length(dir);
    float w = (radius - age*159.)*.185;
    float env = exp2(-w*w*.026-1.32*max(age,0.))*smoothstep(-.02,.04,age);
    float wave = sin(w)*env;
    tilt += wave*dir*4./max(radius,1.);
    silver += pow(max(0.,wave),2.)*.66 + env*.055;
  }
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 pos = vec2(uv.x,1.-uv.y)+tilt*vec2(.003,.009);
  vec4 reflection = texture(uReflection,pos);
  vec3 base = texture(uPlate,(p+tilt*vec2(1.3,2.5))/film).rgb;
  vec3 c = mix(base*1.09,reflection.rgb*.89,reflection.a*(.48+.19*uOpen));
  // Broken caustic on wave crests in line with the eye.
  vec3 eye = (uSkull*vec4(409.,204.,-1135.,1.)).xyz-cameraPosition;
  vec3 sight = vPoint-cameraPosition;
  float line = (sight.x-eye.x*sight.z/eye.z+15.*tilt.x)/8.;
  float flicker = .59+.41*sin(q.y*.61+.08*q.x-3.6*uClock);
  float stripe = exp(-line*line)*flicker*(.41+.42*breeze.y);
  c += vec3(.78,.99,.48)*(silver+uOpen*stripe);
  frag = vec4(c,smoothstep(0.,28.,edge));
}
