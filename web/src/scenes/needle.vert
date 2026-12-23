
// Head axis, forward rake, then a three-quarter yaw into the shot.
vec3 axis(vec3 p) {
  p.yz = turn(.15)*p.yz;
  p.xy = turn(.314)*p.xy;
  p.xz = turn(-.503)*p.xz;
  return p;
}
vec3 mount(vec3 p) { return vec3(.177,.172-uFlex*.19,-.106)+axis(p); }

void shell(int side, int ring, int j) {
  const vec2 section[12] = vec2[](
    vec2(-.196,.058),vec2(-.172,.096),vec2(.006,.169),vec2(.036,.172),
    vec2(.338,.165),vec2(.405,.145),vec2(.537,.052),vec2(.548,-.069),
    vec2(.426,-.171),vec2(-.004,-.171),vec2(-.181,-.094),vec2(-.196,-.053));
  // Stepped shoulder, brass gasket, carbon housing and bevelled steel carrier.
  const vec2 profile[18] = vec2[](
    vec2(.0,.0),vec2(.0,.59),vec2(.004,.635),vec2(.046,.91),
    vec2(.049,.92),vec2(.099,.954),vec2(.102,.95),vec2(.103,.938),
    vec2(.108,.94),vec2(.109,.963),vec2(.225,1.),vec2(.229,.982),
    vec2(.235,.977),vec2(.236,1.035),vec2(.24,1.067),vec2(.273,1.067),
    vec2(.278,1.046),vec2(.278,0.));
  vec2 level = profile[ring];
  vec2 xz = section[side%12];
  if (ring>=12) {
    xz.x += 1.29*smoothstep(.31,.55,xz.x);
    xz.y += .013*sign(xz.y);
  }
  xz = mix(vec2(.158,0),xz,level.y);
  vLocal = vec3(xz.x,level.x,xz.y);
  vPoint = mount(vLocal);
  float mat = 0.;
  if ((j>=1&&j<=5) || j==10 || j>=13) mat = 1.;
  if (j==7) mat = 2.;
  vData = vec4(mat,float(j),0.,0.);
}

// Each pair is axial position and radius. Compute the sloped normal for
// each band separately to keep the milled breaks between rings crisp.
vec2 radial(vec2 d) {
  return normalize(vec2(d.x,-d.y));
}
void screw(float a, int ring, int j) {
  const vec2 profile[15] = vec2[](
    vec2(.276,.083),vec2(.282,.080),vec2(.284,.075),vec2(.284,.058),
    vec2(.305,.058),vec2(.306,.056),vec2(.318,.056),vec2(.318,.081),
    vec2(.322,.088),vec2(.328,.089),vec2(.398,.089),vec2(.402,.086),
    vec2(.408,.076),vec2(.408,.058),vec2(.404,0.));
  vec3 r=vec3(cos(a),0.,sin(a));
  vec2 level=profile[ring], n=radial(profile[j+1]-profile[j]);
  vLocal = vec3(.153,level.x,.008)+level.y*r;
  vPoint = mount(vLocal);
  vN = axis(r*n.x+Y*n.y);
  vData = vec4(j==9?3.:1.,float(j),a,0.);
}

void pickup(float u, int ring, int j) {
  const vec2 profile[14] = vec2[](
    vec2(.0,0.),vec2(.037,.0175),vec2(.046,.0175),vec2(.051,.0095),
    vec2(.055,.0095),vec2(.056,.008),vec2(.202,.014),vec2(.204,.018),
    vec2(.214,.018),vec2(.215,.034),vec2(.221,.035),vec2(.232,.035),
    vec2(.234,.051),vec2(.29,.053));
  vec3 tip = contact(), body = mount(vec3(-.006,.045,.066));
  vec3 up = normalize(body-tip), x = normalize(cross(up,Z)), z = cross(x,up);
  bool jewel = j<3;
  float a = jewel ? floor(u*8.+.001)*tau/8.+.31*float(ring) : tau*u;
  vec2 level=profile[ring], n=radial(profile[j+1]-profile[j]);
  vec3 r=x*cos(a)+z*sin(a);
  vPoint = tip + up*level.x + r*level.y;
  vLocal = vec3(cos(a),level.x,sin(a));
  if (!jewel) vN = r*n.x+up*n.y;
  vData=vec4(jewel?4.:(j==3 || j==9 || j==10)?2.:(j==8 || j>=11)?0.:1.,float(j),a,0.);
  if (uMirror) vPoint.y *= -1.;
}

void main() {
  vPoint = vLocal = vN = vec3(0.);
  vData = vec4(0.);
  int k = gl_VertexID>>1, j = gl_InstanceID;
  int h = gl_VertexID&1;
  float u = float(k)/uSteps, side = float(h)*2.-1.;
  if (uPart==0) {
    gl_Position=vec4(2.*u-1.,side,0.,1.);
    return;
  }
  if (uPart==1) shell(k,j+h,j);
  if (uPart==2) screw(u*tau,j+h,j);
  if (uPart==3) pickup(u,j+h,j);
  if (uPart==4) { filament(u,side,uint(j)); return; }
  if (uPart==5) { dust(uint(gl_VertexID)); return; }
  if (uPart==6) { shaving(u,side,uint(j)); return; }
  gl_Position=project(vPoint);
}
