// НАТЯЖЕНИЕ · what flies: lint, and sparks from the place that is about to go.
precision highp float;
uniform vec4 uHot; // where the sparks come from
uniform vec4 uAir; // time of the matter, how many sparks, how far the blows have thrown the lint, how much of it
uniform vec4 uBlast[2]; // the last two wounds, s since
in vec3 position;
out vec3 vSide, vGlow, vWhere;
out vec4 vLight;
void main() {
    float id = float(gl_InstanceID), q = position.x, wide, soft, power = 1.;
    vec4 h = dice(id+1.), g = dice(id*1.7+9.);
    vec3 p, t;
    vGlow = vec3(0.);
#ifdef SPARK
    float pace = .7+.9*h.x, age = fract(uAir.x*pace+h.y)/pace, turn_ = floor(uAir.x*pace+h.y);
    vec4 k = dice(id*3.1+turn_*17.);
    vec3 v = (k.xyz-vec3(.5,.42,.5))*vec3(3.4,2.6,2.6)*(.35+k.w), from = uHot.xyz+vec3((g.x+g.y-1.)*.75,(g.z-.5)*.1,(g.w-.5)*.3);
    vec4 wound = uBlast[int(h.z*2.)];
    bool blown = id < 330. && wound.w < 2.; // a bundle has burst: all of these at once, from there
    if (blown) {
        age = wound.w;
        pace = .75;
        v = (g.xyz-vec3(.5,.42,.4))*vec3(22.,17.,19.)*(.25+.75*g.w);
        from = wound.xyz+vec3((h.x+h.y-1.)*.8,(fract(h.z*7.)-.5)*.25,(h.w-.5)*.3);
        k = g;
    }
    float drag = (1.-exp(-1.7*age))/1.7;
    p = from+v*drag-vec3(0.,1.9*age*age,0.);
    t = v*exp(-1.7*age)-vec3(0.,3.8*age,0.);
    p += t*(q-.5)*(.003+.016*k.w*k.w);
    t = normalize(t+1e-4);
    if (blown && h.w > .5) p += (t*(q-.5)*.17+normalize(cross(t,KEY))*.045*sin(q*(3.+4.*h.x)+6.*h.y))*(.4+h.z); // burning fibres
    power = (blown ? 1. : step(k.x,uAir.y*.55))*smoothstep(0.,.03,age)*smoothstep(1.,.35,age*pace*(1.+.8*k.x));
    wide = .001+.006*k.y*k.y*k.y;
    vGlow = HOT*mix(9.,2.,min(1.,age*1.5));
#else
    // The air is full of it. It turns slowly, a blow throws it.
    vec3 room = vec3(7.,4.6,7.), drift = vec3(.05,-.03,.04)*uAir.x*(.4+h.w)+vec3(.16,.22,.05)*uAir.z*(h.xyz-.4), at = uEyeAt+uLook[2]*3.6;
    p = at+(fract(h.xyz+(drift-at)/room)-.5)*room;
    vec3 d = normalize(sin(uAir.x*(.25+.5*g.x)+g.yzw*6.283+vec3(0.,1.6,3.1))), e = normalize(cross(d,vec3(.3,.8,.5)));
    float span = .014+.16*g.x*g.x*g.x, c = q-.5;
    p += span*(d*c+e*(c*c*(.6+g.y)+.1*sin(c*8.+g.z*6.)));
    t = normalize(d+e*(2.*c*(.6+g.y)+.8*cos(c*8.+g.z*6.)));
    wide = .0032*(.6+g.w)*(1.-.6*abs(2.*c));
    power = step(h.w*.5+g.x*.5,uAir.w)*.8;
#endif
    vec3 at_ = seen(p), dir = t*uLook;
    float z = max(at_.z,.06);
    vec2 px = .5*uRes/uTan/z, d2 = (dir.xy-at_.xy/z*dir.z)*px, n = vec2(-d2.y,d2.x)/max(length(d2),1e-4);
    wide *= px.y;
    soft = blur(z);
    float all = sqrt(wide*wide+soft*soft), w = .5*all+.8;
#ifdef SPARK
    vLight.a = wide/(2.*w);
    at_.xy += normalize(dir.xy+1e-4)*(q-.5)*2.*w/px.y;
    w *= sqrt(max(0.,1.-(2.*q-1.)*(2.*q-1.))); // a point of light stays round
#else
    vLight.a = wide/(2.*w);
    power *= 1.-pow(abs(2.*q-1.),3.);
    power *= smoothstep(.55,.15,soft/(span*px.y));
#endif
    vec2 lit = fibre(t,normalize(uEyeAt-p));
    vLight = vec4(WHITE*(.2+.6*lit.x*lit.x+lit.y)*exp(-.12*z),vLight.a*power*smoothstep(.25,.7,at_.z));
    vSide = vec3(position.y,clamp(soft/(all+1.),0.,1.),0.);
    vWhere = vec3(0.,at_.z,0.);
    gl_Position = vec4((at_.xy*px+n*position.y*w*step(.001,vLight.a))*2./uRes,0.,1.);
}
