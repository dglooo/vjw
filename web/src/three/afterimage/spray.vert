precision highp float;
uniform vec4 uMotion,uBeat,uFeet;
uniform vec2 uSize;
uniform float uPixel;
out vec3 vCol;
float rand(float n){ return fract(sin(n)*43758.5453); }

void main() {
  float id=float(gl_VertexID);
  vec4 a=vec4(rand(id+3721.),rand(id+238.),rand(id+137.),rand(371.-id));
  float t=uMotion.y,z=-199.,sz=1.;
  bool red=(gl_VertexID&1)==0;
  vec2 p;
  float light;
  if(gl_VertexID%3==0){
    float life=fract(a.r+t*(.46+.56*a.b));
    vec2 ankle=red?uFeet.xy:uFeet.zw;
    float strength=red?uBeat.x:uBeat.y;
    float speed=1.+.65*strength+.53*uBeat.z;
    float r=(a.g*2.-1.)*pow(a.b,2.);
    p=vec2(ankle.x+(red?-54.:-3.)+life*r*speed*281.,red?767.:757.);
    p.y+=15.*(a.a-.5)-life*(1.-life)*481.*pow(a.a,5.)*speed;
    z=-73.+203.*a.g;
    light=sin(life*3.14159)*(.15+1.83*a.b)*(.48+.71*rand(id-491.));
    sz=1.+2.4*a.a*a.b;
  } else {
    p=vec2(836.+(red?-1.:1.)*947.*a.r,793.-771.*a.g*a.g);
    p+=vec2(46.*sin(t*.7+a.b*7.+p.y*.025),27.*sin(a.a*9.-t*.54));
    light=.65*pow(a.b,3.)*smoothstep(48.,627.,p.y);
    sz=.86+a.a*a.b;
  }
  vCol=(red?vec3(1.,.038,.109):vec3(.13,.425,1.))*light+light*light*.22;
  gl_Position=vec4((p-vec2(836.,470.5))*vec2(2.,-2.)/uSize,-z/1000.,1.);
  gl_PointSize=max(1.,sz*uPixel);
}
