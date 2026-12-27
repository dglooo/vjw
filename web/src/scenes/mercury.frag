#version 300 es
precision highp float;
in vec3 vN, vPoint;
in float vBlur;
out vec4 pixel;

float card(float d,float width,float gloss) {
  float edge=min(.12,.52*fwidth(d))+gloss;
  return (1.-smoothstep(max(0.,width-edge),width+edge,abs(d)))*min(1.,width/edge);
}
float taper(float x) { return sqrt(max(0.,1.-x*x)); }

void main() {
  vec3 V=normalize(vec3(-.25*vPoint.x,.28*(.42-vPoint.y),1.));
  vec3 n=normalize(vN);
  vec3 r=reflect(-V,n);
  float f=abs(dot(n,V));
  // Fixed red panels reflected in a nearly black room. The thin second card
  // follows the shoulder of the pool, with darkness between the two ribbons.
  float roof=smoothstep(.09,.39,r.y);
  float end=taper((r.x-.286)/.692);
  float d=r.z+.26+.154*r.x-.11*r.x*r.x;
  float ribbon=card(d,.176*end,.009)*roof;
  float rake=card(r.z+.787-.16*r.x,.065*taper((r.x+.14)/.69),.008)*roof;
  float panel=card(r.z-.16+.36*r.y,.137,.018)*smoothstep(.46,.86,-r.x)
             +card(r.z+.49+.48*r.y,.082,.015)*smoothstep(.41,.75,r.x);
  float rim=.78*card(f-.162,.039,.013)*smoothstep(-.64,.34,r.x-r.y);
  float bottom=card(r.z-.014-.13*r.x,.106,.022)*smoothstep(.23,.55,-r.y);
  float red=max(rim,max(panel,max(bottom,max(ribbon,rake))));
  float soft=exp(-14.*(1.-dot(r,normalize(vec3(-.32,.53,.74)))));
  float bounce=exp(-10.*(1.-dot(r,normalize(vec3(.65,-.1,.75)))));
  vec3 c=vec3(.016,.003,.004)+vec3(.067,.035,.026)*soft+vec3(.062,.003,.002)*bounce;
  c+=vec3(1.,.006,.002)*red;
  // Narrow warm strip above the main red panel, and a softer rake on the left.
  float silver=card(d+.095,.024*end,.024)*smoothstep(.72,.885,r.y);
  float side=card(r.z-.075+.36*r.y,.039,.058)*smoothstep(.74,.93,-r.x)*smoothstep(.04,.37,r.y);
  c+=vec3(.85,.815,.764)*(silver+.75*side);
  pixel=vec4(c,vBlur);
}
