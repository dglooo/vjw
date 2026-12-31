precision highp float;
uniform sampler2D uHigh;
uniform vec3 uEyeAt;
uniform vec4 uPulse[8], uSpot[8], uBox;
uniform float uSpan, uTime, uHeat, uHats, uTick, uShade, uCool, uOpen, uFlow;
in vec3 vAt, vN, vT, vB;
in vec4 vArc;
out vec4 frag;
void main() {
    vec3 E = uEyeAt-vAt, V = normalize(E), T = normalize(vT), N = normalize(vN), B = normalize(cross(N,T));
    if (dot(N,V) < 0.) N = -N;
    float nv = clamp(dot(N,V),0.,1.), u = vArc.x, c = vArc.y, flow = uFlow;
    // Hairs of glass: they wander a little, some lie deeper than the others.
    float w1 = ring(vec2(u*64.,c*2.6),64.)-.5, w2 = ring(vec2(u*47.,c*1.9+9.),47.)-.5;
    float c1 = c+.075*w1, c2 = c-.11*w2+.07*dot(V,B)/max(nv,.3);
    float h1 = hairs(u,c1,83.,34.,0.), h2 = hairs(u,c1,120.,92.,5.), h3 = hairs(u,c1,190.,230.,31.), low = hairs(u,c2,61.,21.,11.), low2 = hairs(u,c2,97.,64.,17.);
    float hair = .40*h1+.36*h2+.24*h3, deep = .6*low+.4*low2;
    // Light that the glass has gathered: slow pools, sharp where the hairs focus it.
    float pool = ring(vec2(u*52.-flow,c*2.8+2.),52.), pool2 = ring(vec2(u*131.+.6*flow,c*6.+7.),131.);
    float gather = smoothstep(.38,.92,pool)*(.45+.9*pool2);
    // Under a crossing the band lies in the shadow of the one above it.
    float shade = 0., total = 0.;
    if (uShade > 0.) {
        float spin = 6.283*hash(gl_FragCoord.xy);
        for (int i=0; i<12; i++) {
            float r = .40*sqrt((float(i)+.5)/12.), a = spin+float(i)*2.39996, w = 1.25-r*2.2;
            float over = texture(uHigh,.5+.5*(vAt.xy+vec2(-.03,.06)+r*vec2(cos(a),sin(a)))/uBox.xy).x-4.-vAt.z;
            shade += w*smoothstep(.13,.24,over);
            total += w;
        }
        shade = uShade*shade/total;
    }
    float open_ = 1.-min(.93,1.35*shade), cool = uCool*smoothstep(-.4,4.1,vAt.x+.25*vAt.y);
    float hot = .13+.62*pow(deep,1.7)+.55*pow(hair,2.2)+.9*gather*pow(.25+.75*h1,2.)+.8*gather*gather*pow(h2,3.)*2.;
    hot *= mix(.42,1.,pow(nv,.55))*open_*mix(1.,.62,cool);
    hot += uHeat*(.16+.5*pow(deep,2.)*nv);
    // The packets: a white core, hairs on fire behind it, a short bow wave before it.
    float white = 0., near = 1.;
    for (int i=0; i<8; i++) {
        vec4 p = uPulse[i];
        if (p.y <= 0.) continue;
        float d = (fract(u-p.x+.5)-.5)*uSpan, back = max(-d,0.), fore = max(d,0.), x = vArc.z;
        float core = exp(-(d*d*30.+x*x*5.)*p.z), tail = exp(-back*p.w)*exp(-fore*4.5)*(.18+1.9*pow(hair,2.5)+.5*deep*deep);
        white += p.y*(core*2.6+exp(-abs(d)*5.)*exp(-x*x*2.)*(.25+1.5*h1*h2));
        hot += p.y*tail*.95;
        vec3 l = uSpot[i].xyz-vAt; // its light on the other passes, through the glass too
        float r2 = dot(l,l), other = smoothstep(.5,1.6,abs(d));
        hot += p.y*other*uSpot[i].w*(.35+.9*hair)*(.45+.55*max(0.,dot(N,normalize(l))))/(1.+5.*r2);
    }
    // One hair at a time catches the hats.
    float one = floor(c1*92.+5.), lit = step(.90,hash(vec2(one,uTick)))*pow(.5+.5*sin(6.2832*(u*38.+hash(vec2(one,3.)))-9.*uTime),6.);
    hot += uHats*lit*1.1*nv*open_;
    vec3 col = ember(hot);
    col = mix(col,vec3(.80,.030,.012)*(hot*.85+.35*hot*hot)+vec3(.35,.10,.03)*max(hot-.9,0.),.9*cool);
    col += vec3(1.,.74,.30)*white*3.2;
    // Polish: every hair is a small lens of its own.
    vec3 M = normalize(N+B*((h1-.5)*.75+(h2-.5)*.9+(h3-.5)*.5)+T*(pool2-.5)*.16), S = reflect(-V,M);
    float fres = .045+.955*pow(1.-clamp(dot(M,V),0.,1.),5.), gloss = studio(S)*(.35+1.3*h2);
    col += gloss*(fres*1.5+.05)*mix(vec3(1.,.62,.38),vec3(1.,.30,.20),cool)*open_;
    float line = sqrt(max(0.,1.-pow(dot(T,normalize(normalize(vec3(-.45,.75,.62))+V)),2.)));
    col += pow(line,160.)*pow(h2*h1*2.2,3.)*vec3(1.,.70,.45)*.42*open_*mix(1.,.7,cool);
    frag = vec4(max(col,0.),1./length(E));
}
