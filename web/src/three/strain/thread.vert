// НАТЯЖЕНИЕ · one thread as a ribbon that faces the lens. Focus and speed make it wider and thinner in light, never less in all.
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPos, uVel, uRow;
uniform vec4 uTear[MANY];
uniform vec4 uWarm[MANY]; // of a bundle: how many glow, where, how far along, how far it is woven
uniform float uShutter, uDark;
uniform vec3 uWave; // the rope, s since the last blow, time
uniform vec4 uHot; // the place that is about to go, and its light
in vec3 position; // along 0…1, side -1…1
out vec3 vSide; // across, softness, px of the thread
out vec4 vLight; // colour, how much light a px gets
out vec3 vGlow;
out vec3 vWhere; // side of the tear, distance, m along
vec3 node(int i, int row) { return texelFetch(uPos,ivec2(i,row),0).xyz; }
void main() {
    int row = gl_InstanceID;
    vec4 a = texelFetch(uRow,ivec2(0,row),0), b = texelFetch(uRow,ivec2(1,row),0), c = texelFetch(uRow,ivec2(2,row),0);
    int k = int(c.x), cut = int(b.y*float(N-1));
    float s = position.x, x = s*float(N-1);
    int i = int(min(x,float(N-2)));
    float f = x-float(i), side = 0.;
    bool torn = b.z < uTear[k].y;
    int lo = 0, hi = N-1;
    if (torn) {
        side = step(float(cut)+.5,x);
        if (side > .5) lo = cut+1; else hi = cut;
        if (i == cut) f = side;
    }
    vec3 p0 = node(clamp(i-1,lo,hi),row), p1 = node(clamp(i,lo,hi),row), p2 = node(clamp(i+1,lo,hi),row), p3 = node(clamp(i+2,lo,hi),row);
    vec3 p = .5*(2.*p1+f*(p2-p0+f*(2.*p0-5.*p1+4.*p2-p3+f*(3.*p1-p0-3.*p2+p3)))), t = mix(p2-p0,p3-p1,f);
    t /= max(length(t),1e-5);
    vec4 move = mix(texelFetch(uVel,ivec2(clamp(i,lo,hi),row),0),texelFetch(uVel,ivec2(clamp(i+1,lo,hi),row),0),f);
    // The blow runs down the rope into the fire. Its waves get shorter on the way, and a long exposure makes them bars of light.
    float bar = 0., sung = 0., tip = 1.;
    if (k == int(uWave.x)) {
        float c = (s-.2-.8*uWave.y)/.3, turn_ = 6.283*(7.*s+6.*s*s*s)+.8*sin(a.y)-15.*uWave.z;
        sung = exp(-c*c)*exp(-1.6*uWave.y)*smoothstep(0.,.1,s)*smoothstep(1.,.85,s);
        bar = .5+.5*sin(turn_);
        tip = smoothstep(1.,.86,s);
        p.y += .075*sung*cos(turn_)*(1.-.6*s);
    }
    vec3 at = seen(p), dir = t*uLook, go = move.xyz*uLook;
    float z = max(at.z,.06);
    vec2 px = .5*uRes/uTan/z, d = (dir.xy-at.xy/z*dir.z)*px, n = vec2(-d.y,d.x)/max(length(d),1e-4);
    float wide = c.z*px.y, soft = blur(z), run = min(abs(dot((go.xy-at.xy/z*go.z)*px,n))*uShutter+.034*sung*px.y,.03*uRes.y);
    float all = sqrt(wide*wide+soft*soft+run*run), h = .5*all+.85;
    vec3 v = normalize(uEyeAt-p);
    vec2 lit = fibre(t,v);
    // The side of the bundle that looks away from the light is dark: that makes the body of it.
    vec3 axis = mix(uRing[int(a.x)].xyz,uRing[int(a.z)].xyz,s), out_ = p-axis;
    float body = mix(.66,1.,smoothstep(-.75,.85,dot(out_/max(length(out_),1e-3),KEY)));
    float own = .2+1.5*pow(fract(b.w*7.13),2.2), far = exp(-.105*uDark*max(z-4.,0.))*smoothstep(.1,.5,at.z);
    float loaded = clamp((move.w-.07)*9.,-.4,1.2);
    vec3 col = WHITE*own*far*body*(.2+1.05*lit.x*lit.x+1.5*lit.y*(1.+loaded));
    col *= mix(1.,.3+2.5*bar*bar,sung);
    // Under too much load it glows from the middle of the wound outwards.
    vec4 warm = uWarm[k];
    float on = smoothstep(0.,.12,warm.x*1.12-c.y), e = (s-warm.y)/warm.z, near = on*exp(-e*e), ember = fract(b.w*3.7), heat = near*(.3+.7*ember*ember);
    col *= 1.-.8*near;
    vGlow = HOT*heat*(.5+1.9*heat*heat)*far;
    vec3 there = p-uHot.xyz;
    vGlow += HOT*uHot.w*own*(.2+lit.x)/(1.+9.*dot(there,there));
    float weave = clamp((warm.w*1.3-.7*b.z-.3*fract(b.w*5.3))/.3,0.,1.), woven = smoothstep(weave+.002,weave-.012,s);
    if (weave < .999) vGlow += WHITE*.5*exp(-abs(s-weave)*60.);
    float end = torn ? smoothstep(-.2,2.2,abs(x-float(cut)-.5)) : 1.;
    vSide = vec3(position.y,clamp((soft+run)/(all+1.),0.,1.),wide);
    vLight = vec4(col,wide/(2.*h)*woven*tip*mix(.45,1.,end)*smoothstep(.08,.4,at.z));
    vWhere = vec3(side,at.z,s*b.x);
    gl_Position = vec4((at.xy*px+n*position.y*h*step(.001,vLight.a))*2./uRes,0.,1.);
}
