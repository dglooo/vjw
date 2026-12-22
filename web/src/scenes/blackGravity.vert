#version 300 es
precision highp float;
// Original inverted cast. Y is down in the art, Z towards the viewer.
uniform vec2 uGrid, uOffset;
uniform float uView, uTime, uBass, uKick, uFlow, uOpen;
out vec2 vArt, vStage;
out vec3 vNormal, vRest;

float lobe(vec2 p, vec2 r) {
  vec2 a = p/r;
  return exp2(-dot(a,a));
}

float head(vec2 a) {
  vec2 p = a-vec2(834.,386.);
  vec2 r = p/vec2(161.,217.);
  float z = 171.*exp2(-1.22*dot(r,r)*dot(r,r));
  // Orbital sockets and relaxed lids under the brows.
  vec2 eye = vec2(abs(p.x)-71.,p.y);
  eye.y += .08*eye.x;
  z -= 38.*lobe(eye,vec2(47.,32.));
  z += 23.*lobe(eye-vec2(0.,4.),vec2(35.,12.));
  z += 24.*lobe(eye-vec2(0.,42.-.003*eye.x*eye.x),vec2(49.,23.));
  z += 29.*lobe(eye+vec2(-19.,61.),vec2(49.,43.));
  z += 38.*lobe(p+vec2(0.,37.),vec2(23.,68.));
  z += 53.*lobe(p+vec2(0.,79.),vec2(21.,22.));
  vec2 mouth = p+vec2(0.,134.-.001*p.x*p.x);
  z += 31.*lobe(mouth,vec2(64.,41.));
  z += 17.*lobe(mouth-vec2(0.,11.),vec2(39.,8.));
  z += 20.*lobe(mouth+vec2(0.,12.),vec2(42.,10.));
  z += 32.*lobe(p+vec2(0.,190.),vec2(69.,36.));
  return z;
}

mat2 turn(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}

struct Surface { vec3 atRest; vec3 moved; };

Surface sculpt(vec2 p) {
  vec2 q = p-vec2(836.,386.);
  float column = 1.-smoothstep(170.,246.,abs(q.x));
  float face = column*smoothstep(62.,281.,p.y)*(1.-smoothstep(633.,783.,p.y));
  float tilt = face*(1.-smoothstep(480.,589.,p.y));
  float radius = length(vec3(q.x,.77*q.y,48.));
  float wings = (1.-face)*(1.-smoothstep(135.,321.,p.y));
  float ridge = .043*radius-.022*p.y;
  float z = column*head(p) + wings*(59.+24.*cos(.012*q.x)+7.*sin(ridge));
  vec3 a = vec3(q,z), b = a;
  b.xz = turn(tilt*(.106*sin(.71*uTime)+.023*uBass))*b.xz;
  b.yz = turn(tilt*(.047*cos(.58*uTime)-.061*uOpen+.028*uKick))*b.yz;
  b.xy += face*uOffset;
  // A tension front travels up the mantle. The roots and stage stay pinned.
  float ripple = sin(.029*radius-4.5*uTime);
  float draw = uBass*.68+uFlow;
  b.z += wings*((3.+6.*draw)*sin(ridge+1.9*uTime)+6.*uKick*ripple);
  b.y += wings*(1.-smoothstep(66.,124.,p.y))*smoothstep(0.,47.,p.y)
          *((3.+3.*draw)*ripple-5.*uKick);
  b.z += tilt*((1.4+2.2*uFlow)*cos(.034*p.y-3.1*uTime)+3.4*uKick*ripple);
  return Surface(a,b);
}

void main() {
  vec2 uv = vec2(gl_VertexID/2,gl_InstanceID+gl_VertexID%2)/uGrid;
  vArt = vec2(836.+(uv.x-.5)*uView,uv.y*941.);
  if (uGrid.x==1.) {
    vStage = vArt;
    vRest = vNormal = vec3(0.,0.,1.);
    gl_Position = vec4(2.*uv.x-1.,1.-2.*uv.y,0.,1.);
    return;
  }
  Surface a = sculpt(vArt);
  Surface b = sculpt(vArt+vec2(3.,0.)), c = sculpt(vArt+vec2(0.,3.));
  vRest = normalize(cross(b.atRest-a.atRest,c.atRest-a.atRest));
  vNormal = normalize(cross(b.moved-a.moved,c.moved-a.moved));
  vStage = a.moved.xy+vec2(836.,386.);
  gl_Position = vec4(2.*a.moved.x/uView,1.-vStage.y/470.5,-a.moved.z/600.,1.);
}
