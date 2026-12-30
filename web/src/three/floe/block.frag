// ПОДО ЛЬДОМ · a slab on its edge. Red light climbs in from the foot and only shows where the ice is flawed; the broken rim is bright.
precision highp float;
uniform float uMirrored;
uniform sampler2D uFlaws; // four sets of inner cracks
in vec3 vP, vWorld;
in float vRim;
flat in vec3 vEye;
flat in vec4 vTurn, vOwn;
layout(location=0) out vec4 outColor;
vec3 turn(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec4 flaw(vec2 p) {
    vec2 a = clamp((p/vOwn.z-vec2(0.,2.8))/4.8,-.98,.98);
    float i = floor(mod(vOwn.x,4.));
    return textureLod(uFlaws,(vec2(mod(i,2.),floor(i/2.))+.5+.5*a)*.5,0.);
}
float glow(float h) { h = max(h,0.); return vOwn.w*(1.05-exp(-1.4*vOwn.y))*mix(.22,1.,smoothstep(.3,.75,vOwn.y))*(.75*exp(-1.6*h)+.68*exp(-.48*h)); }
void main() {
    if (uMirrored > .5 && vWorld.y < 0.) discard;
    vec4 back = vec4(-vTurn.xyz,vTurn.w);
    vec3 v = normalize(vP-vEye), flat_ = normalize(cross(dFdx(vP),dFdy(vP))), up = turn(back,vec3(0.,1.,0.)), moon = turn(back,normalize(MOON));
    flat_ *= -sign(dot(flat_,v));
    vec2 own = vOwn.x*vec2(.37,.71);
    float h = vWorld.y, H = vOwn.y;
    vec4 fine = texture(uIce,vP.xy*1.7+vP.z*vec2(.9,1.3)+own);
    vec3 col;
    if (vRim < .02) {
        vec3 n = normalize(vec3((texture(uIce,vP.xy*.23+own).rg-.5)*.1+(fine.ra-.5)*.03,flat_.z > 0. ? 1. : -1.));
        float c = clamp(-dot(v,n),.03,1.), F = .02+.98*pow(1.-c,5.);
        vec3 r = refract(v,n,.763);
        r /= max(abs(r.z),.3);
        float pass = 1., t = .004, speed = length(r.xy)+.05, start = fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        vec3 light = vec3(0.);
        // Planes of old fractures hang at every depth, each lit from one side. Between them the ice is clear and black.
        for (int i = 0; i < 5; i++) {
            float k = float(i)/4., z = H*(.02+.98*k), hz = h+dot(up,r)*z;
            vec2 p = vP.xy+r.xy*z, w = texture(uIce,p*.07+own+k).rg-.5;
            vec4 a = texture(uChip,(p*vec2(1.,.6)+w*.35)*.07+own*float(i+1)), b = texture(uChip,(p*vec2(1.,.55)+w*.3)*.2-own*float(i+2)), c_ = texture(uIce,p*.33+w*.4-own+z*.17), e = texture(uIce,p*1.3+own+z*.7);
            float hair = smoothstep(.05,.0,c_.b)*smoothstep(.5,.72,c_.r), sharp = pow(b.r,4.)*smoothstep(.4,.7,b.g), plane = pow(a.r,3.)*smoothstep(.3,.6,a.g)*(.35+2.4*sharp+1.1*c_.g*c_.g)+1.1*sharp;
            float milk = plane*(.05+1.7*pow(b.b,3.)*smoothstep(.15,.55,b.a)+.9*e.g*e.g+.4*e.a*e.a)*(.25+1.6*c_.g)*(1.-.9*smoothstep(.1,.03,c_.b))+2.2*hair*(.2+e.a)+.07*c_.g*e.g+.15*smoothstep(.3,.8,c_.r)*(.15+1.3*c_.g)*smoothstep(.3,.75,H);
            light += pass*milk*(RED*glow(hz)*1.1+COLD*.06*smoothstep(0.,3.,h))*exp(-.9*k);
            pass *= 1.-.3*min(milk,1.);
        }
        // One side was hit: behind a sharp border the ice is dull and grey.
        float bend = dot(vP.xy/vOwn.z-vec2(1.1*sin(vOwn.x*2.1)-.5,1.),vec2(.93,.37))+.7*(texture(uIce,vP.xy*.06+own).r-.5)+.12*(fine.r-.5), scar = texture(uChip,vP.xy*vec2(.11,.06)+own).r, streak = texture(uIce,vec2(bend*.5,dot(vP.xy,vec2(-.37,.93))*.06)+own).g;
        light += pass*smoothstep(-.02,.05,bend)*(.35+.65*exp(-1.1*bend))*(.12+1.3*scar*scar*(.3+streak))*(.5+fine.a)*(COLD*.3*smoothstep(.2,3.5,h)+RED*glow(h)*.45);
        vec2 torn = (texture(uIce,vP.xy*.6+own).ra-.5)*.09*vOwn.z;
        for (int i = 0; i < 12 && t < H; i++) {
            vec2 p = vP.xy+r.xy*t;
            vec4 k = flaw(p+torn);
            if (k.x < .012) {
                // The split goes in a hand's breadth and tears off.
                float end = (.05+.3*k.y)*(.2+1.5*texture(uIce,p*.5+own).r*fine.r)*sqrt(vOwn.z), white = k.y*smoothstep(end,0.,t)*(.15+1.2*texture(uIce,vec2(p.x+p.y,t*2.7)*.9).a);
                light += pass*white*(COLD*.12+RED*glow(h+dot(up,r)*t)*.8);
                pass *= 1.-.6*white;
                t += .03;
            } else t += max(.8*k.x*vOwn.z/speed,.02);
        }
        // The far side is as broken as this one: facets of what stands behind.
        vec2 p = vP.xy+r.xy*H;
        float facet = texture(uIce,p*.09+own).b;
        light += pass*(RED*glow(h+dot(up,r)*H)*(.05+.3*facet*facet)*mix(.35,1.,smoothstep(.35,.9,H))+haze(turn(vTurn,v))*.5*(.3+facet));
        col = light*(1.-F)+haze(turn(vTurn,reflect(v,n)))*F+COLD*.012*smoothstep(.55,.9,fine.a)*c;
        vec4 k = flaw(vP.xy+torn);
        float w = fwidth(k.x)+1e-4;
        col += clamp((.008*k.y-k.x)/w+.5,0.,1.)*k.y*(COLD*.5+RED*glow(h))*(.3+1.2*fine.a);
    } else {
        // Crushed ice: every facet throws the cold light or the red one somewhere else.
        vec2 q = vec2(vP.x*.8+vP.y*.6,vP.z*1.1+vP.y*.45-vP.x*.3);
        const vec2 e = vec2(.012,0.);
        vec4 a = texture(uIce,q*.42+own), b = texture(uIce,q*1.3-own);
        vec2 dent = vec2(texture(uIce,q*.42+own+e.xy).b-a.b,texture(uIce,q*.42+own+e.yx).b-a.b)/e.x*.10+vec2(texture(uIce,q*1.3-own+e.xy).b-b.b,texture(uIce,q*1.3-own+e.yx).b-b.b)/e.x*.045;
        dent *= min(1.,.12+.9*vOwn.y);
        vec3 n = normalize(flat_+vec3(dent.x,.6*dent.x-.5*dent.y,dent.y)), m = reflect(v,n);
        float rough = smoothstep(.3,.95,vOwn.y), chance = mix(.4,fract(sin(dot(floor(n*3.),vec3(12.99,78.23,37.72)))*43758.5),.55+.45*rough), crease = (.3*smoothstep(.07,.0,a.b)+.3*smoothstep(.05,.0,b.b))*fine.a;
        float glint = pow(1.-abs(dot(n,v)),2.), shine = pow(max(dot(m,moon),0.),5.), through = pow(max(dot(refract(v,n,.763),moon),0.),4.);
        col = COLD*(.05+.35*glint+.3*max(dot(n,moon),0.)+.9*shine+.7*through*chance+.2*crease+.45*smoothstep(.55,.9,fine.a))*(.3+chance)*(.15+1.5*a.r*a.r+.6*fine.r)*mix(.8,1.,rough);
        // Where the red light comes through, the white goes down with it.
        float red = glow(h);
        col = col*1.5/(1.+1.8*red)+RED*red*(.1+1.5*chance*chance*(.3+fine.r)+.5*crease)+haze(turn(vTurn,m))*.3;
        if (rough < 1. && vRim > .9) { // a small piece has clean breaks: clear, dark, with a few planes inside
            vec4 c_ = texture(uChip,q*.31+own);
            float F = .02+.98*pow(1.-max(-dot(v,flat_),0.),5.), plane = pow(c_.r,3.)*smoothstep(.3,.7,c_.g)+pow(c_.b,4.)*smoothstep(.4,.8,c_.a);
            col = mix(haze(turn(vTurn,refract(v,flat_,.763)))*.5+(RED*red*.8+COLD*.12)*plane*(.2+1.5*fine.g*fine.g+.4*fine.a)+haze(turn(vTurn,reflect(v,flat_)))*(.15+F)+COLD*(.09*fine.a*max(dot(flat_,moon),0.)+.35*pow(max(dot(reflect(v,flat_),moon),0.),7.)),col,rough);
        }
    }
    outColor = vec4(burn(col),uMirrored > .5 ? 1. : seen(vWorld).z);
}
