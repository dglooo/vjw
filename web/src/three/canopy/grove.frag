// After bison/cloud.glsl. The grove is split at the crown, trunk and root
// contours. No projected head or fingers remain behind their moving meshes.
uniform sampler2D uArt;
uniform float uClock,uFlow,uOpen,uWake,uGust;
in vec2 vUv,vStrip;
in vec3 vWorld;
out vec4 frag;

vec3 art(vec2 p) {
    return texture(uArt,p/vec2(1672.,941.)).rgb;
}
float sq(float a) {return a*a;}
const vec3 moon=vec3(.612,.872,.977);
const vec3 flame=vec3(1.,.393,.105);

void main() {
    float t=uClock;
    vec2 p=vUv;
    float x=p.x,y=p.y;
    vec2 breeze=vec2(-.137*uFlow,.053*t);
    float alpha=1.;
    vec3 c;
#ifdef SKY
    if (y>715.) discard;
    float f=cloud(.0121*p+breeze);
    float wisps=cloud(.033*p+breeze*1.36+1.84*f);
    float falloff=exp2(-sq((x-952.)/512.)-sq((y-45.)/372.));
    float light=falloff*(.51+.18*smoothstep(.39,.68,f)+.42*(wisps-.5)+.36*(f-.5));
    float rim=1.-smoothstep(.0,.134,abs(f-.5-.23*(wisps-.5)));
    c=vec3(.024,.077,.092)+moon*(.081*f+.064*wisps+light);
    c+=vec3(.91,.98,1.)*falloff*(.206*rim*rim+.19*smoothstep(.53,.75,wisps));
    c*=vec3(.887,.849,.819)*(1.-.7*smoothstep(356.,790.,y));
#elif defined(WOOD)
    // Continue the distant trunks in the small gap behind the moving oak.
    vec2 q=vec2(1671.-abs(1671.-abs(x)),abs(y));
    c=art(q);
    float trace=smoothstep(139.,181.,x)*(1.-smoothstep(511.,586.,x));
    float side=smoothstep(184.,257.,y);
    trace=max(trace,(1.-smoothstep(498.,575.,x))*smoothstep(264.,452.,y));
    vec2 beyond=vec2(78.+75.*cos((x-154.)*.012),q.y*(1.-.27*trace));
    c=mix(c,art(beyond)*(.93-.34*side),trace);
    c*=1.-.63*(1.-smoothstep(5.,154.,x))*smoothstep(314.,528.,y);
    // Only the branches and their leaves cross in front of the high sky.
    float far=smoothstep(810.,937.,x);
    float crown=1.-smoothstep(.17-.121*far,.319-.195*far,c.g);
    float scalp=length((p-vec2(948.,46.))/vec2(194.,208.));
    float clear=smoothstep(.957,1.063,scalp);
    clear*=smoothstep(172.,246.,y)+1.-smoothstep(788.,854.,x)*(1.-smoothstep(1082.,1165.,x));
    crown*=min(1.,clear);
    float base=367.+107.*far-.234*abs(x-846.);
    float veils=cloud(p*vec2(.005,.023)+breeze);
    float level=base+94.*(veils-.5);
    float trunk=smoothstep(level,level+142.,y);
    alpha=mix(crown,trunk + (1.-trunk)*crown,smoothstep(201.,326.,y));
    float edge=abs(x-836.);
    c*=1.-.79*smoothstep(789.,1094.,edge);
    float fog=exp2(-sq((y-661.+37.*sin(x*.0041))/147.)-sq((x-934.)/484.));
    c+=moon*fog*(.145*(veils-.45)+.043*uWake);
    c+=moon*.059*veils*trunk*smoothstep(641.,860.,x)*(1.-smoothstep(1322.,1522.,x));
#elif defined(OAK)
    vec2 q=vec2(abs(x),abs(y));
    c=art(q);
    float hold=smoothstep(107.,142.,q.y)*(1.-smoothstep(318.,385.,q.y));
    float tip=454.+31.*smoothstep(167.,245.,q.y);
    float bark=hold*(1.-smoothstep(tip,tip+15.,q.x));
    float grain=abs(mod(x*.84+.34*y,72.)-36.);
    c=mix(c,.55*art(vec2(487.+grain-.084*(y-195.),q.y)),bark);
    float cover=smoothstep(.0,.043,min(vStrip.x,1.-vStrip.x));
    alpha=cover;
    float light=cloud(.009*p+breeze+vec2(.2*sin(y*.015),0.));
    c*=.82+.58*light;
    float dew=smoothstep(.081,.197,c.b);
    c+=dew*moon*(.14+.17*sin(.01*y+.007*x+t));
    c+=flame*exp2(-sq((x-371.)/139.)-sq((y-806.)/139.))*(.017+.38*c.g);
    alpha*=1.-smoothstep(648.,731.,y);
#elif defined(ROOTS)
    float ridge=781.-.293*abs(x-941.);
    ridge=min(ridge,577.+.69*max(0.,x-516.));
    float mist=frost(p*vec2(.009,.014)+breeze).g;
    alpha=smoothstep(ridge-40.,ridge+23.,y+15.*(mist-.5));
    if (alpha<.012) discard;
    vec2 q=vec2(1671.-abs(1671.-abs(x)),940.-abs(y-940.));
    c=art(q);
    float path=smoothstep(690.,813.,y)*(1.-smoothstep(931.,1159.,y));
    float dusk=1.-.81*smoothstep(802.,1087.,abs(x-836.));
    c*=dusk*(1.-.87*smoothstep(917.,1093.,y));
    // Continue the moss behind both moving tails of the knot.
    float behind=smoothstep(421.,434.,x)*(1.-smoothstep(495.,507.,x));
    behind*=smoothstep(641.,659.,y)*(1.-smoothstep(819.,848.,y));
    c=mix(c,art(q+vec2(105.,-48.))*.66,behind);
    float sweep=cloud(.009*p+breeze*2.);
    c*=.8+.47*sweep;
    float glaze=smoothstep(.087,.276,c.b);
    c+=moon*glaze*path*(.093+.071*sin(.016*x+2.*sweep+t));
    float lamp=exp2(-sq((x-383.)/137.)-sq((y-844.)/124.));
    float glass=exp2(-sq((x-387.)/47.)-sq((y-849.)/44.));
    c+=flame*lamp*(.023+.29*c.g+.015*sweep);
    c+=flame*glass*(.071+1.57*max(0.,c.r-c.g));
    c+=moon*(mist-.44)*.041*(1.-path);
#else
    float u=vStrip.x, v=fract(vStrip.y)*1.25;
    float hem=1.-smoothstep(.0,.14,min(u,1.-u));
    float weave=frost(vec2(u*31.,v*83.)).g;
    float folds=.5+.5*cos(8.*u+5.*v+sin(2.*uFlow));
    vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    float rim=pow(abs(n.x),2.);
    vec3 fabric=art(vec2(449.+(u-.5)*27.+15.*v*v,649.+v*156.));
    c=mix(vec3(.094,.024,.021),vec3(.249,.062,.051),folds);
    c=mix(c,fabric,.47)*(.73+.6*weave+.28*rim);
    c+=vec3(.18,.112,.095)*hem*(.28+.74*weave);
    c+=flame*.049*v;
    c*=1.-.23*floor(vStrip.y);
    alpha*=smoothstep(.0,.09,v+.046)*(1.-smoothstep(.84,1.23,v+.19*weave)*hem);
#endif
    if (alpha<.012) discard;
    frag=vec4(max(c,vec3(0.)),alpha);
}
