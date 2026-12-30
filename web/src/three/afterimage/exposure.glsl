precision highp float;
uniform vec4 uMotion,uBeat;
uniform vec2 uSize;
uniform sampler2D uPose;

vec2 expose(vec2 p,float stepT) {
  float age=abs(stepT), time=uMotion.y+1.4*stepT;
  float shock=stepT<0.?uBeat.x:uBeat.y;
  p=mix(p,vec2(934.,525.),age*.33);
  p.x+=stepT*(955.+113.*shock+64.*uMotion.z)+76.*tanh(9.*stepT);
  p.y+=age*(37.*sin(3.*stepT+uMotion.x)+35.*sin(stepT*8.-uMotion.x));
  float fold=.46+age*2.6;
  p.y+=fold*(4.*sin(.044*p.x-time*2.+5.*stepT)+2.*sin(.095*p.x+time));
  return p;
}
