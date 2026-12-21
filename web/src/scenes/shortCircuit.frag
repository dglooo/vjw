#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uReveal, uGap, uFlare, uPower, uMist, uPortrait, uRingSize;
uniform sampler2D uField, uNoise, uCamera, uMask;
uniform vec4 uFit;
uniform bool uCorona;
out vec4 color;

const float TAU = 6.2831853;
const vec3 arc = vec3(.49,.31,1.);
const vec3 lilac = vec3(.82,.75,1.);
const vec3 amber = vec3(1.,.41,.16);
float px, charge;
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
vec2 grain(vec2 p){return 2.*textureLod(uNoise,(p+.5)/256.,0.).rg-1.;}

// A rolling volume of vapour behind the terminals. The closer bank spills
// across the base of the windings, leaving the floor and horizon invisible.
float smoke(vec2 p) {
  vec2 wind = vec2(.21,-.39)*uTime;
  vec2 q = p*6.2 + wind;
  q += .35*grain(q*.85+wind*.31)+.18*grain(q*1.94-wind*.22);
  float n=0., a=.53;
  for(int i=0;i<6;i++) {
    vec2 swirl=grain(q);
    n += a*(swirl.x+.4*swirl.y-.3*abs(swirl.x));
    q = mat2(1.67,1.26,-1.26,1.67)*q + .23*swirl + wind*.34;
    a *= .61;
  }
  return smoothstep(-.52,.68,n);
}

// Draw a helical winding on a flared former. The pitch widens in the
// foreground. Filter the grooves as they approach the pixel spacing.
vec3 copper(vec2 p,float x,float depth) {
  float lift = sqrt(max(.0,1.-x*x));
  float angle = asin(clamp(x,-1.,1.));
  float shift=uCorona ? .1*uReveal : uReveal;
  float h = depth+.031*(1.-lift)*(1.+shift)+.07*shift*x;
  float pitch = mix(299.,136.,shift) / (1.+.56*max(0.,h));
  float turns = h*pitch + angle/TAU;
  float phase = fract(turns);
  float lines = 1.-smoothstep(.34,.66,pitch*px);
  float wire = mix(.46,.15+.5*bell((phase-.36)*4.3)+.65*bell((phase-.32)*11.),lines);
  float strip = grain(vec2(floor(turns)*3.,angle*2.)).x;
  float ridge = 1.-.45*bell((fract(turns/19.)-.5)*43.);
  vec2 scratches = grain(vec2(angle*142.,p.y*24.));
  float a = angle + .013*strip + .008*scratches.x;
  float key = bell((a+.124)*15.) + .36*bell((a+.117)*5.);
  key += shift*(1.03*bell((a+1.018)*12.)+.66*bell((a+.978)*3.6));
  float side = bell((a-.69)*26.)+.28*bell((a-.64)*7.);
  float slit = bell((a+.813)*41.);
  vec3 c = vec3(.093,.017,.009)*(.4+.6*lift) + amber*.042;
  c += (.56+.41*smoothstep(.04,.34,depth))*vec3(1.,.53,.29)*key;
  c += vec3(1.,.33,.07)*(1.15*side+.72*slit);
  c += (.12+.08*strip)*amber*sq(sin(15.*a))*bell(a*.86);
  c += (.12+charge*.59)*lilac*(bell((a+1.22)*9.) + .34*bell((a+.76)*13.));
  c *= ridge * wire * (1.+.21*strip+.063*scratches.y);
  float collar = 1.-smoothstep(.042,.048,h);
  c *= .39+.61*smoothstep(.035,.195,depth);
  c = mix(c,vec3(.015,.009,.013)+.12*c,collar);
  c += (.082*amber+.031*lilac)*bell((h-.046)*1270.)*(.26+key+side);
  return c;
}

