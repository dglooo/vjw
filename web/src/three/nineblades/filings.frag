precision highp float;
in vec2 vUv;
in vec3 vColor;
flat in float vStar;
out vec4 frag;
void main() {
    vec2 a = abs(vUv);
    float ray = exp(-9.*a.x-60.*a.y)+1.3*exp(-60.*a.x-7.*a.y)+.5*exp(-26.*dot(a,a));
    frag = vec4(vStar > .5 ? vColor*3.*ray*smoothstep(1.,.6,max(a.x,a.y)) : vStar < -.5 ? vColor*smoothstep(1.,.1,dot(vUv,vUv)) : vColor*exp(-2.2*vUv.y*vUv.y)*(1.-.45*max(0.,-vUv.x)),0.);
}
