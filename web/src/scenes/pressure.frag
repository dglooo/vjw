#version 300 es
// Pressure · VeeJay Wizard. Height in screen-heights, +z toward the audience.
precision highp float;
uniform highp sampler2D uFace;
uniform vec2 uRes;
uniform float uTime,uTear,uBass,uSnare;
uniform float uIntensity,uTravel,uImpact;
uniform bool uTile;
out vec4 outColor;

const vec3 LIME=vec3(.795,1.,.012);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float hash(float a){
  a=fract(a*.1031);
  a*=a+33.33;
  return fract(a*(a+a));
}
float noise(float angle,float count){
  float a=fract(angle)*count;
  float i=floor(a);
  return mix(hash(i),hash(mod(i+1.,count)),fract(a))-.5;
}
float join(float a,float b,float k){
  return max(a,b)+.25*k*sq(max(0.,1.-abs(a-b)/k));
}
float mound(vec2 p,vec2 scale){
  p/=scale;
  return exp(-dot(p,p));
}

// Join the contact patches before draping the sheet. Positive inside.
float pad(vec2 p,vec2 radii){
  return (1.-length(p/radii))*min(radii.x,radii.y);
}
float finger(vec2 p,vec2 base,vec2 tip,float width,float bend,inout float folds){
  vec2 d=tip-base;
  float t=sat(dot(p-base,d)/dot(d,d));
  vec2 across=normalize(vec2(-d.y,d.x));
  vec2 delta=p-base-d*t-across*(4.*bend*t*(1.-t));
  float r=width*(1.06-.21*smoothstep(.1,.94,t));
  r+=.0023*cos(13.*t+.55)-.0016*exp(-sq((t-.59)/.048));
  vec2 q=p-tip;
  float l=length(q);
  float a=(q.y-.24*q.x)/(.055+l);
  float stretch=smoothstep(.025,.083,l)*exp(-6.7*l);
  folds+=stretch*(.0041*sin(14.*a+1.7+uTime*.44)+.0019*sin(31.*a-.6*uTime));
  return r+.002-length(vec3(delta,.011));
}
float hand(vec2 p,out float folds,out float grip){
  folds=0.;
  float d=pad(p,vec2(.132,.160));
  float wrist=-join(abs(p.x+.20*p.y)-.081+.055*min(0.,p.y+.14),p.y+.04,.068);
  d=join(d,wrist,.055);
  d=join(d,pad(p+vec2(.078,.060),vec2(.080,.084)),.052);
  d=join(d,pad(p-vec2(.0,.079),vec2(.141,.071)),.032);
  d=join(d,finger(p,vec2(-.080,.081),vec2(-.149,.261),.036, .009,folds),.045);
  d=join(d,finger(p,vec2(-.018,.110),vec2(-.009,.310),.036, .006,folds),.042);
  d=join(d,finger(p,vec2( .046,.099),vec2( .119,.279),.033,-.008,folds),.041);
  d=join(d,finger(p,vec2( .092,.063),vec2( .224,.170),.028,-.006,folds),.034);
  d=join(d,finger(p,vec2(-.102,-.064),vec2(-.251,.049),.046,.008,folds),.047);

  // Thenar and hypothenar pads, palm hollow and flexion creases.
  float relief=.083*smoothstep(-.048,.027,d)+.014*smoothstep(-.019,.093,d);
  relief+=.032*mound(p+vec2(.078,.047),vec2(.068,.074));
  relief+=.020*mound(p-vec2(.073,-.036),vec2(.053,.083));
  relief-=.016*mound(p,vec2(.054,.059));
  relief+=.012*mound(vec2(p.x,p.y-.102+1.6*sq(p.x)),vec2(.106,.036));
  relief-=.006*mound(vec2(p.x,p.y-.063+1.9*sq(p.x)),vec2(.104,.009));
  relief-=.006*mound(vec2(p.x+.016+7.*sq(p.y+.051),p.y+.044),vec2(.009,.067));
  relief-=.004*mound(vec2(p.x,p.y+.141+.19*p.x),vec2(.073,.009));
  float fade=1.-smoothstep(.10,.67,-p.y);
  grip=smoothstep(-.018,.012,d)*fade;
  return relief*(.24+.76*fade);
}

