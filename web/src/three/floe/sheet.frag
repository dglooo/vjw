// ПОДО ЛЬДОМ · clear black ice, seen into: a wet face, white walls of cracks going down, flat bubbles in stacks, red light from the bottom.
precision highp float;
uniform sampler2D uMirror;
uniform float uThick, uHat, uTick;
in vec3 vAt;
in vec2 vSlope;
layout(location=0) out vec4 outColor;
vec4 dice(vec2 p) {
    vec4 q = fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099));
    q += dot(q,q.wzxy+33.33);
    return fract((q.xxyz+q.yzzw)*q.zywx);
}
/** Gas that froze on its way up: one column, a coin in every layer. */
float coins(vec2 q, vec2 g, float px, out float deep) {
    float sum = 0.;
    deep = 0.;
    for (int k = 0; k < 7; k++) {
        float z = .035+.075*float(k)*(1.+.13*float(k));
        vec2 p = (q+g*z)/.31, i = floor(p);
        vec4 r = dice(i+7.);
        if (r.x > .8*smoothstep(.46,.58,textureLod(uIce,i*.083+.41,0.).r)) continue;
        float own = dice(i+float(k)*17.3).x, wide = (.05+.2*r.w*r.w)*(.35+.65*own);
        if (own < .3) continue;
        vec2 o = p-i-.5-(r.yz-.5)*(.96-2.*wide)-.03*(dice(i+float(k)*3.1).yz-.5);
        o += uHat*.012*sin(uTick*vec2(2.1,3.7)+r.w*40.);
        float d = length(o)/wide, w = .03+1.2*px/(.31*wide);
        float coin = smoothstep(1.+w,1.-w,d)*(.42+.75*smoothstep(.3,.05,abs(d-.86))+.3*smoothstep(.6,.0,length(o/wide-vec2(.25,.4))));
        coin *= exp(-1.7*z);
        deep = mix(deep,z,coin*(1.-sum));
        sum += (1.-sum)*coin;
    }
    return sum;
}
void main() {
    vec3 v = vAt-uEyeAt, ahead = vec3(uLook[2].x,0.,uLook[2].z);
    float far = length(v), px = far*2.*uTan.y/uRes.y;
    v /= far;
    bool below = uEyeAt.y < -.5; // the lens hangs in the water and looks up
    vec2 q = vAt.xz, own = q+uPlace;
    vec4 broad = texture(uIce,own*.083+.2), grain = texture(uIce,own*.37), fine = texture(uIce,own*2.3), k;
    vec2 torn = q+jagged(q); // the walls keep the torn line of the crack all the way down
    k = chart(torn);
    float wet = smoothstep(.7,.36,broad.r), calm = 1./(1.+60.*px);
    vec2 relief = ((texture(uIce,own*vec2(.6,1.1)).ra-.5)*.05+(grain.ra-.5)*.03+(fine.ra-.5)*.05*(1.-.75*wet))*calm;
    vec3 n = normalize(vec3(relief.x-vSlope.x,1.,relief.y-vSlope.y));
    float c = clamp(below ? v.y : dot(-v,n),.012,1.), F = below ? 0. : .02+.98*pow(1.-c,5.);
    vec3 r = below ? v+vec3(relief.x,0.,relief.y)*2. : refract(v,n,.763);
    vec2 g = r.xz/max(abs(r.y),.25), lean = (texture(uIce,own*.09+.7).rg-.5)*1.1;
    vec3 light = vec3(0.);
    float pass = 1., start = fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
    bool lead = k.w > .03 && k.x < -.004; // open water between two floes
    if (lead) {
        light = RED*fires(q)*(.16+.9*smoothstep(.0,.16,-k.x)*(.35+grain.g))*(1.-.8*body(q))+COLD*.02*smoothstep(-.05,.0,k.x);
        pass = 0.;
    }

    // Through the thickness. The walls of the cracks hang in it like torn white cloth.
    float t = .003, speed = length(g+(below ? lean : -lean))+.05;
    for (int i = 0; i < 16 && t < uThick && pass > .05; i++) {
        vec2 p = q+g*t;
        float z = below ? uThick-t : t; // how deep under the open face
        vec4 k = chart(torn+g*t-lean*z);
        if (k.x < .004+.014*z) {
            float end = .42*k.z*(.15+1.5*texture(uIce,p*.8+z).r*fine.r), white = k.y*smoothstep(end,0.,z)*(.1+1.3*texture(uIce,vec2(p.x+p.y,z*2.3)*.9).a);
            light += pass*white*(COLD*(below ? .9 : .4)*exp(-2.6*z)+RED*(.1*fires(p)+under(p)*(.3+.7*z)));
            pass *= 1.-.75*white;
            t += .03;
        } else t += max(.8*k.x/speed,.009);
    }
    for (int i = 0; i < 2 && pass > .05; i++) {
        float z = uThick*(float(i)+start)/2.;
        vec2 p = q+g*z;
        float milk = smoothstep(.5,.92,texture(uIce,(p+uPlace)*.19+.17*z).r);
        light += pass*milk*(RED*fires(p)*.03+COLD*.012*exp(-2.5*z));
    }
    vec2 bed = below ? q : q+g*uThick;
    vec4 split = chart(torn+bed-q-lean*.6);
    light += pass*RED*(under(bed)*.75+.3*fires(bed)*split.y*split.y*exp(-5.*max(split.x,0.))*(1.-.9*body(bed)));
    float deep, coin = pass*smoothstep(.014,.005,px)*(below ? coins(own+g*uThick,-g,px/sqrt(c),deep) : coins(own,g,px/sqrt(c),deep));
    light = mix(light,COLD*(.12+.55*exp(-3.*deep))+RED*(.1*fires(q)+under(q+g*deep)),min(coin,1.));

    vec3 col = light;
    if (!below) {
        // The wet face: the slabs and the red air stand in it upside down, drawn out into streaks.
        vec2 uv = gl_FragCoord.xy/uRes+vec2(dot(n,uLook[0]),dot(n,ahead))*vec2(.5,.8)/uTan;
        vec3 mirror = vec3(0.);
        float smear = mix(.05,.018,wet);
        for (int i = 0; i < 6; i++) mirror += texture(uMirror,clamp(uv+vec2(0.,smear*(float(i)+start-3.)),.002,.998)).rgb/6.;
        col = light*(1.-F)+mirror*F*mix(.5,.9,wet);
        vec3 m = reflect(v,normalize(n+vec3(fine.a-.5,0.,grain.a-.5)*.3));
        // Dry powder lies where the wind has left it.
        col = mix(col,COLD*(.05+.16*fine.a)+RED*.06*fires(q),.6*smoothstep(.66,.86,broad.r+.25*(grain.g-.4))*smoothstep(.25,.7,fine.a+.3*grain.a));
        col += COLD*(1.-.8*wet)*F*6.*pow(max(dot(m,normalize(vec3(.6,.22,-.72))),0.),30.)*smoothstep(.55,.78,texture(uIce,own*vec2(.55,2.4)).a)*smoothstep(.45,.75,texture(uIce,own*vec2(.09,.4)).r);
    }

    // Where a crack breaks through the face its lips are crumbled and bright.
    vec2 top = below ? q+g*uThick : q;
    if (below) k = chart(torn+top-q);
    float w = max(1.6*px/sqrt(c),1e-4), off = k.w > .03 ? abs(k.x) : k.x, lip = (.0014+.0125*k.y*k.y*(.2+1.8*fine.r*grain.a))*(k.w > .03 ? 3.*fine.g*smoothstep(.36,.6,grain.r) : 1.), line = clamp((lip-off)/w+.5,0.,1.)*min(1.,sqrt(4.*lip/w));
    float crumb = .5+1.4*fine.a*fine.a, lit = fires(q);
    col = mix(col,(COLD*(below ? 1.1 : .6)+RED*lit*.5)*crumb,line*min(1.,.45+k.y));
    if (below) col = mix(RED*(.02+.05*fires(uEyeAt.xz+v.xz*3.)),col+COLD*.016*(1.-body(q))*(.4+broad.r),exp(-.085*far));
    else if (uFrost.w > 0.) {
        // Needles of frost run out over the water, behind them the ice is clear again.
        float f = uFrost.z-length(q-uFrost.xy)+1.5*(texture(uIce,own*.21).g-.4)+.8*(grain.g-.4);
        col = mix(col,COLD*(.12+.75*fine.g*fine.g+.35*fine.a*fine.a)+RED*lit*.12,uFrost.w*smoothstep(-.12,.1,f)*exp(-.8*max(f,0.))*(.35+.65*smoothstep(.2,.6,fine.g+grain.g*.4)));
    }
    outColor = vec4(burn(col),seen(vAt).z);
}
