uniform float uClock;
in vec2 vUv;
out vec4 color;

void main() {
    vec2 drift=vec2(.28*uClock,.04*uClock);
    float vapor=cloud(vUv*vec2(.0037,.014)+drift);
    vec2 q=(vUv-vec2(488.,114.))/vec2(621.,393.);
    float halo=exp(-dot(q,q));
    vec3 sky=vec3(.004,.113,.409)+vec3(.028,.212,.38)*halo;
    sky+=vec3(.01,.023,.064)*vapor;
    vec3 haze=vec3(.059,.163,.303)*(.56+vapor);
    sky=mix(sky,haze,smoothstep(225.,574.,vUv.y+148.*(vapor-.5)));
    color=vec4(sky,1.);
}