float printed(vec2 uv){
  vec2 g=uv*(uTile ? 24. : 42.);
  vec2 px=max(fwidth(g),vec2(.001));
  vec2 d=abs(fract(g+.5)-.5);
  vec2 w=max(vec2(.036),min(vec2(.088),.47*px));
  vec2 bars=1.-smoothstep(w-.56*px,w+.56*px,d);
  vec2 ends=1.-smoothstep(.2-.52*px,.2+.52*px,d);
  return max(bars.x*ends.y,bars.y*ends.x);
}

// Bundles share a knot near the temple, then separate on the way to
// the moving edge. One strand per cell, integrated at subpixel widths.
float strands(vec2 p,float seed,float rows,float wave){
  float x=abs(p.x), side=step(0.,p.x);
  float spread=smoothstep(.21,.69,x);
  float fan=1.+.28*spread;
  float y=(p.y+.035*sin(14.*p.y+seed+.5*uTime)*spread)/fan;
  y+=.061*sin(8.*p.y+5.*seed+side*3.)*(x-.35);
  y+=.005*sin(15.*x+seed+2.*uTime)*spread;
  // The loose centres flutter faster than the anchored ends.
  float bow=sin(3.14159*spread);
  float bend=sin(11.*x+7.*p.y+seed-2.4*uTime+side*2.);
  y+=uIntensity*(.009+.014*uBass+.006*uSnare)*bend*(.27+.73*bow);
  y+=wave*sin(seed+side+5.*p.y)*(.44+.56*bow);
  float v=y*rows+seed;
  float px=max(fwidth(v),.01);
  float i=floor(v);
  float r=hash(i+39.*seed+9.*side);
  float center=.5+(.32+.056*sin(3.*uTime+i))*sin(27.*r+2.3*x);
  float d=abs(fract(v)-center);
  float thread=exp(-sq(d/(.035+.46*px)));
  return thread*(.2+.96*r*r)*min(1.,.076/px);
}

vec3 wire(vec2 p,vec2 q,vec3 n,float z,float ao,float matte,float seam,float wave){
  float x=abs(q.x);
  float activeMask=matte*smoothstep(.40,.67,z)*(1.-smoothstep(.54,.71,x));
  float lift=z-.81+.2*sq(q.x);
  vec2 warp=q;
  warp.x*=1.-.47*lift;
  warp.y-=.32*lift-.067*sq(q.x);
  float swell=uIntensity*(.007+.011*uBass);
  warp+=swell*vec2(sin(8.*q.y+1.8*uTime),cos(7.*q.x-2.3*uTime+3.*lift));
  vec2 grid=warp*(uTile ? 26. : 53.);
  vec2 px=max(fwidth(grid),vec2(.001));
  vec2 dist=abs(fract(grid+.5)-.5)/px;
  vec2 width=max(vec2(.52),.047/px);
  vec2 fil=1.-smoothstep(width-.51,width+.51,dist);
  float fiber=max(fil.x,fil.y)+.18*min(fil.x,fil.y);
  float aura=exp(-1.25*min(dist.x,dist.y));
  float glint=sat(dot(n,normalize(vec3(.22*sin(uTime),.92,.39))));
  float light=(.074+.42*glint+1.13*glint*glint+.13*n.z)*(.1+.9*ao);
  float silhouette=.44*pow(1.-n.z,3.);
  float head=activeMask*(light+silhouette)*(fiber+.25*aura+.034);
  float silk=0.;
  for(int j=0;j<5;j++){
    float k=float(j);
    silk+=strands(p,12.7*k+3.,41.+4.*k,wave);
  }
  float anchor=.22+.048*sin(13.*p.y+.61*uTime)+.037*sin(32.*p.y);
  float threads=silk*smoothstep(anchor,anchor+.13,abs(p.x))*(1.-.66*activeMask);
  float rim=exp(-abs(seam)*330.);
  return LIME*(head+threads+.9*rim)+vec3(.42,.51,.24)*max(head-.9,0.);
}

