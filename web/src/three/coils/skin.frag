precision highp float;
uniform sampler2D uPlate;
uniform vec3 cameraPosition;
uniform float uClock, uFlow, uOpen, uFlutter, uSnare;
in vec3 vRest, vNormal, vPoint;
in vec4 vWet;
in vec2 vCrown;
out vec4 frag;
const vec2 film = vec2(1672.,941.);
void main() {
  float s = vWet.x;
  vec2 p = film*.5 + vec2(vRest.x,-vRest.y)*(-1190./vRest.z);
  p.x = abs(p.x);
  float shade = 1.;
  if (s > .87) {
    float margin = max(0.,p.x+.237*(p.y-195.)-1553.);
    p.x -= 1.8*margin;
    shade = exp(-margin*.012);
  }
  if (s > .325 && s < .455) {
    float underside = max(0.,p.y-325.-.28*(p.x-222.));
    p.y -= .67*underside;
    shade *= exp(-underside*.008);
  }
  vec2 uv = p/film;
  vec3 c = texture(uPlate,uv).rgb;
  if (s > .77 && s < .87) {
    // Reuse the upright coil's scales for the hidden underside of the last loop.
    float start = max(119.-.58*(p.x-1350.),67.-.325*(p.x-1440.));
    float d = max(0.,p.y-start);
    uv = vec2(535.-.76*d,24.+.81*(p.x-1302.)-.13*d)/film;
    c = mix(c,textureLod(uPlate,uv,.56).rgb,smoothstep(4.,24.,d));
    shade = exp(-d*.006);
  }
  if (s > .87) {
    // Unroll the cap past the top tangency. A rigid yaw exposes rows that
    // project onto less than one texel from the original vantage point.
    float turn = (1.-smoothstep(5.,63.,vCrown.x))*smoothstep(8.,38.,vCrown.y);
    uv += vec2(.082,.53)*max(0.,55.-vCrown.x)*smoothstep(8.,38.,vCrown.y)/film;
    vec3 cap = mix(textureLod(uPlate,p/film,2.81).rgb,textureLod(uPlate,uv,.6).rgb,.69);
    c = mix(c,cap,turn);
  }
  vec3 V = normalize(cameraPosition-vPoint);
  vec3 N = normalize(vNormal);
  N *= dot(V,N) < 0. ? -1. : 1.;
  vec3 light = normalize(vec3(.39 + .4*sin(.67*uFlow),.78,.51));
  float halfDot = abs(dot(N,normalize(light+V)));
  float spec = pow(min(1.,halfDot),9.);
  float detail = max(0.,c.g-textureLod(uPlate,uv,1.86).g);
  float glint = pow(.5+.5*sin(.02*p.x-.031*p.y+.7*uFlow+2.*N.y),5.);
  float roll = .12*vWet.z + (.19+.21*glint)*vWet.y;
  float sweat = min(1.7,roll+glint*(.27+.37*uFlutter+.21*uSnare)+.41*spec);
  c *= .929 + .071*vWet.z + .048*vWet.y;
  c += vec3(.89,1.,.73)*detail*sweat;
  c += vec3(.79,1.,.54)*(.027*spec+.039*vWet.w)*smoothstep(.036,.24,c.g);
  if (s > .87) {
    vec2 eye = p-vec2(1265.,257.);
    vec2 q = (eye+vec2(9.+5.*sin(.8*uClock)-6.*uOpen,17.))/vec2(2.65,1.06);
    c += vec3(.87,1.,.91)*(.75*exp(-dot(q,q))+.027*exp(-.044*dot(q,q)));
    c += vec3(.63,.88,.36)*.18*exp(-dot(eye/vec2(3.,17.),eye/vec2(3.,17.)));
  }
  frag = vec4(c*shade,1.);
}
