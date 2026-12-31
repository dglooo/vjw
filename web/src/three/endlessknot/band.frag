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
    float lead = (fract(u-uPulse[0].x+.5)-.5)*uSpan;
    // Hairs of glass: they wander a little, run together at the packet, and some lie deeper than the others.
    float w1 = ring(vec2(u*58.,c*2.4),58.)-.5, w2 = ring(vec2(u*43.,c*1.7+9.),43.)-.5, pull = mix(.34,1.,smoothstep(0.,1.5,abs(lead)));
    // The back has a middle of its own: the hairs meet at the edge of the band, never in a seam behind it.
    float middle = c < .34 || c > 1.02 ? 1.36 : .68, x = vArc.w > .5 ? c : middle+((c < .34 ? c+1.36 : c)-middle)/pull, c1 = x+.16*w1, c2 = x-.20*w2+.07*dot(V,B)/max(nv,.3);
    vec4 h = hairs(u,c1,40.,3.), k = hairs(u,c1+.05*w2,96.,57.), g = hairs(u,c2,27.,170.), fine = hairs(u,c1+.02*w2,260.,390.);
    float hair = h.x*h.x*h.z+1.15*k.x*k.x*k.z, deep = g.x*g.z;
    // Light that the glass has gathered: slow pools, sharp where the hairs focus it.
    float pool = ring(vec2(u*52.-flow,c*2.8+2.),52.), pool2 = ring(vec2(u*131.+.6*flow,c*6.+7.),131.);
    float gather = smoothstep(.38,.92,pool)*(.45+.9*pool2);
    // Under a crossing the band lies in the shadow of the one above it.
    float shade = 0., total = 0.;
    if (uShade > 0.) {
        for (int i=0; i<18; i++) {
            float r = .46*sqrt((float(i)+.5)/18.), a = float(i)*2.39996, w = 1.25-r*2.;
            shade += w*smoothstep(.13,.24,texture(uHigh,.5+.5*(vAt.xy+vec2(-.03,.06)+r*vec2(cos(a),sin(a)))/uBox.xy).x-4.-vAt.z);
            total += w;
        }
        shade = uShade*shade/total;
    }
    float open_ = 1.-min(.95,1.75*shade), cool = uCool*smoothstep(.1,3.5,vAt.x+.3*vAt.y);
    float body = ring(vec2(u*31.,c*5.+3.),31.); // broad dark and light veins
    float hot = .07+.10*body+.14*h.x*k.x+hair*(.26+.6*body+1.9*gather)+deep*(.30+.4*body+1.2*gather)+.14*gather*gather+.3*fine.x*fine.z*(.3+gather);
    hot = .80*hot*hot/(hot+.26); // clear glass: deep between the hairs, bright where they carry light
    hot += (h.w*h.x*h.x*4.6+k.w*k.x*k.x*6.+1.2*g.w*g.x)*(.22+2.3*gather)+.9*pow(gather,3.)*hair;
    float wire = smoothstep(.42,.0,abs(h.y-.22))*h.x;
    hot += wire*h.z*(.05+gather)*.55;
    hot *= mix(.30,1.,pow(nv,.6))*open_*mix(1.,.66,cool);
    hot += uHeat*(.16+.5*pow(deep,2.)*nv);
    // The packets: a white core, hairs on fire behind it, a short bow wave before it.
    float white = 0., near = 1.;
    for (int i=0; i<8; i++) {
        vec4 p = uPulse[i];
        if (p.y <= 0.) continue;
        float d = (fract(u-p.x+.5)-.5)*uSpan, back = max(-d,0.), fore = max(d,0.), across = vArc.z;
        float core = exp(-(d*d*85.+across*across*13.)*p.z), tail = exp(-back*p.w)*exp(-fore*4.5)*(.03+2.1*hair+1.2*deep+2.6*h.w);
        // Every hair takes the light a different way along itself: the packet is a star, not a disc.
        float reach = pow(ring(vec2(c1*46.,3.),4096.),2.5), ray = exp(-abs(d)*mix(11.,d > 0. ? 3.2 : 1.7,reach))*(.25+.75*h.x);
        white += p.y*(core*5.+ray*(.35+2.8*reach)*(.25+.75*exp(-across*across*2.5))+.32*exp(-abs(d)*5.5)*(.3+hair+deep));
        hot += p.y*tail*.62;
        vec3 l = uSpot[i].xyz-vAt; // its light on the other passes, through the glass too
        float r2 = dot(l,l), other = smoothstep(.5,1.6,abs(d));
        hot += p.y*other*uSpot[i].w*(.12+2.*hair+deep)*(.45+.55*max(0.,dot(N,normalize(l))))/(1.+5.*r2);
    }
    // One hair at a time catches the hats.
    float one = floor(c1*50.), lit = step(.90,hash(vec2(one,uTick)))*pow(.5+.5*sin(6.2832*(u*38.+hash(vec2(one,3.)))-9.*uTime),6.);
    hot += uHats*lit*1.5*h.x*nv*open_;
    float close = smoothstep(.3,2.3,length(E)); // what brushes the lens goes dark and red: the red of the whole frame stays level
    hot *= mix(.3,1.,close);
    vec3 col = ember(hot);
    col = mix(col,vec3(1.85,.045,.022)*hot+vec3(.7,.24,.10)*max(hot-.55,0.),.9*cool);
    col += vec3(1.,.66,.16)*white*2.6+vec3(.1,.5,.5)*white*white*.35;
    // Polish: every hair is a small lens of its own.
    vec3 tint = mix(mix(vec3(1.,.10,.02),vec3(1.,.58,.28),smoothstep(.05,.9,hot)),vec3(1.,.16,.09),cool);
    vec3 M = normalize(N+B*(h.y*.75+k.y*.5+fine.y*.35)+T*(pool2-.5)*.22), S = reflect(-V,M);
    float fres = .045+.955*pow(1.-clamp(dot(M,V),0.,1.),5.);
    col += studio(S)*(fres*1.2+.03)*(.25+1.9*h.z)*tint*open_;
    // Two far lamps on the left: they run along the hairs only where the band turns.
    vec3 Tw = normalize(T+B*w1*.6);
    float l1 = dot(Tw,normalize(normalize(vec3(-.9,.5,.25))+V)), l2 = dot(Tw,normalize(normalize(vec3(-.9,-.45,.3))+V));
    float line = pow(1.-l1*l1,34.)+.7*pow(1.-l2*l2,34.), wire2 = wire*wire;
    col += line*wire2*(.04+3.4*h.z*h.z+1.4*h.w)*(.3+1.4*pool2)*mix(tint,vec3(1.,.84,.66),.55)*3.2*open_*mix(1.,.55,cool);
    col *= mix(.4,1.,close);
    frag = vec4(max(col,0.),1./length(E));
}