float heightAt(vec2 uv){
  return dot(texture(uFace,uv).rg,vec2(1.,1./255.))/.65;
}

void main(){
  float zoom=min(1.,uRes.x/uRes.y*.62);
  vec2 p=(gl_FragCoord.xy-.5*uRes)/(uRes.y*zoom);
  float phase=uTime;
  float breath=sin(.81*phase);
  float strength=.86+.19*uBass+.08*breath;
  float push=uTear+.17*sin(3.14159*uTear);
  // A crest travels from the bridge out to the tear. Its trailing trough
  // pulls each wire back. All drum response is displacement, never gain.
  float drive=uIntensity*uTear;
  float kick=uImpact*sin(6.283185*uTravel)*(1.-smoothstep(.23,1.,uTravel));
  vec2 radial=p-vec2(0.,.045);
  float radius=length(radial);
  float front=radius+.18-1.37*uTravel;
  float shock=uImpact*(exp(-sq(10.*front))-.64*exp(-sq(10.*(front+.15))));
  float ripple=drive*(.021*shock+(.003+.005*uBass)*sin(34.*radius-4.*phase));
  float scale=.469+.014*breath+.023*uBass+.164*push+drive*(.036*kick+.010*sin(2.3*phase));
  vec2 center=vec2(.009*sin(phase*.58),.156+.009*cos(phase)+.008*uBass);
  vec2 q=(p-center-radial*ripple/max(.21,radius))/scale;
  vec2 uv=.5+.5*q;
  // Decode the packed depth before filtering. An RGBA8 mip chain would
  // round its high and low bytes independently, terracing the specular.
  vec4 face=texture(uFace,uv);
  float z=dot(face.rg,vec2(1.,1./255.))/.65;
  float stepUV=mix(.006,.003,smoothstep(.0,.6,uTear));
  vec2 dx=vec2(stepUV,0.),dy=dx.yx;
  float l=heightAt(uv-dx), r=heightAt(uv+dx);
  float b=heightAt(uv-dy), t=heightAt(uv+dy);
  float bl=heightAt(uv-dx-dy), br=heightAt(uv+dx-dy);
  float tl=heightAt(uv-dx+dy), tr=heightAt(uv+dx+dy);
  vec2 slope=vec2(2.*(r-l)+tr+br-tl-bl,2.*(t-b)+tr+tl-bl-br)/(16.*stepUV);
  float clothZ=(4.*z+2.*(l+r+b+t)+bl+br+tl+tr)/16.;

  // A short horizontal slit unzips from the bridge, then peels vertically.
  vec2 cut=p-vec2(.0,.085*(1.-uTear));
  float angle=atan(cut.y,cut.x+.000001)/6.283185+.5;
  float a=angle+.006*sin(6.283185*angle*4.+phase)+drive*.010*cos(12.56637*angle-1.6*phase);
  float rag=.085*noise(a,37.)+.034*noise(a,101.)+.012*noise(a,254.);
  float roll=.038*sin(11.*a*6.283185+.51*phase)+.026*cos(5.*a*6.283185);
  roll+=drive*((.019+.019*uBass)*sin(37.69911*a+2.1*phase)+.010*sin(106.81415*a-3.7*phase));
  float stretch=1.+drive*(.092*kick+.034*sin(1.8*phase));
  float width=.651*pow(uTear,.66)*stretch;
  float height=.522*uTear*uTear*stretch;
  vec2 radii=vec2(width,height)+.002;
  float edge=(length(cut/radii)-1.)*radii.y+.02*(1.-smoothstep(.0,.05,uTear));
  float seam=edge+(roll+rag-ripple)*uTear;
  float lip=exp(-max(0.,seam)*32.)*uTear;
  float recoil=exp(-max(0.,edge)*4.)*uTear;

  vec2 h=vec2(abs(p.x)-.579-.095*recoil,p.y-.020+(p.x<0. ? .176 : 0.));
  h.x+=.011*sin(phase+sign(p.x)*1.2)+.013*uSnare;
  h.y+=.014*cos(.75*phase+sign(p.x))+.013*uBass;
  float tilt=(p.x<0. ? .119 : -.127)+.025*sin(phase);
  h=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*h;
  float fan,grip;
  float hands=hand(h,fan,grip)*(.88+.15*uBass+.08*sin(phase+sign(p.x)));
  float taper=(1.-smoothstep(.41,.76,abs(q.x)))*smoothstep(-1.,-.71,q.y);
  float mask=taper*smoothstep(.40,.76,clothZ);
  float faceHeight=join(0.,clothZ-.53,.27)*scale*taper*strength;
  float surface=join(faceHeight,hands,.061);
  float flank=smoothstep(.11,.42,abs(p.x));
  float y=p.y-.085;
  float ray=y/(.36+abs(p.x))+.043*sin(15.*p.y+phase*.4);
  float pull=sin(51.*ray+.6*phase)+.46*sin(93.*ray+.6*cos(phase))+.18*sin(171.*ray-.43*phase);
  float folds=fan+.0037*pull*flank;
  folds*=1.-.94*smoothstep(.008,.068,surface);
  folds*=1.+uSnare*.48;
  float curl=.025*lip+.008*recoil*sin(31.*a*6.283185+edge*19.);
  float depth=surface+folds+curl;
  vec2 grad=vec2(dFdx(depth),dFdy(depth))*zoom*uRes.y;
  float contactArea=mask*smoothstep(.012,.061,faceHeight-hands);
  vec3 n=normalize(vec3(-mix(grad,slope*strength,contactArea),1.));

  // Broad softbox above the face and narrow grazing silver lights.
  vec3 key=normalize(vec3(.165*sin(.74*phase),.67,.78));
  float gloss=sat(dot(n,key));
  float rim=sat(dot(n,normalize(vec3(.86*sign(p.x),.49,.26))));
  float shine=.26*pow(gloss,9.)+.69*pow(gloss,61.)+.51*pow(rim,34.);
  shine+=.16*pow(1.-n.z,3.);
  float contact=mix(1.,.12+.88*face.b,mask);
  float shadow=.26+.74*smoothstep(-.47,.49,n.y);
  float sideLight=pow(sat(dot(n,vec3(-.68*sign(p.x),.28,.675))),11.);
  float edgeLight=pow(sat(dot(n,vec3(-.68*sign(p.x),.70,.21))),15.);
  // Broad reflection under the fingers keeps the pads connected in shadow.
  float fill=sat(dot(n,vec3(.36*sign(p.x),-.48,.80)));
  float bounce=.105+.16*sq(fill)+.19*sq(1.-n.z)+.10*sq(gloss);
  float silver=(.025+.084*sat(n.y)+shine+grip*(bounce+.31*sideLight+.39*edgeLight))*contact;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  vec3 rubber=vec3(.912,.939,1.)*silver*(1.+.14*grain)+.006*grain;
  rubber+=lip*(.36+.51*gloss);

  // Inverse strain carries the printed ink with the bulges and curled lip.
  vec2 ink=p-center*vec2(.54,.23);
  ink-=.49*(p-center)*faceHeight;
  ink-=vec2(.69,.38)*h*hands*vec2(sign(p.x),1.);
  ink.y-=.18*depth+.86*folds;
  ink.x-=sign(p.x)*.006*hands;
  ink-=cut*(.12*recoil+.02*lip);
  float plus=printed(ink)*(1.-.26*grip);
  vec3 film=mix(rubber,LIME*(shadow*contact*(.73+.24*n.z)+.14*lip),plus);

  if(uTear>0.){
    vec3 exposed=wire(p,q,normalize(vec3(-slope,1.)),z,face.b,face.a,seam,ripple+.022*drive*kick);
    float hole=1.-smoothstep(-.9,.9,seam*uRes.y*zoom);
    film=mix(film,exposed,hole);
  }
  outColor=vec4(max(film,0.),1.);
}
