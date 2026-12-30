precision highp float;
in vec3 position, normal;
in vec2 uv;
in vec4 base, flight, bow;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec4 uTime, uBeat;
uniform float uDrive, uPart;
out vec3 P, N;
const float tau=6.2831853;

vec3 skin(float t, float a, vec3 radial, vec3 tangent){
  float e=1.-t, phase=flight.w;
  float q=bow.w;
  float stretch=smoothstep(.3,.97,q);
  float recoil=smoothstep(1.,1.51,q);
  float pinch=stretch*(1.-recoil);
  float swell=.87+.094*sin(t*13.-phase-7.*q)+.056*sin(t*29.+phase-9.*q);
  float shoulder=.74*e*e*e*e+.116*e;
  float neck=(.11+.13*e)*(1.-pinch*smoothstep(.23,.99,t))+.14*recoil;
  float w=base.w*(shoulder+neck)*swell;
  w*=sqrt(max(.0001,1.-pow(max(t,0.),15.)));
  float crease=sin(3.*a+4.*t+phase)+.45*sin(5.*a-11.*t+phase);
  w*=1.+(.055+.073*e)*crease;
  vec3 spine=base.xyz+t*(flight.xyz+e*bow.xyz);
  return spine+(sin(a)*tangent*(1.+1.1*e*e)+cos(a)*radial)*w;
}
void main(){
  if(uPart>7.5){
    float a=atan(position.x,position.z);
    float standing=smoothstep(-.2,.45,cos(a));
    float wave=a*19.+uTime.y*2.;
    float ripples=a*41.-uTime.y*1.5;
    float q=.009*sin(wave)+.005*sin(ripples);
    P=position;
    P.y+=q+standing*(.023*uTime.z+.018*uBeat.x+.14*uDrive)-.116*(1.-standing);
    vec3 slope=vec3(cos(a),0.,-sin(a))*(.233*cos(wave)+.28*cos(ripples));
    N=normalize(normal-normal.y*slope);
  }else if(uPart<6.5){
    vec3 radial=normalize(vec3(base.x,0.,base.z));
    vec3 tangent=vec3(radial.z,0.,-radial.x);
    float t=uv.y, s=uv.x*tau;
    P=skin(t,s,radial,tangent);
    vec3 dx=skin(t,s+.017,radial,tangent)-skin(t,s-.017,radial,tangent);
    vec3 dy=skin(t+.002,s,radial,tangent)-skin(t-.002,s,radial,tangent);
    N=t>=.999?normalize(flight.xyz-bow.xyz):normalize(cross(dx,dy));
  }else{
    // Conserve volume as surface tension rounds each detached ellipsoid.
    vec3 axis=normalize(flight.xyz+vec3(0.,.00001,0.));
    float major=1.+flight.w;
    float minor=inversesqrt(major);
    vec3 along=axis*dot(axis,position);
    P=base.xyz+base.w*((position-along)*minor+along*major);
    N=(normal-along)/minor+along/major;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
