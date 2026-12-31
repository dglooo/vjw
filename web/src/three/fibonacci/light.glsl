uniform sampler2D uSkin;
uniform vec3 uFocus; // distance in focus, blur, limit
uniform float uTime;
out vec4 frag;
float rough = 0.; // how much the surface turns within a pixel: thin lights widen instead of breaking into dots
float strip(vec3 r, vec3 to, vec3 along, float wide, float tall) { // one long soft box
    vec3 across = normalize(cross(to,along));
    float x = abs(dot(r,across)), y = abs(dot(r,along));
    return smoothstep(wide+rough,wide*.25-rough,x)*wide/(wide+.6*rough)*smoothstep(tall,tall*.6,y)*step(0.,dot(r,to));
}
const vec3 KEY = vec3(-.496,.62,.608), RIM = vec3(.74,.5,-.45);
float studio(vec3 r) { // three boxes over black: what glass and porcelain see
    return 2.6*strip(r,KEY,normalize(vec3(.7,.71,-.153)),.24,.85)
        +1.1*strip(r,normalize(vec3(.35,.86,.36)),normalize(vec3(-.9,.4,-.1)),.09,.9)
        +.8*strip(r,RIM,normalize(vec3(-.2,.75,.5)),.12,.7)
        +.035*smoothstep(-.2,1.,dot(r,KEY));
}
vec3 crystal(float x, float hue) { // the thicker, the greener: black, forest, lime, almost white
    x = max(x,0.);
    vec3 a = mix(vec3(.012,.085,.004),vec3(.0,.095,.018),hue), b = mix(vec3(.17,.46,.0),vec3(.03,.4,.035),hue), c = mix(vec3(.72,1.05,.012),vec3(.42,1.,.04),hue), d = vec3(1.35,1.5,.42);
    if (x < .3) return a*x/.3;
    if (x < .62) return mix(a,b,(x-.3)/.32);
    if (x < 1.) return mix(b,c,(x-.62)/.38);
    return mix(c,d,min(1.,(x-1.)/.9))*(1.+.55*max(0.,x-1.));
}
float gloss(float x, float sharp) { float k = 1./(1.+.5*rough*rough*sharp); return k*pow(max(0.,x),sharp*k); }
vec4 shot(vec3 c, float far) { return vec4(min(c,vec3(5.)),clamp(uFocus.y*(uFocus.x/far-1.),-uFocus.z,uFocus.z)); }
