uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform vec3 uPush, uFocus;
uniform float uForce, uAway, uKnock, uKicks[4], uTick, uFlutter;

// A crumb far out of focus would be a round dot. There are none in this wood.
float shaped(vec3 p, float size) {
    float z = max(.05,-(viewMatrix*vec4(p,1.)).z), blur = min(uFocus.z,uFocus.y*abs(1.-uFocus.x/z));
    return smoothstep(.7,1.5,.25*size*projectionMatrix[1][1]*uRes.y/(z*max(blur,.5)));
}
float idle(vec4 h) { return fract(h.x*7.13+h.z*3.1+.055*uAge); }
// Seconds in the air: after a blow, and on the slow round every flake makes in the quiet wood.
float aloft(vec3 rest, vec4 h, float seed) {
    return max(0.,blown(rest,seed)-.08*h.w*h.w)+max(0.,idle(h)-1.+uAway)/.055;
}
// A flake that has gone for good is dust. The change happens far from home, or slowly in its seat.
float whole(vec4 h) {
    float i = idle(h);
    return mix(1.,smoothstep(0.,.03,i)*smoothstep(1.,1.-.35*uAway,i),smoothstep(0.,.05,uAway));
}
// The blow throws it, the air takes the speed, then it sinks and sways. Most of it stays close: the shape of the tree
// hangs on for a while where the tree was.
vec3 fly(vec3 rest, vec3 n, vec4 h, float t) {
    float k = 2.4+3.*h.x, run = (1.-exp(-k*t))/k, a = (1.7+2.3*h.w)*t+6.28*h.z, s = 1.-exp(-1.2*t), far = h.y*h.y*h.y;
    vec3 v = n*(.35+4.2*far)+uPush*(.12+1.5*h.z*h.z*h.z)+vec3(0.,2.*h.w*h.w-.25,0.)+vec3(-n.z,0.,n.x)*(h.x-.5)*(.5+2.4*far);
    vec3 p = rest+uForce*v*run+s*(.05+.3*far)*vec3(sin(a),.35*cos(2.*a),cos(.83*a+h.x*6.));
    p.y -= (.3+1.5*far)*(t-run);
    p.y = max(p.y,min(rest.y,.012+.03*h.w));
    return p;
}
mat3 spin(vec3 u, float a) {
    float c = cos(a), s = sin(a), d = 1.-c;
    return mat3(c+u.x*u.x*d,u.y*u.x*d+u.z*s,u.z*u.x*d-u.y*s,u.x*u.y*d-u.z*s,c+u.y*u.y*d,u.z*u.y*d+u.x*s,u.x*u.z*d+u.y*s,u.y*u.z*d-u.x*s,c+u.z*u.z*d);
}
mat3 tumble(vec4 h, float t) {
    float s = 1.-exp(-1.3*t);
    return spin(unit(h.yzw-.47),s*((h.y < .5 ? 1. : -1.)*(1.6+6.*h.x)+.5*sin((1.7+2.3*h.w)*t+6.28*h.z)));
}
// Every kick lifts the bark a little and lets it drop.
float knock(vec4 h) {
    float s = 0.;
    for (int i=0; i<4; i++) { float a = max(0.,uKicks[i]-.05*h.z); s += (1.-exp(-70.*a))*exp(-9.*a); }
    return uKnock*s*(.25+h.y);
}
