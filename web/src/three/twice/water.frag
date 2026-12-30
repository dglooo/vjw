// Black flood water. It holds the other time.
precision highp float;
uniform sampler2D uReflection;
uniform vec3 cameraPosition, uPivot;
uniform vec2 uRes;
uniform float uFlow, uKicks[4], uForce, uLine, uFeet[4];
in vec3 vP;
in float vDepth;
out vec4 frag;
void main() {
    vec2 p = vP.xz;
    vec3 v = cameraPosition-vP;
    float d = length(v);
    v /= d;
    vec4 slow = noiseAt(p*.9+vec2(.05,.11)*uFlow), chop = noiseAt(p*vec2(3.3,3.9)-vec2(.13,.07)*uFlow+1.4*slow.rg), fine = noiseAt(p*13.+chop.gb*2.+.2*uFlow);
    vec2 slope = .045*(slow.ga-.5)+.05*(chop.rg-.5)+.03*(fine.rb-.5)/(1.+.1*d);
    float crest = 0.;
    // The weight of the body lands as rings around both boots.
    for (int i=0; i<4; i++) for (int j=0; j<2; j++) {
        vec2 q = p-vec2(uFeet[2*j],uFeet[2*j+1]);
        float r = length(q), age = uKicks[i], x = (r-3.4*age-.08)/(.07+.34*age), wave = exp(-x*x)*exp(-2.1*age)*uForce;
        slope += .2*wave*sin(5.*x)*q/max(r,.05);
        crest += wave*max(0.,cos(3.*x));
    }
    vec2 cell = floor(p*1.7);
    vec4 drop = noiseAt(cell+.5);
    vec2 q = fract(p*1.7)-.3-.4*drop.xy;
    float age = fract(uFlow*.37+drop.z), ring = length(q)-.4*age, drip = exp(-700.*ring*ring)*(1.-age)*step(.45,drop.w);
    slope += .1*drip*q/max(length(q),.02);
    vec3 n = normalize(vec3(slope.x,1.,slope.y));
    vec2 uv = gl_FragCoord.xy/uRes, bend = slope*vec2(.7,-2.3)*(.35+.65*min(1.,4./d));
    // Long vertical streaks, as in every photograph of lights over a flood.
    vec4 m = vec4(0.);
    for (int i=0; i<7; i++) m += textureLod(uReflection,clamp(uv+bend+vec2(.0012*sin(float(i)*5.+fine.r*9.),(float(i)-2.2)*(.006+.02*chop.b)),vec2(.002),vec2(.998)),0.);
    m /= 7.;
    float facing = clamp(dot(n,v),0.,1.), fresnel = .16+.84*pow(1.-facing,3.);
    float far = m.x+m.y > 1e-4 ? m.z/(m.x+m.y) : 0., inv = 1./max(vDepth,.03);
    vec2 veil = air(cameraPosition,-v,d), c = veil+m.xy*fresnel*exp(-.045*d), own = (crest*.5+drip*.35)*lit(vP,n,.6)*fresnel;
    // The last thing left before the drop: one red hair across the water.
    vec2 f = normalize(uPivot.xz-cameraPosition.xz), q0 = p-uPivot.xz;
    float along = dot(q0,vec2(-f.y,f.x)), hair = exp(-pow((dot(q0,f)-.5+.05*sin(along*1.3))/(.02+.004*d),2.))*exp(-.03*along*along)*(.4+1.1*chop.r);
    own.x += uLine*hair;
    c += own;
    frag = vec4(c,(c.x+c.y)*mix(far,inv,.35),inv);
}
