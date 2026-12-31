in vec2 vAt;
in vec3 vStar;
uniform float uThin;
out vec4 frag;
void main() {
    float x = vAt.x, y = vAt.y, ends = smoothstep(2.35,1.5,abs(x));
    vec4 a = texture(uNoise,vec3(x*.9,vAt.y*.7,uTime*.13)), b = texture(uNoise,vec3(x*3.1,vAt.y*2.4,uTime*.31+.4));
    y += (a.x-.5)*.09+(b.x-.5)*.05;
    float thick = mix(.006+.075*a.y*a.y*b.z+uGap*.3,.012,uThin)*smoothstep(2.35,.6,abs(x)), k = abs(y)*(1.+1.3*uThin);
    float spark = pow(max(1.-abs(b.y-.5)*3.2,0.),5.)*exp(-k*9.)*smoothstep(.35,.7,a.w);
    vec3 c = vec3(.82,.94,1.)*3.4*smoothstep(thick,thick*.3,k)+ICE*.6*exp(-k*52.)+COBALT*(1.2*exp(-k*16.)+.26*exp(-k*5.))*smoothstep(.62,.3,abs(vAt.y))+mix(COBALT,ICE,.5)*spark*3.2;
    frag = vec4(sane(c)*ends*uHot*(1.+.7*uThin)/(1.+1.6*uPart),1.);
}
