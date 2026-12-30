// АТЛЕТИКА ЗВУКА · DJ Разряд · the live person: the camera's own picture, lit by the current from where it is.
precision highp float;
precision highp int;
uniform sampler2D uImage, uMask, uNow, uRelief;
uniform vec4 uCard, uStand;
uniform float uLive, uHeld, uHere, uWide, uFill, uTrace;
in vec2 vUv;
in vec3 vAt;
out vec4 frag;
void main() {
    vec2 uv = vUv;
    float m = uLive > .5 && uHeld < .5 ? smoothstep(.36,.74,texture(uMask,uv).r) : smoothstep(.3,.7,textureLod(uNow,uv,0.).r);
    if (uLive > .5 && uHeld < .5) {
        // The mask comes a moment later than a quick arm. Where it is not sure and the picture looks like the wall beside, there is nobody.
        vec2 q = 10./vec2(textureSize(uNow,0));
        vec2 to = vec2(textureLod(uNow,uv+vec2(q.x,0.),4.).r-textureLod(uNow,uv-vec2(q.x,0.),4.).r,textureLod(uNow,uv+vec2(0.,q.y),4.).r-textureLod(uNow,uv-vec2(0.,q.y),4.).r);
        vec2 beside = uv-to/max(length(to),.01)*vec2(.06,.1);
        m *= 1.-smoothstep(.985,.9,texture(uMask,uv).r)*smoothstep(.26,.12,length(texture(uImage,uv).rgb-texture(uImage,beside).rgb))*smoothstep(.3,.1,texture(uMask,beside).r);
    }
    // Nobody may end on a straight line: where the picture of the camera ends, the dark takes over.
    vec2 rim = min(uv,1.-uv);
    m *= uHere*smoothstep(.0,.045,rim.x)*smoothstep(.0,.13,1.-uv.y);
    if (uTrace > .5) { // how far it is, for the haze, the lens and the current
        if (m < .5) discard;
        frag = vec4(0.,0.,0.,length(eyed()-vAt));
        return;
    }
    if (m < .004) discard;
    vec2 e = 1.5/vec2(textureSize(uRelief,0));
    vec2 g = vec2(textureLod(uNow,uv+vec2(e.x,0.),1.5).r-textureLod(uNow,uv-vec2(e.x,0.),1.5).r,textureLod(uNow,uv+vec2(0.,e.y),1.5).r-textureLod(uNow,uv-vec2(0.,e.y),1.5).r);
    float near = textureLod(uNow,uv,1.5).r;
    // The colour of the wall clings to the edge: there the picture is taken from further inside.
    vec2 in_ = uv+g/max(length(g),.02)*e*3.2*(1.-smoothstep(.55,1.,near));
    vec3 pic = uLive > .5 ? texture(uImage,in_).rgb : vec3(.13,.135,.15);
    vec4 all = textureLod(uNow,vec2(.5),9.);
    float mean = all.g/max(.02,all.r), gain = clamp(.46/(mean+.06),.75,2.6);
    // A dark face over a bright shirt: every part of the picture gets its own exposure, as a lamp in the studio would give it.
    vec4 R = textureLod(uRelief,uv,0.);
    float odd = clamp((mean+.03)/(R.b+.03),.45,3.4);
    gain *= pow(odd,odd > 1. ? .95 : .8);
    pic = 1.-exp(-1.15*pic*(uLive > .5 ? gain : 1.));
    pic = pic*pic*(.8+.2*pic);
    float y = dot(pic,vec3(.25,.64,.11));
#ifndef BLUE
    pic = mix(y*vec3(.93,.975,1.04),pic,.5);
#endif
    // The relief, and the fine folds of the picture itself.
    float zx = textureLod(uRelief,uv+vec2(e.x,0.),0.).r-textureLod(uRelief,uv-vec2(e.x,0.),0.).r, zy = textureLod(uRelief,uv+vec2(0.,e.y),0.).r-textureLod(uRelief,uv-vec2(0.,e.y),0.).r;
    vec2 fine = 1./vec2(textureSize(uImage,0));
    float lx = uLive > .5 ? dot(texture(uImage,in_+vec2(1.5*fine.x,0.)).rgb-texture(uImage,in_-vec2(1.5*fine.x,0.)).rgb,vec3(.33)) : 0., ly = uLive > .5 ? dot(texture(uImage,in_+vec2(0.,1.5*fine.y)).rgb-texture(uImage,in_-vec2(0.,1.5*fine.y)).rgb,vec3(.33)) : 0.;
    vec3 n = normalize(vec3(-zx/(2.*e.x*uWide)*sign(uCard.x)-.55*lx*sign(uCard.x),zy/(2.*e.y)+.55*ly,1.));
    n = spun(n,uStand.z);
    vec3 v = normalize(eyed()-vAt), k = normalize(uKey.xyz), p = vAt+n*.06;
    float turned = 1.-clamp(dot(n,v),0.,1.);
    // Half-dark: a cold window from the left, and the strip behind on the shoulders.
    vec3 side = normalize(uLook*vec3(-.8,.45,-.4));
    vec3 c = pic*uFill*vec3(.8,.92,1.08)*(.07+.85*pow(max(0.,dot(n,side)*.8+.2),1.6));
    c += uKey.w*vec3(.7,.84,1.)*(.12+pic)*.8*pow(turned,2.5)*max(0.,dot(n,k)+.45);
    for (int i=0; i<8; i++) {
        float power = uLamp[2*i].w;
        if (power < .002) continue;
        vec3 L = nearest(vAt,i)-p;
        float d2 = dot(L,L)+.03;
        L /= sqrt(d2);
        float nl = dot(n,L), fall = 1.05*power/(d2+.42);
#ifdef BLUE
        vec3 hue = mix(uHue[i],vec3(1.,.96,.93),.62); // the core is white: skin stays skin
#else
        vec3 hue = uHue[i];
#endif
        c += hue*fall*(pic*1.9*max(0.,nl*.76+.24)+(.1+.7*y)*(.35*pow(max(0.,dot(n,normalize(L+v))),22.)+1.5*pow(turned,3.)*max(0.,nl+.25)));
    }
#ifdef BLUE
    { // the red sign, from below
        vec3 L = uRow[2].xyz+vec3(clamp(vAt.x-uRow[2].x,-1.3,1.3),.62,.1)-p;
        float d2 = dot(L,L);
        c += uGlow.x*vec3(1.,.035,.025)*(pic+.03)*.85*max(0.,dot(n,L/sqrt(d2))*.7+.3)/(d2+.3);
    }
#endif
    frag = vec4(c,1.)*m;
}