// Cylindrical scratches, seams and the reflections of three long softboxes.
// UVs stay on the torus when the camera dives between the coils.
vec3 nickel(vec3 hit,float R,float slope,float facing) {
  float u = atan(hit.y,hit.x);
  float v = atan(hit.z,length(hit.xy)-R);
  vec2 scratch = grain(vec2(u*314.,v*3.9));
  vec2 lathe = grain(vec2(u*6.,v*133.));
  float band = fract(u*11.459);
  float seam = .54*bell((band-.48)*24.);
  float shine = (.97+.24*scratch.x+.12*lathe.x+.09*grain(vec2(u*81.,v*21.)).y);
  shine *= 1.-seam+.26*bell((band-.51)*40.);
  vec2 axis = normalize(hit.xy);
  float x = axis.x;
  float z = sin(v+.023*scratch.x+.017*lathe.y);
  float rim = pow(clamp(1.-facing,0.,1.),3.);
  float sky = bell((z-.58)*4.) + .53*bell((z-.6)*14.);
  float bottom = bell((z+.84)*5.6)+.67*bell((z+.84)*22.);
  float lamp = bell((z+.085)*8.)+.51*bell((z+.095)*27.);
  vec3 c = vec3(.048,.046,.064)+vec3(.107,.094,.131)*(.6*bottom+.44*sky);
  float key = .069 + .64*bell((x+.231)*5.4)+.36*bell((x+.192)*18.)+.43*bell((x+.789)*10.);
  float warm = .041+.96*bell((x-.576)*6.)+.72*bell((x-.633)*21.);
  float kick = .055+.73*bell((x+.773)*6.)+.36*bell((x+.797)*23.);
  c += vec3(.71,.73,.98)*key*sky;
  c += vec3(1.,.61,.34)*warm*lamp;
  c += vec3(.81,.659,1.)*kick*bottom;
  c += amber*bell((z+.04)*13.)*(.044+.27*bell((x+.712)*58.)+.24*bell((x-.13)*68.));
  c += .13*amber*bell((z+.945)*23.)*bell(x*2.5);
  c += .037*vec3(1.,.865,.934)*bell((z-.116)*16.);
  c += .13*lilac*rim;
  float bounce = charge*smoothstep(.27,1.,-x);
  c += lilac*bounce*(.088+.49*sky+.27*bottom+.19*lamp+.95*rim);
  c += arc*bounce*.27*bell((z+.45)*7.);
  float scuff = max(0.,scratch.y-.64)*bell((z-.31)*3.5);
  c += scuff*.43;
  c *= .33+.67*smoothstep(-.14,.4,axis.y+slope*.32);
  return c*shine;
}

vec3 coil(vec2 p,vec3 back) {
  p.x=abs(p.x);
  if(p.x<uGap-.003)return back;
  float R=uCorona ? mix(.121,.145,uReveal)*uRingSize : mix(.229,.515,uReveal);
  float r=uCorona ? .046*uRingSize : mix(.091,.154,uReveal);
  float tilt=mix(.208,.345,uReveal), ct=sqrt(1.-tilt*tilt);
  float angle=(uCorona ? .135 : .85)*uReveal, c=cos(angle), s=sin(angle);
  float extent=length(vec2(c,s*tilt));
  vec2 centre=vec2(uGap+r+R*extent,(uCorona ? .216 : .146)+R*c*s*ct*ct/extent);
  vec2 q = mat2(c,-s,s,c)*(p-centre);
  float depth = .114-p.y+.09*uReveal;
  float radius = mix(.114,.285,uReveal)+max(.0,depth)*mix(.113,.025,uReveal);
  float shaft = mix(centre.x,1.066,uReveal) + uReveal*.016*depth;
  if(uCorona) {
    depth=centre.y-.014-p.y;
    radius=.056+.009*uReveal+.034*max(.0,depth);
    shaft=centre.x+.014*depth;
  }
  float x=(p.x-shaft)/radius;
  bool onShaft=abs(x)<1.+px/radius && depth>.0;
  if(onShaft)back=mix(back,copper(p,x,depth),1.-smoothstep(1.-px/radius,1.+px/radius,abs(x)));

  // Orthographic ray in the local frame of the tilted toroid. The bounding
  // sphere removes the empty space before the first distance-field step.
  float sphere=sq(R+r)-dot(q,q);
  if(sphere<0. || abs(q.y)>R*tilt+r) return back;
  float z=sqrt(sphere);
  float dist=1.;
  vec3 hit=vec3(0.);
  for(int i=0;i<24;i++){
    hit=vec3(q.x,q.y*tilt+z*ct,q.y*ct-z*tilt);
    dist=length(vec2(length(hit.xy)-R,hit.z))-r;
    if(dist<.24*px || z<-(R+r))break;
    z-=dist;
  }
  if(dist>=1.3*px || (onShaft && z<0.))return back;
  float rad=length(hit.xy);
  float facing=((rad-R)*hit.y*ct/rad-hit.z*tilt)/r;
  return mix(back,nickel(hit,R,tilt,facing),1.-smoothstep(px*.25,px*1.3,dist));
}

float maskAt(vec2 uv){
  vec2 m=min(uv,1.-uv);
  return smoothstep(.27,.67,textureLod(uMask,uv,0.).r)*smoothstep(0.,.006,min(m.x,m.y));
}

