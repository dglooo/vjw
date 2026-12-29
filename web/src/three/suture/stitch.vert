precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform vec4 uStrokes;
uniform float uClock,uFlow,uPressure,uFlutter,uStroke,uOpen,uSnare;
in vec3 position,reach,strand;
in vec2 other;
out vec4 vYarn;
out vec3 vN,vRadial,vP;
const float TAU=6.2831853;

vec3 hash(float x) {
  vec3 p=fract(x*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.xxy+p.yzz)*p.zyx);
}

// Lay opposing helices, lifting each over its neighbour on alternate passes.
// The oval sections flatten into the gaps under tension.
void braid(vec3 p, vec3 tangent, vec3 up, float len, float scale, float phase, float shade) {
  vec3 front=cross(tangent,up);
  float winding=7.14*len+.37*sin(4.47*len+phase)+.11*sin(11.*len-.37*phase)+phase;
  float hand=strand.z< -3.5 ? -1. : 1.;
  float angle=winding*hand+TAU*(strand.z/3.);
  vec3 ray=cos(angle)*up+sin(angle)*front;
  vec3 around=-sin(angle)*up+cos(angle)*front;
  float weave=hand*cos(winding*3.);
  float relief=.071+.0145*weave;
  float a=TAU*strand.y;
  float c=cos(a), s=sin(a);
  float n=.97+.038*sin(34.*len+strand.z*8.1)+.031*sin(17.*len+phase);
  vec3 radial=(relief+n*.032*c)*ray+.05*s*around;
  vec3 normal=c*ray+.64*s*around;
  vec3 slope=hand*(.52*around-.295*sin(winding*3.)*ray);
  normal=normalize(normal-tangent*dot(normal,slope));
  float ao=.43+.57*smoothstep(.067,.108,length(radial));
  if(strand.z==0.){
    normal=c*up+s*front;
    radial=.072*normal;
    ao=.39;
  }
  vP=p+scale*radial;
  vRadial=normalize(radial);
  vN=normal;
  vYarn=vec4(len+3.72*strand.z,a,ao,shade);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
}

void main(){
  float side=sign(position.x), row=reach.z;
  float dir=sign(reach.y-position.y);
  float lay=-side*dir, t=strand.x, across=strand.y;
  if(row>=6.){
    // Three close turns bite into the timber, with a slant across the last turn.
    float a=TAU*(3.*t+.5);
    float c=cos(a), s=sin(a);
    float slant=.064*sin(4.*t+position.y);
    vec3 p=position+vec3(side*(.395*(t-.5)+slant*s+.036*c),.187*s,.102+.161*c);
    vec3 tangent=normalize(vec3(side*(.021+slant*c-.036*s),.187*c,-.161*s));
    vec3 up=normalize(cross(tangent,vec3(side,0.,0.)));
    braid(p,tangent,up,4.6*t,.64+.032*c,position.y,.73+.27*c);
    return;
  }
  float u=.5+.5*side*(1.-t);
  float id=row*17.+lay*2.;
  float hair=step(.5,strand.z);
  float seed=17.*max(0.,strand.z)+37.*side+29.*id;
  vec3 rnd=hash(seed), twist=hash(seed+7.31);
  float open=smoothstep(.027+.414*row,.54+.419*row,uOpen);
  if(strand.z>6. && open==0.){
    gl_Position=vec4(0.,0.,-2.,1.);
    return;
  }
  float parity=mod(row,2.)<1. ? 1. : -1.;
  float start=parity>0. ? u : 1.-u;
  vec4 a=clamp((uStrokes-.076*row-.246*start)*20.,-3.5,5.);
  float kick=dot(exp(-a*a*.53)*cos(a*1.8),vec4(1.));
  float bass=uPressure*uStroke;
  float chord=sin(3.14159*u);
  float pulse=chord*(.027*sin(3.*uFlow+12.*u+id)+lay*(.134*bass-.084)
     +.154*uStroke*kick);
  vec3 p=mix(position,vec3(reach.xy,position.z),.5*t);
  p.y+=pulse;
  float top=parity*lay;
  p.z+=chord*(top*.119+.016*sin(id+uFlow*1.94));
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
  vec3 up=normalize(vec3(-axis.y,axis.x,0.));
  if(hair==0.){
    float shade=.52+.48*smoothstep(.05,.227,t);
    if(top<0.) {
      float peer=mix(other.x,other.y,.5*t)+chord*(.027*sin(3.*uFlow+12.*u+id-4.*lay)
        -lay*(.134*bass-.084)+.154*uStroke*kick);
      float contact=1.-smoothstep(.08,.36,abs(p.y-peer+.053));
      shade*=1.-.71*contact*(1.-smoothstep(.0,.38,open));
    }
    float len=u*length(reach.xy-position.xy);
    float scale=(1.04+.041*bass)*(1.-open*smoothstep(.22,.79,t));
    braid(p,normalize(vec3(axis,0.)),up,len,scale,id+.16*bass,shade);
    return;
  }
  float angle=rnd.y*TAU+u*27.+id+uFlow;
  float wind=.021*uStroke*(uFlutter+.41*uSnare)*sin(13.*uClock+seed);
  float frizz=mix(.095+.02*rnd.x,.066+.032*rnd.x,open)+wind;
  p.yz+=frizz*vec2(cos(angle),sin(angle));
  float r=.003+.0041*twist.y;
  if(strand.z>6.) r*=open*smoothstep(.175,.33,t)*(1.-smoothstep(.55+.33*twist.y,.76+.25*twist.y,t));
  r*=1.-open*(.29*t+.71*smoothstep(.76,1.,t));
  p+=across*r*up;
  vP=p;
  vRadial=vN=up;
  vYarn=vec4(u,across,-1.,open*t);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
