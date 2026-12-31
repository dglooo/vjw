// Rough obsidian, broken emerald on the edges. The light comes from behind every tier, so what faces the axis is bright and what faces us lives from the bounce.
precision highp float;
precision highp int;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec3 uDust;
in vec3 vP, vQ, vI;
in vec2 vS;
uniform vec2 uPulse; // a wave of light that runs up the shaft: how many tiers away, how strong
/** Honeycomb: distance to the border of the cell, and the way out of it. */
vec3 comb(vec2 p) {
    const vec2 s = vec2(1.,1.7320508);
    vec4 c = floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5, h = vec4(p-c.xy*s,p-(c.zw+.5)*s);
    vec2 q = dot(h.xy,h.xy) < dot(h.zw,h.zw) ? h.xy : h.zw, a = abs(q);
    float x = dot(a,s*.5);
    return vec3(.5-max(x,a.x),(x > a.x ? s*.5 : vec2(1.,0.))*sign(q));
}
out vec4 frag;
void main() {
    vec3 to = uEyeAt-vP, V = normalize(to), N = normalize(cross(dFdx(vP),dFdy(vP)));
    if (dot(N,V) < 0.) N = -N;
    float face = dot(N,V), carved = 0.;
    vec3 flat_ = N;
    if (vI.x > 1.5 && vI.y < .5 && N.z > .9 && vI.z > .01) { // the shut plates carry the honeycomb
        vec3 k = comb(vS*7.);
        float slope = smoothstep(.03,.05,k.x)*smoothstep(.13,.11,k.x)-.8*smoothstep(.23,.25,k.x)*smoothstep(.31,.29,k.x);
        float turned = atan(vP.y,vP.x)-atan(vS.y,vS.x), c = cos(turned), t = sin(turned);
        N = normalize(N+vec3(mat2(c,t,-t,c)*k.yz,0.)*slope*1.3*vI.z);
        carved = vI.z*(smoothstep(.05,.02,k.x)+.55*smoothstep(.28,.33,k.x));
    }
    float far = length(to), r = length(vP.xy), fine = 1./(1.+.12*far*far), bevel = vI.y > .5 && vI.y < 1.5 ? 1. : 0.;
    vec4 broad = texture(uNoise,vQ*.23), mid = texture(uNoise,vQ*1.1), tiny = texture(uNoise,vQ*4.7), dust = texture(uNoise,vQ.yzx*12.3);
    // shards: every splinter has its own slope
    vec3 h = mat3(.8,.5,-.33,-.45,.86,.2,.38,-.1,.92)*(vQ*vec3(31.,19.,43.))+1.1*(mid.xyz-.5)+.5*(tiny.xyz-.5), e = abs(fract(h)-.5);
    vec4 chip = texelFetch(uNoise,ivec3(floor(h))&31,0);
    float crack = smoothstep(.45,.5,max(e.x,max(e.y,e.z)))*fine*smoothstep(.35,.7,broad.b);
    N = normalize(N+(.5*(chip.xyz-.5)+.4*(tiny.xyz-.5))*fine*mix(1.,.6,bevel));
    float polish = smoothstep(.56,.72,broad.r*.5+mid.g*.5+.12*bevel), body = (1.-.85*carved)*(.035+.62*broad.g*mid.r*tiny.g+.2*chip.w*chip.w*mid.b)*(.55+.9*dust.r)+.1*smoothstep(.73,.8,dust.g*.6+tiny.b*.4);
    float lip = vI.x > 1.5 && vI.x < 2.5 ? smoothstep(.35,.8,dot(N,vec3(-vP.xy/max(r,.01),0.))) : 0.; // the inside of a star: polished by the light
    body = mix(body,.12+.16*mid.g+.05*tiny.r,.7*lip);
    vec3 L = normalize(vec3(-vP.xy,-.62*DEEP)), H = normalize(L+V);
    vec2 lit = through(vP+flat_*.02,.012);
    float fall = 1.7/(.55+r*r), key = max(dot(N,L),0.)*fall, spec = pow(max(dot(N,H),0.),mix(14.,60.,polish))*fall;
    // light that has found its way round: broad hard patches that wander over the outer stones
    float turn = atan(vP.y,vP.x)*2.546, patch_ = smoothstep(.5,.56,texture(uNoise,vec3(turn+uRake.x*.8+.02*uTime,(vP.z-uTravel)*1.1+r*.6,3.3+.03*uTime)/32.*2.).r)*smoothstep(.95,1.25,r);
    float grazing = pow(1.-max(dot(N,V),0.),3.);
    float star = vI.x < 1.5 ? 0. : vI.x < 2.5 ? 1.7 : .3, off = abs(uEyeAt.z-vP.z)/PITCH, wave = off-uPulse.x, lamp = 1.+uPulse.y*exp(-1.6*wave*wave)*smoothstep(.9,2.2,off)*(star > 1. ? 1.6 : .8), direct = lamp*key*(lit.x*(.8+.5*bevel+2.6*star)+3.2*lit.y+uLight*(1.5+2.8*bevel+8.*patch_)/(1.+.26*r*r)*(star > 0. ? .4 : 1.));
    float bounce = (.42*max(N.z,0.)*(.5+.9*mid.b)*(star > 1. ? 1.5 : .62)+.08+.55*bevel)*exp(-.62*max(r-.95,0.))*uLight+.07*uLight*(1.+4.*bevel)*max(dot(N,V),0.)+(.3+uRake.z)*lit.y*max(flat_.z,0.);
    float glint = smoothstep(.02,.2,face)*(lit.x+3.*lit.y+(.34+2.2*patch_)*uLight)*(spec*mix(.8,3.4,polish)+.22*grazing*fall);
    vec3 stone = mix(vec3(.62,.86,.76),vec3(.1,.78,.46),polish*.85)*body*(1.-.6*crack);
    vec3 c = stone*(direct*vec3(.55,1.,.78)*1.5+bounce*vec3(.5,1.,.76)*1.5)+vec3(.42,1.,.72)*glint*(.12+.75*chip.w*chip.w*mid.g);
    c += vec3(.12,.9,.5)*crack*(direct+.25*bounce)*.22;
    c *= mix(.05,1.,clamp(vI.x,0.,1.)*clamp(vI.x,0.,1.))*(vI.y > 1.5 ? .7 : 1.);
    c *= mix(.14,1.,smoothstep(.3,1.9+(star > 1. ? 1.8 : 3.4)*uDust.y,far)); // what passes close to the lens stays a dark frame for the star
    frag = vec4(c,far);
}
