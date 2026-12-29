
flat out mat3 vAxes;
flat out vec3 vCenter;
flat out float vRadius, vId;
out vec2 vUv;
mat2 rot(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
mat3 turn(vec3 a) {
  mat2 x=rot(a.x), y=rot(a.y), z=rot(a.z);
  return mat3(z[0],0.,z[1],0.,0.,0.,1.)*
         mat3(y[0].x,0.,-y[0].y,0.,1.,0.,y[0].y,0.,y[0].x)*
         mat3(1.,0.,0.,0.,x[0],0.,x[1]);
}

void main() {
  uint id=uint(gl_InstanceID)*19u;
  float i=float(gl_InstanceID);
  vId=i;
  float a=hash(id+1u),b=hash(id+2u),c=hash(id+3u),d=hash(id+4u),e=hash(id+5u);
  float side=2.*mod(i,2.)-1.;
  float t=uClock;
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vUv=q;
  if(uMist) {
    float life=fract(a+uFlow*(.58+b*.46));
    float r=life*(555.+110.*c);
    float spread=(.161+1.05*pow(d,3.))*(2.*e-1.);
    vec2 dir=vec2(spread*(.87+.25*uBass),side);
    float size=.41+2.26*pow(hash(id+6u),3.);
    vec2 pt=r*dir+vec2(0.,origin());
    pt.x+=13.*sin(6.*life+36.*b)*sqrt(life);
    pt+=q.y*dir*(size+sq(c)*7.2)+q.x*vec2(dir.y,-dir.x)*size;
    float depth=r*(hash(id+7u)-.44)*1.29;
    gl_Position=vec4(pt/span(),-depth/1950.,1.);
    vRadius=(.155+2.14*pow(hash(id+8u),2.7))*(1.-.65*life)*spray();
    return;
  }

  vec3 p,angles;
  float h;
  if(i<2.) {
    float wind=sin(t*1.16+i*2.);
    float travel=1.-uOpen;
    float gap=travel*max(34.,131.+29.*sin(t*1.44)-42.*uBass-36.*uPunch);
    h=173.+uOpen*9.+5.*uBass;
    angles=vec3(-side*(.183+.067*wind+.055*crack()+travel*.13*cos(t*.94)),
                 side*(.155+.049*cos(t*1.5+i)+travel*.085*wind),
                 -.414-.135*i+.067*sin(t*1.8+i)+travel*.169*wind+.036*uPunch);
    vAxes=turn(angles);
    // Keep the two support points coincident while the blocks rock on impact.
    p=vec3(side*gap,origin()+side*gap*.31,0.);
    vec3 arm=vAxes*vec3(side,side,1.)*(1.-bevel)+vec3(side*bevel,0.,0.);
    // Bound the opposite corner against the sloping top or bottom frustum plane.
    vec3 plane=vec3(0.,side,(span().y-12.)/lens);
    float reach=dot(arm,plane)+dot(abs(transpose(vAxes)*plane),vec3(1.));
    h=min(h,(span().y-12.-dot(p,plane))/reach);
    p+=h*arm;
  } else {
    angles=vec3(a,b,c)*6.+vec3(d-.4,c-.55,e-.5)*uFlow*2.3;
    vAxes=turn(angles);
    if(i<4.) {
      h=91.;
      p=vec3(side*(span().x*.64+40.*sin(t*.5+i)), -side*(317.+46.*sin(t*.7+i)),1220.);
    } else if(i<144.) {
      float progress=fract(a+uFlow*(.067+.052*b));
      float r=1180.-progress*915.;
      float z=mix(-300.,150.,e)-90.*progress;
      float fan=(hash(id+7u)-.5)*(586.-progress*83.);
      p=vec3(side*(r-.29*fan),origin()+side*(r*.41+fan)+21.*sin(1.8*t+c*21.),z);
      h=(12.+sq(d)*54.)*(1.-smoothstep(.68,.92,progress))+.1;
    } else {
      float life=fract(a+uFlow*(.41+.35*c));
      float r=life*629.;
      p=vec3((b-.5)*r*1.16,origin()+side*r,(e-.5)*r);
      h=.1+(6.+sq(d)*27.)*spray()*smoothstep(0.,.34,life);
    }
  }
  vRadius=h;
  vCenter=p;
  vec2 screen=p.xy/(1.-p.z/lens);
  vec2 extent=(abs(vAxes[0].xy)+abs(vAxes[1].xy)+abs(vAxes[2].xy)+1.74*abs(screen)/lens);
  gl_Position=vec4((screen+q*h*extent/(1.-(p.z+1.74*h)/lens))/span(),0.,1.);
}