// The incoming image and the confidence mask have the same top-down crop.
// Several inwards distances give the performer a fine edge and a softer wrap.
vec3 performer(vec2 p,vec3 base,float halo){
  if(uFit.y==0.)return base;
  if(uCorona) {
    // Keep the base of the crop fixed while the performer leans into the halo.
    p=(p+vec2(0.,.5))/mix(1.135,1.29,uReveal)-vec2(0.,.5);
  } else {
    if(uReveal<.035 || p.y>.176)return base;
    p.y += (1.-uReveal)*.44;
  }
  vec2 st=p*uFit.xy+uFit.zw;
  if(any(lessThan(st,vec2(0.))) || any(greaterThan(st,vec2(1.))))return base;
  float m=maskAt(st);
  float shoulder=smoothstep(.112,.22,abs(p.x));
  if(uCorona)shoulder*=smoothstep(-.397,-.189,p.y);
  vec2 facing=normalize(vec2(1.32*p.x,max(.019,p.y+.056)+.218*shoulder));
  vec2 normal=facing*uFit.xy;
  vec2 wind=vec2(.92,-1.1)*uTime;
  vec2 curl=grain(p*22.+wind*2.1)+.54*grain(p*68.-wind*4.)+.29*grain(p*184.+wind*6.);
  float jitter=grain(gl_FragCoord.xy).x;
  float edge=0.,a=.34,glow=0.;
  for(int i=0;i<7;i++) {
    float r=exp2(float(i)*.91)*(.00183+.00049*jitter);
    edge+=a*(1.-maskAt(st+normal*r));
    glow+=.146*maskAt(st-normal*r);
    a*=.675;
  }
  float light=smoothstep(-.465,-.156,p.y)*(.77+halo*1.4);
  if(uCorona)light=.97+halo*1.58;
  vec3 cam=textureLod(uCamera,st,0.).rgb;
  if(uCorona)cam=pow(cam,vec3(.86,.84,.79));
  vec3 tint=mix(vec3(dot(cam,vec3(.25,.6,.15)))*vec3(.59,.61,1.03),cam,uPortrait);
  vec3 body=mix(vec3(.009,.007,.02),tint,uPortrait);
  body+=(vec3(.32,.33,1.)+.86*lilac*edge)*edge*light*charge;
  vec3 c=mix(base+vec3(.24,.28,.76)*glow*light*charge,body,uCorona ? m : m*smoothstep(.035,.55,uReveal));
  // Offset two copies of the contour into air. The difference between two
  // level sets stays about one pixel wide, even on a hard guided matte.
  for(int i=0;i<2;i++){
    float dist=i==0 ? .006+.013*curl.x : .012+.021*curl.y;
    vec2 offset=st-normal*dist;
    vec2 stepUV=normal*max(.00155,px);
    float strand=max(0.,maskAt(offset-stepUV)-maskAt(offset+stepUV));
    float current=smoothstep(-.31,.55,i==0 ? curl.y : curl.x);
    c+=mix(arc,lilac,current)*strand*(.25+current)*light*charge*(1.-m);
  }
  return c;
}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=(uv-.5)*vec2(1.7777778,1.);
  px=1./uRes.y;
  float voltage=uPower*(1.+.72*uFlare);
  charge=voltage*(uCorona ? .12+.88*uReveal : uReveal);
  float d=length(vec2(abs(p.x)-uGap,p.y-(uCorona ? .216 : .103)));
  float lod=log2(uRes.y/720.);
  float filament=textureLod(uField,uv,0.).r;
  float aura=textureLod(uField,uv,1.92+lod).r;
  float nearby=textureLod(uField,uv,3.77+lod).r;
  float haze=textureLod(uField,uv,5.33+lod).r;
  float diffusion=textureLod(uField,uv,6.6+lod).r;
  float fog = smoke(p*(1.-.18*uReveal))*uMist;
  float banks=smoothstep(.241,.522,-p.y+fog*.19)*min(1.,uMist);
  float around=bell((abs(p.x)-.432)*4.);
  vec3 c=vec3(.016,.022,.06)*uReveal;
  c+=vec3(.224,.305,.548)*(.17+.78*fog)*banks*(.46+.65*around);
  c+=vec3(.175,.225,.509)*fog*uReveal*(.18+.56*around+.44*banks);
  c+=vec3(.125,.156,.403)*charge*(.19+.61*fog)*bell((p.y-.06)*3.6);
  c+=charge*bell(d/.227)*(.165+.64*fog)*vec3(.186,.258,.697);
  c+=vec3(.274,.231,.78)*diffusion*voltage*(.69+1.9*fog);
  if(uFit.y!=0.) {
    vec2 s=(gl_FragCoord.xy-.5*uRes)/uRes.y;
    c+=charge*vec3(.155,.184,.403)*(.48+.95*fog)*bell(s.x*3.1)*bell((s.y+.126)*4.3);
  }
  c=coil(p,c);
  c+=vec3(.119,.172,.41)*banks*(.18+.5*fog);
  c+=voltage*(vec3(1.92,1.69,2.43)*filament+arc*(.94*aura+.95*nearby)+vec3(.38,.315,.83)*haze);
  c+=voltage*(.094+.906*uReveal)*(lilac*1.32*bell(d/.026)+arc*.59*bell(d/.083));
  c=performer((gl_FragCoord.xy-.5*uRes)/uRes.y,c,nearby+.44*haze+.3*diffusion);
  c*=1.-.31*smoothstep(.614,1.05,length(p));
  c+=grain(gl_FragCoord.xy).r*.007;
  color=vec4(max(c,0.),1.);
}
