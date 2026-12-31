in vec2 vAt;
in vec3 vStar;
uniform float uThin, uPart;
out vec4 frag;
void main() {
    float x = vAt.x, y = vAt.y, ends = smoothstep(2.35,1.5,abs(x));
    vec4 a = texture(uNoise,vec3(x*.9,vAt.y*.7,uTime*.13)), b = texture(uNoise,vec3(x*3.1,vAt.y*2.4,uTime*.31+.4));
    y += (a.x-.5)*.09+(b.x-.5)*.05;
    float thick = mix(.012+.075*a.y*a.y+uGap*.5,.011,uThin), k = abs(y);
    float spark = pow(max(1.-abs(b.y-.5)*3.4,0.),4.)*exp(-k*13.);
    vec3 c = vec3(.82,.94,1.)*3.4*smoothstep(thick,thick*.3,k)+ICE*.8*exp(-k*40.)+COBALT*(1.3*exp(-k*13.)+.3*exp(-k*5.))*smoothstep(.62,.3,abs(vAt.y))+mix(COBALT,ICE,.5)*spark*2.;
    frag = vec4(c*ends*uHot*(1.+.7*uThin)/(1.+1.6*uPart),1.);
}
