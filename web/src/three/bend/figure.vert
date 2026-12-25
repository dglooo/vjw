precision highp float;
uniform mat4 modelViewMatrix, modelMatrix, projectionMatrix, uBones[19];
uniform float uClock, uFlow, uFlutter, uPressure, uStroke, uBody, uLead;
in vec3 position,normal;
in vec4 stitch;
out vec3 vN,vP,vLocal;
flat out float vKind;

void main() {
  float f=fract(stitch.x), kind=stitch.y;
  int j=int(stitch.x);
  mat4 bone=uBones[j]*(1.-f)+uBones[min(18,j+1)]*f;
  vec3 p=(bone*vec4(position,1.)).xyz;
  vec3 n=mat3(bone)*normal;
  float swing=.93*uFlow+uLead*2.14;
  if(kind==0. && position.y<.94) {
    float hold=smoothstep(.12,.94,position.y);
    p=mix(position,p,hold);
    float breeze=sin(3.2*uClock+12.*position.y+9.*p.z+uLead)+.4*sin(2.7*swing+32.*p.z);
    float wave=sin(swing+5.*position.y);
    p.x+=(1.-hold)*(.031*wave+.016*breeze+.03*uPressure*uStroke);
    p.y+=(1.-hold)*(.014*breeze+.019*wave);
    p.z+=(1.-hold)*(.02*wave+.014*breeze);
    p.x+=.051*(1.-abs(hold*2.-1.))*(1.-.67*uBody);
  } else if(kind==2.) {
    float h=stitch.z, id=stitch.w;
    float tip=h/.5;
    float arc=sin(4.1*uClock-8.*h+uLead)+.52*sin(swing-7.*h);
    float kink=.006*sin(28.*h+id)+.003*sin(65.*h+id);
    float fly=.03*arc+.043*sin(swing)+.024*uStroke*uFlutter*sin(id+12.*uClock);
    p.y-=h;
    p.x+=kink+tip*(fly+.057*cos(id))-.07*(1.-uBody)*smoothstep(0.,.18,h);
    p.z+=kink+.016*tip*sin(17.*h+id);
    n=vec3(sin(id),0.,cos(id));
  } else if(kind==1. && position.y<.79) {
    // The last two knuckles curl inward after the wrist has fallen.
    float curl=smoothstep(0.,.075,.776-position.y);
    p.x-=curl*.012*uBody;
    p.y+=curl*.009*uBody;
    p.z-=(.009+.011*uBody)*curl*sign(position.z);
  } else if(kind==6.) {
    p.x+=.005*sin(7.*uClock+21.*position.y+uLead)*sin(position.y*9.);
  }
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=mat3(modelMatrix)*n;
  vKind=kind;
  vLocal=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
