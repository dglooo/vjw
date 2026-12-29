#version 300 es
precision highp float;
uniform sampler2D uGrain;
uniform float uClock,uOpen,uTravel;
in vec2 uv;
in vec3 pos;
flat in vec3 normal;
flat in vec2 span;
flat in float kind;
flat in float seed;
out vec4 pixel;
const vec3 steel=vec3(.94,.916,.969);
const vec3 red=vec3(1.,.019,.036);
float bell(float x) { return exp2(-x*x); }
float square(vec2 p) { return max(abs(p.x),abs(p.y)); }
void main() {
  vec2 d=min(uv,1.-uv);
  vec2 px=max(fwidth(uv),vec2(.00001));
  vec2 dist=d/px;
  float rim=clamp(1.23-min(dist.x,dist.y),0.,1.);
  float t=uClock;
  if(kind==7.) {
    vec3 light=normalize(vec3(-.09,.98,-.15));
    float sky=max(dot(normal,light),0.);
    float fire=max(dot(normal,normalize(vec3(.42,-.78,.5))),0.);
    float bevel=max(rim,1.-smoothstep(.012,.060,min(d.x,d.y)));
    vec4 n=texture(uGrain,uv*vec2(.15,.09));
    float metal=.017+(.03+.52*pow(sky,4.))*(.76+.37*n.y+.13*uv.y);
    float ember=.018+.45*fire*fire+.57*step(.86,seed);
    vec3 face=steel*metal+red*ember*(.65+.35*uv.x);
    vec3 gleam=mix(red*1.06,vec3(1.65,1.16,1.),sky*.84+seed*.43);
    float spec=bell((uv.x+.42*uv.y-.87)*7.)*sky;
    pixel=vec4(mix(face,gleam,bevel*(.27+.57*seed+.24*spec)),1.);
    return;
  }
  float z=pos.z-uOpen*uTravel;
  float depth=fract((z+.001)/2.4);
  vec2 q=uv*span;
  vec2 trim=d*span;
  float edge=min(trim.x,trim.y);
  vec2 grainUv=(span.x>span.y?q.yx:q)+seed;
  vec4 n=texture(uGrain,grainUv*vec2(1.48,.044));
  vec4 g=texture(uGrain,grainUv*vec2(4.,.1));
  float scratch=pow(n.r,8.)+.54*pow(g.g,8.)+.18*pow(n.a,5.);
  float hair=.43+.46*n.r+.26*g.g+.28*g.r+.39*scratch;
  float key=sin(.69*t);
  vec2 p=pos.xy;
  float s=sin(p.x*3.7+p.y*4.2+key+.6*z);
  float sheet=bell((p.y-p.x*.38+.20*key-.39)*5.)+.73*bell((p.x+.46-.16*cos(.56*t))*6.);
  float polish=.043+.057*seed+.21*sheet+.06*s*s;
  float accent=bell(6.4*(p.x+.54*cos(.56*t)+.18*z))+.9*bell(7.5*(p.y+.38*sin(.68*t)+.28*z));
  float lamp=bell(7.*(depth-.65));
  float hot=.068+.47*lamp+.115*accent+.14*s*s;
  float hard=.07, glint=.06;
  float cool=.019;
  if(kind<1.5) {
    cool=polish;
    hot=.009;
    hard=.064+.083*sheet;
    glint=.041;
    if(kind==0.) {
      float arc=bell((p.x+p.y*.26+.21*key-.7)*8.)+bell((p.y-.44+.14*key)*12.);
      cool+=.108*arc;
      hard=.58+.27*sheet;
      hot+=accent*bell(edge*24.)*.6;
      glint=.28+.84*accent;
    }
  } else if(kind==3.) {
    // Red emitters sit deep in the cuts. Leave the underside of each ledge dark.
    float flank=.38+.69*max(0.,.45*normal.x+.65*normal.y-.3*normal.z);
    float back=bell((uv.y-.53)*4.3);
    hot=(.017+.89*back+.071*s*s)*flank*(.55+.74*accent+.34*lamp);
    cool=.011;
    glint=.14;
    if(uv.y<.5) glint+=.21+.42*accent;
  } else if(kind==4.) {
    hot=.014+.057*accent;
    cool=.006;
    glint=.01;
  } else if(kind>=5.) {
    glint=.31+.46*accent;
    hot=kind==5.?.094+.31*accent+.091*s*s:.041+.113*s*s;
    hard=.079;
  }
  if(kind>0. && kind<5.) {
    float c=square(fract(uv*3.)-.5);
    float detail=1.-smoothstep(.06,.18,max(px.x,px.y));
    float cavity=(1.-smoothstep(.134,.19,c))*detail;
    hot=hot*(1.-.93*cavity)+.16*bell((c-.19)*61.)*detail*glint;
    cool*=1.-.88*cavity;
    if(kind==1. || kind==2.) {
      float seam=1.-smoothstep(.002,.01,edge);
      cool*=1.-.56*seam;
      hot*=1.-.39*seam;
    }
  } else {
    float line=fract(grainUv.y*2.45);
    cool*=.56+.44*smoothstep(.0,.017,min(line,1.-line));
  }
  if(kind>=2.) hot*=1.21;
  vec3 metal=steel*(cool*hair+rim*hard)+red*(hot*hair+rim*glint);
  metal+=rim*accent*hard*vec3(.92,.26,.2);
  pixel=vec4(metal,1.);
}
