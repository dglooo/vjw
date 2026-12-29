precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform vec4 uStrokes;
uniform float uClock,uFlow,uPressure,uFlutter,uStroke,uOpen,uSnare;
in vec3 position,reach,strand;
out vec4 vYarn;

vec3 hash(float x) {
  vec3 p=fract(x*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.xxy+p.yzz)*p.zyx);
}
void main(){
  float side=sign(position.x), row=reach.z;
  float dir=sign(reach.y-position.y);
  float lay=-side*dir, t=strand.x, across=strand.y;
  float u=.5+.5*side*(1.-t);
  float id=row*17.+lay*2.;
  float seed=17.*strand.z+37.*side+29.*id;
  vec3 rnd=hash(seed), twist=hash(seed+7.31);
  float hair=step(.5,strand.z);
  float open=smoothstep(.027+.414*row,.54+.419*row,uOpen);
  if(strand.z>4. && open==0.){
    gl_Position=vec4(0.,0.,-2.,1.);
    return;
  }
  float start=mod(row,2.)<1. ? u : 1.-u;
  vec4 a=clamp((uStrokes-.076*row-.246*start)*20.,-3.5,5.);
  float kick=dot(exp(-a*a*.53)*cos(a*1.8),vec4(1.));
  float bass=uPressure*uStroke;
  float chord=sin(3.14159*u);
  float pulse=chord*(.027*sin(3.*uFlow+12.*u+id)+lay*(.134*bass-.084)
     +.154*uStroke*kick);
  vec3 p=mix(position,vec3(reach.xy,position.z),.5*t);
  p.y+=pulse;
  p.z+=chord*(lay*.098+.033*sin(id+uFlow*1.94));
  vec2 axis=normalize(vec2(abs(reach.x-position.x),lay*abs(reach.y-position.y)));

  // Whip back over each fixing. Outer fibres travel further than the core.
  if(row<1.5){
    float phase=1.8*row+dir*.68+side*1.62;
    float curl=sin(8.*t-3.9*uFlow+phase);
    float loose=smoothstep(.098,.99,t);
    float turn=smoothstep(.0,.35,t);
    float span=2.4+hair*(3.51*rnd.x-2.15);
    float tension=.13*bass+.18*kick*uStroke;
    vec3 tip=position;
    float bend=sin(1.8*uFlow+phase+1.6*t);
    float x=1.13+.48*row+.12*dir+.17*curl+tension+.11*hair*(twist.z-.5);
    float y=min(position.y,reach.y)-.16+.17*bend+.059*dir;
    tip.xy=mix(position.xy,vec2(x*side,y),turn);
    tip.z+=5.39*smoothstep(.13,.84,t)+t*(.51*twist.z+.28*curl);
    tip.x+=side*(span*loose*loose+.26*loose-.36*hair*loose*sin(seed+6.4*t+uFlow));
    tip.y=.57+(tip.y-.57)*tip.z/position.z;
    tip.y+=loose*(.38*bend+.24*curl+tension+.91*(row-.5));
    float ruffle=sin(t*(8.+6.*rnd.y)+twist.x*6.+uFlow*4.2);
    tip.y+=loose*hair*((rnd.y-.5)*1.73*loose+(.21+.18*uFlutter*uStroke)*ruffle);
    tip.y+=loose*hair*(.095*sin(24.*t+seed-uFlow*4.)+.052*sin(39.*t+twist.z*6.));
    tip.y+=hair*turn*(.118*(twist.y-.5)+.023*sin(59.*t+seed+uFlow*4.));
    p=mix(p,tip,open);
    p.y+=sin(3.14159*open)*t*(dir*1.16+side*.36);
    axis.y*=1.-open*smoothstep(.04,.37,t);
  }
  float angle=rnd.y*6.283+u*27.+id+uFlow;
  float frizz=.066+.032*rnd.x+.021*uStroke*(uFlutter+.41*uSnare)*sin(13.*uClock+seed);
  p.yz+=hair*frizz*vec2(cos(angle),sin(angle));
  float r=mix(.084+.009*bass,.003+.0041*twist.y,hair);
  if(strand.z>4.) r*=open*smoothstep(.175,.33,t)*(1.-smoothstep(.55+.33*twist.y,.76+.25*twist.y,t));
  r*=1.-open*mix(smoothstep(.22,.79,t),(.29*t+.71*smoothstep(.76,1.,t)),hair);
  p.xy+=across*r*vec2(-axis.y,axis.x);
  vYarn=vec4(u,across,hair,open*t);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
