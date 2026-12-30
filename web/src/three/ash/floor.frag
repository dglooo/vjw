// The burnt ground, and rings of fire that creep outwards through the litter, or shrink back to where they began.
precision highp float;
uniform vec3 cameraPosition;
uniform mat4 uUnproject, viewMatrix;
uniform vec2 uRes;
uniform vec4 uHit;
uniform float uTau, uRings, uForce;
out vec4 frag;
void main() {
    vec4 q = uUnproject*vec4(gl_FragCoord.xy/uRes*2.-1.,1.,1.);
    vec3 d = normalize(q.xyz/q.w-cameraPosition);
    if (d.y > -.002) { frag = vec4(0.,0.,.0025,1.); return; }
    float s = -cameraPosition.y/d.y, z = s*-(viewMatrix*vec4(d,0.)).z;
    vec3 p = cameraPosition+d*s;
    float w = z*.0012, near = smoothstep(.06,.01,w);
    // The blow runs through the litter as a ring and sweeps it outwards. Time turns, and the ring closes.
    vec2 out_ = p.xz-uHit.xz;
    float r0 = length(out_)+1e-3, late = max(0.,uTau-r0/uHit.w), swept = (1.-exp(-2.6*late))*exp(-r0/7.)*uForce, ring = 5.5*uForce*(1.-exp(-1.5*uTau)), ridge = smoothstep(.0,.15,uTau)*exp(-pow((r0-ring)/(.25+.09*ring),2.));
    vec2 s0 = p.xz-out_*.55*swept;
    vec4 wide = noiseAt(s0*.31+5.), big = noiseAt(s0*1.3+wide.rg*2.), mid = noiseAt(s0*6.1+big.gb*2.), fine = noiseAt(s0*31.+mid.rg*2.);
    float h = .5*big.r+.3*mid.g+.2*fine.b*near, ash = smoothstep(.45,.72,.55*wide.b+.45*big.g+.25*(mid.r-.5));
    vec3 n = unit(vec3(.9*(big.r-.5)+.9*(mid.g-.5)+.8*near*(fine.r-.5),1.,.9*(big.b-.5)+.9*(mid.b-.5)+.8*near*(fine.g-.5)));
    float graze = max(0.,dot(n,normalize(uKey+vec3(0.,.25,0.))));
    float silver = uGlow*(.006+.022*h+ash*(.025+.12*graze*graze)*(.4+.9*fine.g))*(.55+.8*mid.r)*(1.-.8*smoothstep(0.,.5,swept)*smoothstep(ring,.6*ring,r0));
    silver += uGlow*.3*ridge*fine.g*mid.r*(.3+graze);
    float ember = 0.;
    vec4 rough = noiseAt(p.xz*1.3+3.), grit = noiseAt(p.xz*6.1+rough.gb*2.), coal = noiseAt(p.xz*83.+grit.gb*2.5);
    if (uRings > 0.) for (int i=0; i<5; i++) {
        vec4 r = hash4(float(i)*5.3+2.);
        vec2 c = (r.xy-.5)*vec2(11.,9.);
        float grow = .55+2.6*r.z+.16*sin(.21*uAge+r.w*6.)+uForce*.9*(1.-exp(-1.5*uTau))*(.5+r.w), l = length(p.xz-c), e = l-grow*(.72+.5*noiseAt(c+normalize(p.xz-c+1e-4)*1.7+r.zw*30.).r)-.3*(rough.g-.5)-.16*(grit.g-.5)-.07*(coal.r-.5);
        // The front is a string of coals with gaps. Behind it single needles still glow, fewer and fewer.
        float alive = smoothstep(.36,.66,.6*noiseAt((p.xz+r.zw*9.)*1.15+.05*uAge).g+.4*grit.b), front = exp(-e*e*mix(260.,2600.,grit.r));
        ember += alive*(front*(.12+1.7*smoothstep(.42,.8,coal.r)*(.3+coal.b))+.9*step(e,0.)*exp(3.2*e)*smoothstep(.8,.93,coal.g)*coal.a);
        silver *= mix(1.,.35,smoothstep(.5,-.1,e)*smoothstep(-.9,-.1,e)); // black right behind the fire
        silver += uGlow*.035*smoothstep(-.3,-1.1,e)*fine.g*graze;
    }
    float T = through(z);
    frag = vec4(silver*T,1.5*uHeat*uRings*(1.-uSeal)*ember*T,1./max(z,.03),1.);
}
