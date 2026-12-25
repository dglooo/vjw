precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uClock,uFlow,uRoll,uTurn,uRain,uWater,uFlutter,uWind,uSnare,uStroke;
uniform vec4 uStrokes;
uniform vec2 uRes;
out vec4 vDrop;

void main() {
  float id=float(gl_VertexID);
  vec4 h=fract((id+.77)*vec4(.11437,.10318,.12743,.10167));
  h+=dot(h,h.wzyx+31.37);
  h=fract((h.xyzz+h.ywxw)*h.zyxw);
  float bank=mod(id,2.)*2.-1.;
  vec3 p;
  float depth, diameter;
#ifdef DUST
  float f=fract(h.x+.025*uFlow+.011*uClock+.014*h.w*uClock);
  vec4 q=13.*(uStrokes-.58*f);
  vec4 crest=exp2(-q*q);
  float swell=dot(crest,vec4(.9))*uStroke;
  float reach=210.+1040.*f;
  float phase=h.y*6.283+uFlow*.57;
  float plume=(.19+.81*f)*(19.+51.*h.z*h.z+26.*swell+35.*uTurn);
  float y=(51.+106.*f+24.*sin(5.1*f+bank+.26*uFlow))*cos(uRoll);
  y+=cos(phase)*plume+7.*sin(.06*reach-.91*uFlow)+24.*swell;
  depth=1850.+sin(phase)*plume*5.+718.*(h.w-.33);
  p=vec3(-reach*bank,y*bank,1900.-depth);
  diameter=(.68+3.8*h.z*h.z+8.*pow(h.w,18.))*(.5+.93*f+.4*swell);
  float density=smoothstep(.0,.18,f)*(.52+.22*swell+.22*h.y);
  vDrop=vec4(.022+.16*h.z+.27*h.w*uFlutter, density, h.z, h.y);
#else
  depth=663.+2690.*h.z;
  float speed=412.+348.*h.y;
  float y=2110.*(fract(h.x-uWater*speed/2110.)-.5)*bank;
  float x=2780.*(h.w-.5)+y*.079+16.*sin(1.54*uFlow+id)+uWind*6.;
  p=vec3(x*depth/1900.,y*depth/1900.,1900.-depth);
  diameter=13.+27.*h.y+6.*uSnare;
  float near=1.-smoothstep(1300.,2200.,depth);
  float alpha=(.063+.19*h.x*h.x+.058*uFlutter)*uRain*(.62+.42*near);
  vDrop=vec4(uRoll+.079+.014*sin(uClock+id),alpha,near,bank);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  gl_PointSize=clamp(diameter*projectionMatrix[1][1]*.5*uRes.y/depth,1.2,46.);
}
