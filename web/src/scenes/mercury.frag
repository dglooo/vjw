#version 300 es
precision highp float;
uniform highp int uPart;
uniform float uFlow;
in vec3 vN, vPoint;
in vec2 vFilm;
in float vBlur;
out vec4 pixel;

float sq(float x) { return x*x; }
float card(float d,float width,float gloss) {
  float edge=min(.24,.5*fwidth(d))+gloss;
  return (1.-smoothstep(max(0.,width-edge),width+edge,abs(d)))*min(1.,width/edge);
}
float taper(float x) { return sqrt(max(0.,1.-x*x)); }
float box(vec2 q,float rough) {
  float d=dot(q,q);
  float e=min(1.6,fwidth(d)*.57)+rough;
  return 1.-smoothstep(1.-e,1.+e,d);
}

vec3 bead(vec3 n) {
  vec3 V=normalize(vec3(-.76*vPoint.x,.24*(.47-vPoint.y),1.));
  vec3 r=reflect(-V,n);
  float top=smoothstep(.33,.57,r.y);
  float x=r.x+.18*vPoint.x-.075;
  float z=r.z+.32-.083*r.x;
  float red=box(vec2(x/.58,z/.215),.23)*top;
  float side=box(vec2((r.z+.29)/.21,(r.y-.133)/.27),.36)*smoothstep(.58,.9,-r.x);
  float rim=box(vec2((r.z+.18)/.235,(r.y-.43)/.36),.45)*smoothstep(.59,.86,r.x);
  float glint=box(vec2((x+.023)/.42,(z+.102)/.077),.47)*top;
  float low=exp(-9.*sq(r.z+.67)-11.*sq(r.y+.41));
  float soft=exp(-8.*(1.-dot(r,normalize(vec3(-.56,.41,.83)))));
  vec3 c=vec3(.023,.007,.006)+vec3(.12,.069,.051)*soft+vec3(.16,.005,.002)*low;
  c+=vec3(1.,.004,.003)*(red+.93*side+.86*rim);
  return c+vec3(.99,.84,.75)*glint*max(0.,1.-3.5*vBlur);
}

// Fine folds travel around the tube, following the slow bend beneath them.
// Keep the central bulge smooth. Let the reflected light break up at the edges.
vec3 ripples(vec3 n) {
  float x=vFilm.x,t=vFilm.y;
  float a=5.6*x+.64*uFlow;
  float q=t+.091*sin(a+2.7*t)+.036*sin(14.*x+4.*t-.72*uFlow)+.015*sin(26.*x-4.2*t+uFlow);
  float swell=sin(13.*q-2.*x)+.51*sin(23.*q+5.6*x+.43*uFlow)+.19*sin(40.*q-4.*x);
  float side=smoothstep(.13,.52,abs(x-.15));
  float lip=1.-smoothstep(.19,.47,abs(t));
  float amplitude=uPart==2 ? .37 : .026+.19*side+.081*lip+.28*smoothstep(.82,1.39,t);
  amplitude*=smoothstep(.018,.26,abs(t));
  float twist=amplitude*swell;
  n.yz=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*n.yz;
  n.x+=amplitude*(.23*cos(19.*q+8.*x)+.21*sin(6.*q-13.*x));
  return normalize(n);
}

vec3 lacquer(vec3 n) {
  vec3 V=normalize(vec3(-.25*vPoint.x,.28*(.42-vPoint.y),1.));
  vec3 r=reflect(-V,n);
  float f=abs(dot(n,V));
  // Split ceiling panels, tapering to a point on opposite sides of the dome.
  float roof=smoothstep(.07,.32,r.y);
  float d=r.z+.21+.161*r.x;
  float primary=card(d,.135*taper((r.x-.5)/.458),.018);
  float upper=card(r.z+.611-.138*r.x,.084*taper((r.x+.08)/.556),.009);
  float lip=card(r.z+.832-.063*r.x,.031*taper((r.x+.1)/.506),.009);
  float red=roof*max(primary,max(upper,lip));

  float left=smoothstep(.53,.89,-r.x);
  float right=smoothstep(.52,.8,r.x);
  float wall=r.z-.122+.46*r.y;
  float side=card(wall-.103,.067*taper((r.y-.17)/.62),.013)*left
            +card(r.z+.31+.56*r.y,.069*taper((r.y+.07)/.68),.013)*right;
  float fine=card(wall+.19,.017,.007)*left+card(r.z+.57+.53*r.y,.023,.006)*right;
  float rim=.68*card(f-.161,.023,.019)*smoothstep(-.37,.62,r.x-r.y);
  float bottom=card(r.z-.053-.46*r.x,.114*taper((r.x+.13)/.68),.026)*smoothstep(.32,.62,-r.y);
  float floorPanel=card(r.y+.36-.13*r.x,.071*taper((r.x-.18)/.53),.024)*smoothstep(.39,.78,r.z);
  red=max(red,max(max(side,.91*fine),max(max(floorPanel,bottom),rim)));

  float soft=exp(-19.*(1.-dot(r,normalize(vec3(-.36,.57,.76)))));
  float bounce=exp(-11.*(1.-dot(r,normalize(vec3(.65,-.19,.75)))));
  float sheen=exp(-61.*sq(wall+.031)-3.*sq(r.y-.29))*left;
  float silver=card(wall+.012,.023,.032)*left*taper((r.y-.274)/.234);
  vec3 c=vec3(.015,.003,.003)+vec3(.112,.064,.05)*soft+vec3(.083,.009,.005)*bounce;
  c+=vec3(.122,.083,.069)*sheen+vec3(.78,.69,.62)*silver;
  c+=vec3(.998,.007,.004)*red*(.929+.071*cos(4.3*r.x-4.*r.y));
  return c;
}
void main() {
  if (uPart==3) {
    float alpha=clamp(vFilm.y+.55-abs(vFilm.x),0.,1.);
    pixel=vec4(.019,.005,.003,alpha);
  } else {
    vec3 n=normalize(vN);
    pixel=vec4(uPart==4 ? bead(n) : lacquer(ripples(n)),vBlur);
  }
}
