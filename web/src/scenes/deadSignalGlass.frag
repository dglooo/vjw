#version 300 es
precision highp float;
uniform sampler2D uSrc,uCam,uRef,uGrain;
uniform vec2 uRes;
uniform vec4 uEye;
uniform float uTime,uStrain,uGlass,uReflect,uCracks;
in vec2 pane;
in vec3 edge;
flat in vec3 fracture;
flat in vec3 normal;
flat in vec2 noiseId;
flat in float phase;
out vec4 color;
const vec3 cool=vec3(.72,.91,.91);
float sq(float x){return x*x;}
float spot(vec2 p){return exp(-dot(p,p));}
vec2 grit(vec2 p){return textureLod(uGrain,p/256.,0.).rg;}
float gray(vec2 uv){return dot(texture(uCam,uv).rgb,vec3(.27,.62,.11));}

// Tiny chips at the strike open out into a less dense web further from it.
float chips(vec2 q){
  vec2 near=vec2(5.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 off=vec2(i,j);
    vec2 x=off+.87*grit(floor(q)+off+.5)-fract(q);
    float d=dot(x,x);
    near=vec2(min(d,near.x),min(max(d,near.x),near.y));
  }
  return sqrt(near.y)-sqrt(near.x);
}

vec3 reflection(vec2 p){
  vec2 eye=p-vec2(.55+.031*sin(.55*uTime),.148+.018*sin(uTime));
  vec2 uv=uEye.xy+eye*uEye.zw;
  vec2 s=2.2/vec2(textureSize(uCam,0));
  float l=gray(uv);
  float contrast=l-.25*(gray(uv+s)+gray(uv-s)+gray(uv+vec2(s.x,-s.y))+gray(uv-vec2(s.x,-s.y)));
  vec2 ref=texelFetch(uRef,ivec2(0),0).rg;
  float dim=min(1.,ref.x/max(.0001,ref.y));
  float window=spot(eye*vec2(4.86,5.3));
  float mask=smoothstep(.0,.045,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  return cool*clamp((l-.09)*.326+.45*contrast,0.,.32)*window*mask*uReflect*dim;
}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=pane+vec2(-.321,-.104);
  float r=length(pane);
  vec2 n=grit(p*114.),f=grit(p*443.),d=grit(p*22.);
  float breakage=smoothstep(0.,.16,phase);
  vec3 dist=edge/max(fwidth(edge),vec3(.00001));
  vec3 hot=mix(fracture,vec3(.67),breakage);
  vec3 tips=vec3(.011)+hot*hot*(.71+1.16*uStrain)+uStrain*(.35+noiseId.y*.46);
  vec3 parted=1.-smoothstep(tips*.39,tips*1.64,vec3(r));
  vec3 strength=mix(hot*parted,hot,breakage);
  vec3 hair=exp(-dist*(1.28+1.12*f.x));
  float line=dot(hair,strength);
  float thick=dot(exp(-dist*.15),strength);
  float crackle=dot(exp(-abs(dist-2.2)*1.76),strength);
  float vein=smoothstep(.22,.97,n.y*.61+f.x*.42);
  float sparkle=.21+.65*f.y+1.6*vein;
  float sharp=line*(.48+.54*n.x)+.19*crackle*vein;
  float radius=.42+.48*uStrain;
  if(r<radius){
    vec2 q=pane*(15./(.46+r*3.1))+(n-.5)*.039;
    float web=exp(-chips(q)*32.);
    float shard=(.36*d.x+.64*n.y)*(.36+1.31*uStrain+1.52*thick);
    sharp+=web*(.34+vein)*shard*(1.-smoothstep(.02,radius,r));
  }
  vec3 accent=mix(cool,vec3(.98,.86,.65),d.x)*sparkle*(sharp+.035*thick)*uCracks;
  accent+=cool*(.29+2.2*f.x)*exp(-r*85.)*uCracks;
  // Tilted splinters split a few pixels of the metal, then reflect a strip light.
  vec2 bend=(noiseId-.5)*(.0014+.004*uStrain)+.079*normal.xy;
  vec2 coord=uv+bend;
  vec3 glass=texture(uSrc,coord).rgb;
  glass.r=texture(uSrc,coord+.098*bend).r;
  glass.b=texture(uSrc,coord-.086*bend).b;
  float fresnel=pow(1.-min(1.,abs(normal.z)),3.);
  float strip=exp(-sq((normal.x-.38*normal.y-.42)*13.));
  glass*=1.-breakage*(.46+.26*noiseId.x);
  glass+=cool*breakage*(.22*fresnel+.24*strip+.067*noiseId.x);
  if(uReflect>0.)glass+=reflection(p+bend);
  // Tiny condensation beads, with a crescent of reflected light at the meniscus.
  vec2 cell=floor(p*26.);
  vec2 id=grit(cell+.5);
  vec2 bead=fract(p*26.)-.25-.5*id;
  float rad=.018+.19*pow(id.y,5.);
  float edgeLight=exp(-sq((length(bead)-rad)*94.));
  glass+=cool*step(.91,id.x)*edgeLight*max(0.,-.84*bead.y/rad)*(.12+.49*n.x);
  vec2 scratch=grit(vec2(10.*p.x,425.*(p.y-.63*p.x))+.26*n);
  glass+=cool*(.21+thick)*smoothstep(.67,.90,.51*f.y+.32*n.x+.17*d.y);
  glass+=cool*.11*smoothstep(.85,.98,scratch.x)*d.x;
  color=vec4(glass+accent,uGlass);
}
