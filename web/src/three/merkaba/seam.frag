in vec2 vAt;
in vec3 vStar;
uniform float uPart, uThin;
out vec4 frag;
void main() {
    float x = vAt.x, y = vAt.y-jag(vStar)*.8, ends = smoothstep(2.35,1.5,abs(x));
    vec4 a = texture(uNoise,vec3(x*.9,vAt.y*.7,uTime*.13)), b = texture(uNoise,vec3(x*3.1,vAt.y*2.4,uTime*.31+.4));
    y += (a.x-.5)*.09+(b.x-.5)*.05;
    float thick = mix(.012+.045*a.y*a.y+uGap*.16,.007,uThin), k = abs(y);
    float spark = pow(max(1.-abs(b.y-.5)*3.4,0.),4.)*exp(-k*13.);
    vec3 c = vec3(.86,.95,1.)*3.4*smoothstep(thick,thick*.35,k)+ICE*1.1*exp(-k*34.)+COBALT*(1.7*exp(-k*11.)+.5*exp(-k*4.6))*smoothstep(.62,.3,abs(vAt.y))+mix(COBALT,ICE,.5)*spark*2.;
    frag = vec4(c*ends*uHot*(1.+.7*uThin),0.);
}
