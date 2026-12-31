// ДЕВЯТЬ ЛЕЗВИЙ · copper filings on ballistic paths: a veil that never stops at one tip, and a handful from another tip on every blow.
precision highp float;
uniform mat4 uClip;
uniform vec4 uTip[HANDS+1]; // place, seconds since the blow
uniform vec4 uThrow[HANDS+1]; // direction, force, how wide the start is
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uStar; // the point in the middle, how bright
in vec3 position;
out vec2 vUv;
out vec3 vColor;
flat out float vStar;
vec4 rand(float n) { vec4 p = fract(vec4(n)*vec4(.1031,.1030,.0973,.1099)); p += dot(p,p.wzxy+33.33); return fract((p.xxyz+p.yzzw)*p.zywx); }
void main() {
    int hand = gl_InstanceID < VEIL ? 0 : 1+(gl_InstanceID-VEIL)/BURST;
    vec4 tip = uTip[hand], push = uThrow[hand], r = rand(float(gl_InstanceID)+.5), q;
    float life = hand == 0 ? 1.5+1.3*r.x : 1.1+1.2*r.x, turn = uTime/life+r.y, age = hand == 0 ? fract(turn)*life : tip.w-.2*r.y*r.y;
    q = rand(float(gl_InstanceID)*1.7+(hand == 0 ? floor(turn)*7.31 : push.z*91.7)+3.5);
    float a = 6.2832*q.x, spread = q.y*q.y, wind = hand == 0 ? 1.25 : .3;
    vec3 v = vec3(push.x,0.,push.y)*(.35+1.35*q.z)+vec3(cos(a),0.,sin(a))*spread*(hand == 0 ? .5 : .85), g = vec3(wind,-3.4,.12);
    v.y = (hand == 0 ? 1.5+2.6*q.w*q.z : 1.1+2.7*q.w*q.w)*(hand == 0 ? 1. : abs(push.z));
    vec3 start = tip.xyz+vec3(cos(a*3.),0.,sin(a*3.))*sqrt(q.y)*push.w;
    if (push.w > 1.) v = (vec3(cos(a*3.),0.,sin(a*3.))*(1.4+3.4*q.z)+vec3(0.,1.5+4.*q.w*r.z*push.z,0.))*min(1.,1.6*push.z);
    vec3 swirl = .16*age*vec3(sin(3.*age+9.*r.z),.4*sin(4.*age+7.*r.w),cos(2.6*age+8.*r.x));
    vec3 p = start+v*age+.5*g*age*age+swirl, speed = v+g*age;
    bool clod = push.w > 1. && r.w > (push.z < .7 ? .06 : .35); // the drop throws ash as well
    vec4 head = uClip*vec4(p,1.), tail = uClip*vec4(p-speed*.026*(.5+r.w),1.);
    bool dead = age < 0. || age > life || p.y < -.05 && hand == 0 || push.z == 0. || head.w < .2 || tail.w < .2;
    vec2 h = head.xy/head.w, d = (h-tail.xy/tail.w)*uRes*.5;
    float l = max(length(d),.01), wide = max(1.,uRes.y/1080.*(.9+1.1*r.z*r.z*r.z)*min(3.,7./head.w)*(clod ? 1.5+3.5*r.x*r.x*r.x : 1.));
    vec2 along = d/l, side = vec2(-along.y,along.x);
    vec2 at = h*uRes*.5+along*(position.x*.5-.5)*max(l,wide)+side*position.y*wide+along*position.x*wide*.5;
    gl_Position = dead ? vec4(2.,2.,2.,1.) : vec4(at/uRes*2.*head.w,head.z,head.w);
    vUv = position.xy;
    float hot = exp(-1.25*age)*(.5+.9*r.w), fade = smoothstep(life,life*.6,age);
    vColor = mix(vec3(.75,.17,.035),vec3(1.,.43,.13),hot)*(.4+1.5*hot*hot+1.4*step(.95,r.z))*fade*smoothstep(-.02,.2,age);
    if (clod) vColor = vec3(.2,.115,.07)*(.25+.9*r.x*r.z)*fade;
    vStar = gl_InstanceID == 0 ? 1. : clod ? -1. : 0.;
    if (vStar > .5) { // the point in the middle keeps its glint through everything
        head = uClip*vec4(uStar.xyz,1.);
        vec2 size = .2*uStar.w*vec2(uRes.y/uRes.x,1.)*min(1.4,8./head.w);
        gl_Position = head+vec4(position.xy*size*head.w,-.02*head.w,0.);
        vColor = vec3(1.,.45,.12);
    }
}
