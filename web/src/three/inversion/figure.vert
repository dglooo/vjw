precision highp float;
uniform mat4 projectionMatrix, viewMatrix, uBones[11];
uniform float uBank, uFlow, uWind, uTurn;
in vec3 position,rig;
out vec3 vPaint;
out vec3 vPoint;

void main() {
  int bone=int(rig.x);
  vec4 bind=vec4(position,1.);
  vec3 p=mix((uBones[bone]*bind).xyz,(uBones[min(bone+1,10)]*bind).xyz,fract(rig.x));
  float fold=rig.y;
  if (fold>0.) {
    float trailing=position.x+position.y*.28;
    float phase=.93*uFlow+trailing*.036+uBank*1.8;
    float billow=sin(2.*phase)+.39*sin(4.37*phase-.08*position.y);
    float gust=(.52+.53*uWind+.35*uTurn);
    vec3 pull=vec3(-8.*uWind+3.*sin(phase),15.*billow+8.*uWind-17.*uTurn,13.*cos(2.*phase));
    vec3 hair=vec3(-3.*uWind,6.*sin(3.*phase+position.y*.03)-8.*uWind-11.*uTurn,3.*cos(phase));
    p += mix(pull,hair,rig.z)*fold*gust;
  }
  vPaint=vec3(vec2(816.,470.)+uBank*(position.xy-vec2(816.,470.)),rig.z);
  // The study painted her face on the other side of the sleeve.
  if (uBank<0. && rig.x>1. && rig.x<=2.)
    vPaint.xy=vec2(934.,386.)+vec2(-1.,1.)*(position.xy-vec2(681.,478.));
  p.xy=(p.xy-vec2(816.,470.))*vec2(uBank,-uBank)*(1.-p.z/1900.);
  vPoint=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
