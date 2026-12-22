#version 300 es
precision highp float;
precision highp int;
uniform float uDensity, uTime, uSpray;
uniform int uPart;
in vec3 vPoint, vNormal;
in vec2 vUV;
in vec3 vWater;
out vec4 color;

float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 a=floor(p), b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
             mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float bell(float x) { return 1./(1.+x*x); }

// A damp silk weave, tension folds beside the stitching and narrow
// wrinkles carried out to the hem. Work in the deformed tangent frame.
vec3 silk(vec3 n,vec3 eye) {
  float s=vUV.x, r=vUV.y;
  float seam=min(fract(s),1.-fract(s));
  float fold=sin(19.*s+8.*r+sin(7.*r-3.1*uTime));
  float t=78.*s+11.*fold+11.*r-3.4*uTime;
  vec2 thread=vec2(7.*s+fold,29.*r-4.3*uTime);
  float creases=noise(thread)+.37*noise(thread*3.9);
  float wet=noise(vUV*vec2(128.,320.));
  float nearSeam=bell(8.*seam);
  float relief=.00082*sin(t)+.0038*creases+.00044*wet;
  relief*=r*(.41+nearSeam+.59*r*r);
  vec3 dx=dFdx(vPoint), dy=dFdy(vPoint);
  vec3 across=cross(dy,n), along=cross(n,dx);
  float det=dot(dx,across);
  vec3 slope=dFdx(relief)*across+dFdy(relief)*along;
  n=normalize(n-sign(det)*slope/max(abs(det),1.e-10));

  float fresnel=1.-clamp(dot(n,eye),0.,1.);
  vec3 lamp=normalize(vec3(-.65,.81,.34));
  vec3 ray=reflect(-eye,n);
  float key=.5+.5*dot(n,lamp);
  float sheen=pow(fresnel,2.7);
  float high=pow(max(0.,dot(ray,normalize(vec3(-.38,.74,-.52)))),12.);
  float strip=bell(12.*(ray.x-.4*ray.y-.61))*smoothstep(-.2,.75,ray.y);
  float weave=.85+.12*wet+.078*creases;
  float dye=.16+.75*key*key+.28*sheen+.2*r-.26*nearSeam;
  dye*=weave*(.51+.49*smoothstep(0.,.32,r));
  vec3 c=vec3(1.,.009,.014)*dye;
  c+=vec3(.64,.054,.029)*(.38*key+.49*sheen+.2*strip);
  c+=vec3(1.,.91,.882)*(.39*high+.19*strip+.73*sheen*sheen)*wet;
  float groove=1.-smoothstep(.002,.006+fwidth(s),seam);
  c*=1.-.64*groove;
  float stitch=bell(585.*(seam-.009))*smoothstep(.04,.43,fract(95.*r));
  float piping=bell(242.*(r-.993));
  c+=vec3(.96,.34,.26)*(.33*stitch+.65*piping);
  c+=.56*smoothstep(.992-fwidth(r),1.,r);
  c+=smoothstep(.88,1.,wet)*(.27+.36*sheen);
  return c;
}

vec3 chrome(vec3 n,vec3 eye) {
  vec3 ray=reflect(-eye,n);
  float edge=1.-clamp(dot(n,eye),0.,1.);
  float bar=dot(ray,vec3(.88,.474,0));
  float key=bell(16.*(bar+.71))+bell(23.*(bar-.81));
  float sky=bell(12.*(ray.y-.83));
  float rim=pow(edge,2.1);
  vec3 silver=vec3(.96,.98,1.);
  vec3 c=silver*(.032+.95*key+.58*sky+.81*rim);
  c+=vec3(.34,.007,.002)*smoothstep(.05,.9,ray.y)*(.83-.35*ray.z);
  return c;
}

vec4 water() {
  if(uPart==5) {
    float y=1.-abs(vUV.y);
    float drop=exp(-5.8*vUV.x*vUV.x)*y*(2.-y);
    drop*=.68+.64*smoothstep(-.18,1.,vUV.y);
    return vec4(vec3(.96,.98,1.),drop*vWater.x);
  }
  if(uPart==6) {
    vec2 uv=vUV*vec2(14.,8.)-vec2(0.,uSpray*7.);
    float flow=noise(uv+1.5*vWater.z);
    float lace=noise(uv*vec2(3.1,1.7)+flow*3.);
    float thread=bell(21.*(flow-.58+.27*(lace-.5)));
    float foam=(.51*thread+.092*flow)*(.4+.91*lace);
    return vec4(vec3(.99),foam*vWater.x*uDensity);
  }
  vec2 p=gl_PointCoord*2.-1.;
  float r=length(p);
  float drop=1.-smoothstep(.16,1.,r);
  float ring=bell((r-.72)*9.)*(.46-.41*p.y);
  float glint=bell(length(p-vec2(.18,.43))*4.);
  float mist=uPart==7?.91:.12;
  return vec4(.96,.98,1.,(drop*mist+.75*ring+.84*glint)*vWater.x);
}

void main() {
  if(uPart>=5) {
    color=water();
    return;
  }
  vec3 eye=normalize(vec3(0,0,1./.21)-vPoint);
  vec3 n=normalize(vNormal);
  if(dot(n,eye)<0.) n=-n;
  color=vec4(uPart==0?silk(n,eye):chrome(n,eye),1.);
}
