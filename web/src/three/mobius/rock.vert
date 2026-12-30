precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uOpen,uLap,uFlow,uClock,uFlutter,uSnare,uStroke;
in vec3 position,normal;
in vec4 details;
#ifdef FIR
in vec4 origin,east,pole;
#endif
out vec3 vPos,vN;
out vec4 vData;
void main(){
  vec3 p=position;
  vN=normal;
  vData=details;
#ifdef FIR
  mat3 basis=mat3(east.xyz,pole.xyz,cross(east.xyz,pole.xyz));
  float gust=sin(1.32*uFlow+origin.x*.29)+.52*cos(uClock*2.1+origin.z*.28);
  p.xz*=pole.w;
  p.x+=p.y*p.y*(gust*(.021+.019*uFlutter*uStroke)+.048*uSnare*uStroke);
  p=origin.xyz+basis*p*east.w;
  vN=basis*normal;
  vData.x=details.z==2.?position.y:details.x;
  vData.y=origin.w;
  if(origin.w>uLap-40. && origin.w<uLap+90.) p=origin.xyz+(p-origin.xyz)*uOpen;
#endif
  vPos=p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
