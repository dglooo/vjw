layout(location=0) in vec4 aBody;
layout(location=1) in vec4 aSurface;
out vec4 vSurface;
out vec3 vPosition;
flat out int vBone;

void main() {
  vec3 p=aBody.xyz;
  int bone=int(aBody.w);
  vSurface=aSurface;
  vBone=bone;
  if (aSurface.w>0.) {
    float tip=aSurface.y*aSurface.y;
    float flutter=sin(uTime*5.7+14.*aSurface.z-3.*aSurface.y);
    float pressure=(.4+uBass+.67*uHats)*tip;
    p.z+=pressure*flutter*min(13.,aSurface.w*.14);
    p.y+=pressure*flutter*min(5.,aSurface.w*.03);
  }
  if (bone==1) {
    p=flap(p);
  } else if (bone==2) {
    vec3 hip=vec3(876.,505.,-83.);
    p-=hip;
    p.x*=.5+.5*uOpen;
    p.xy=turn(.19*(1.-uOpen)+.12*sin(.95*uTime)+.053*cos(uWing-1.6)-.064*uSub)*p.xy;
    p.yz=turn(-.29*(1.-uOpen)+.21*cos(uWing-1.)) * p.yz;
    p+=hip;
  } else if (bone==3) {
    p.yz=turn(.35*(1.-uOpen)+.16*cos(uWing-.78))*(p.yz-vec2(535.,48.))+vec2(535.,48.);
    p.x+=8.*sin(uWing-1.)*smoothstep(554.,638.,p.y);
  } else {
    float neck=1.-smoothstep(190.,333.,p.y);
    float gaze=.104*sin(uTime*1.62)+.065*sin(3.81*uTime)-.07*uBass;
    vec3 joint=vec3(752.,205.,83.);
    p-=joint;
    p.xz=turn(neck*gaze)*p.xz;
    p.xy=turn(neck*(.061*cos(1.58*uTime)+.117*(1.-uOpen)-.065*uRecoil))*p.xy;
    p+=joint;
    p.y+=neck*(33.*(1.-uOpen)+6.*sin(uWing+.67)-7.*uBass);
    p.x+=neck*(18.*(1.-uOpen)+6.*sin(.85*uTime));
    p.z+=16.*(1.-neck)*uSub;
  }
  vPosition=fly(p);
  gl_Position=project(vPosition);
}
