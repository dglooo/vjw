precision highp float;
uniform sampler2D uBoughs;
uniform vec3 cameraPosition;
in vec3 vP, vN;
in vec2 vUv;
in vec3 vSeed;
in float vDepth, vAir;
out vec4 frag;
void main() {
    float a = min(1.,texture(uBoughs,vUv).r*1.5), eat = noiseAt(vUv*vec2(60.,90.)+vSeed.xy*31.).r;
    // In the air it burns down from its ends.
    float m = eat-.8*smoothstep(.15,2.2,vAir);
    a *= smoothstep(.0,.1,m);
    if (a < .12) discard;
    vec3 v = unit(cameraPosition-vP), n = unit(vN);
    if (dot(n,v) < 0.) n = -n;
    float ember = uHeat*smoothstep(.16,.02,m)*smoothstep(.1,.3,vAir)*exp(-.9*vAir)*step(vSeed.x,.4), T = through(vDepth);
    frag = vec4((uGlow*.012+.35*graphite(n,v,.5))*T,ember*T,1./max(vDepth,.03),a);
}
