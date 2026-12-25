precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uFlow, uClock, uFlutter, uOpen;
uniform vec2 uRes;
uniform vec4 uDrops[4];
uniform vec4 uTips[4];
out vec3 vSpeck;
void main() {
  vec3 p;
  float size, energy;
  bool water = gl_VertexID < 8;
  if (gl_VertexID < 4) {
    vec4 drop = uDrops[gl_VertexID];
    p = drop.xyz;
    p.y -= 1080.*drop.w*drop.w;
    size = 3.+14600./max(300.,-p.z);
    energy = smoothstep(-244.,-232.,p.y);
  } else if (water) {
    vec4 tip = uTips[gl_VertexID-4];
    p = tip.xyz;
    size = (8800.+7200.*tip.w)/max(300.,-p.z);
    energy = .56+.44*tip.w;
  } else {
    float i = float(gl_VertexID);
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    h = fract((h.xyzw+h.zwxy)*h.ywzx);
    float d = 398.+3420.*h.z;
    float speed = .018+.033*h.w;
    float x = 1150.+(h.x-.5)*(h.w < .76 ? 720. : 2580.);
    x += 38.*sin(.39*uFlow+i)+5.*sin(.8*uClock+i)+3.*uFlutter*cos(i);
    float y = 1220.*fract(h.y+uClock*speed*.46+uFlow*.003)-141.;
    p = vec3((x-836.)*d/1190.,(470.5-y)*d/1190.,-d);
    float ray = (.718*(x-1236.)+y-52.)/(52.+max(0.,y)*.27);
    float beam = exp(-ray*ray)*smoothstep(725.,1040.,x)*(1.-smoothstep(1222.,1450.,x));
    float focus = 1.-smoothstep(580.,1650.,abs(d-1740.));
    size = (.9+1.75*h.w)*(1.+(1.-focus)*2.6);
    float spark = .5+.5*sin(.83*uFlow+i*13.);
    energy = (.083+.59*beam)*(.27+.73*focus)*(.26+.74*h.x)*(.5+spark);
    energy *= 1.+.53*uFlutter+.14*uOpen;
  }
  gl_PointSize = max(1.,size*uRes.y/941.);
  vSpeck = vec3(energy,water ? 1. : 0.,size);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
}
