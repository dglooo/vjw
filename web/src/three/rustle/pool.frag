// Black water over the soil of the clearing. It holds the forest upside down.
precision highp float;
uniform sampler2D uReflection;
uniform vec3 cameraPosition;
uniform vec2 uRes;
uniform float uWater, uFlow, uKicks[4], uForce, uPressure;
uniform vec4 uPlace;
in vec3 vP;
in float vDepth;
out vec4 frag;

void main() {
    vec2 p = vP.xz;
    vec3 v = normalize(cameraPosition-vP);
    float d = length(cameraPosition-vP);
    vec4 slow = noiseAt(p*.8+vec2(.05,.11)*uFlow);
    vec4 chop = noiseAt(p*vec2(3.1,3.7)-vec2(.13,.07)*uFlow+1.4*slow.rg);
    vec4 fine = noiseAt(p*11.+chop.gb*2.+.2*uFlow);
    float fade = 1./(1.+.05*d);
    vec2 slope = (.03*(slow.ga-.5)+.034*(chop.rg-.5)+.024*(fine.rb-.5)*fade);
    // Every kick lands on the water as a ring under the body.
    float r = length(p), crest = 0.;
    for (int i=0; i<4; i++) {
        float age = uKicks[i], x = (r-13.*age)/(.28+.8*age);
        float wave = exp(-x*x)*exp(-2.4*age)*uForce;
        slope += .16*wave*sin(5.*x)*p/max(r,.2);
        crest += wave*max(0.,cos(3.*x));
    }
    vec2 cell = floor(p*.9);
    vec4 drop = noiseAt(cell+.5);
    vec2 q = fract(p*.9)-.3-.4*drop.xy;
    float age = fract(uFlow*.31+drop.z), ring = length(q)-.36*age;
    float drip = exp(-900.*ring*ring)*(1.-age)*step(.35,drop.w);
    slope += .09*drip*q/max(length(q),.02);

    vec3 n = normalize(vec3(slope.x,1.,slope.y)), dir = reflect(-v,n);
    vec2 uv = gl_FragCoord.xy/uRes, bend = slope*vec2(.8,-1.9)*(.35+.65*min(1.,8./d));
    vec4 mirror = texture(uReflection,clamp(uv+bend,vec2(.002),vec2(.998)));
    vec4 smear = texture(uReflection,clamp(uv+bend*1.9+vec2(0.,.012),vec2(.002),vec2(.998)));
    mirror = mix(mirror,smear,.4);
    dir.y = max(dir.y,.015);
    float sky = mirror.r+(1.-mirror.g)*fog(normalize(dir));
    float facing = clamp(dot(n,v),0.,1.), fresnel = .2+.8*pow(1.-facing,3.2);
    // Mud banks outside the clearing: broken light on wet ground.
    float bank = smoothstep(.46,.62,.55*slow.b+.45*noiseAt(p*.23+9.).r+.16*smoothstep(9.,17.,r)-.18);
    float grit = smoothstep(.52,.86,.5*fine.g+.5*noiseAt(p*vec2(23.,31.)).b);
    float value = sky*fresnel*1.15*uWater+uGlow*(.25*crest*fresnel+.22*drip*fresnel);
    value = mix(value,uGlow*(.012+.5*grit*grit*fresnel),bank*.9);
    float T = exp(-uHaze*max(0.,vDepth-uClear)*.9);
    frag = vec4(value*T,T,1./max(vDepth,.05),1.);
}
