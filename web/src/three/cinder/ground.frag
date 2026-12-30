// Ash on the ground, and what still burns in it.
precision highp float;
uniform vec3 cameraPosition;
uniform mat4 uUnproject, viewMatrix;
uniform vec2 uRes;
uniform float uCoals;
uniform vec4 uStand;
out vec4 frag;
void main() {
    vec4 q = uUnproject*vec4(gl_FragCoord.xy/uRes*2.-1.,1.,1.);
    vec3 d = normalize(q.xyz/q.w-cameraPosition);
    if (d.y > -.002) { frag = vec4(0.,0.,.0025,1.); return; }
    float s = -cameraPosition.y/d.y, z = s*-(viewMatrix*vec4(d,0.)).z, near = smoothstep(.06,.01,z*.0012);
    vec2 p = (cameraPosition+d*s).xz;
    vec4 wide = noiseAt(p*.23+5.), big = noiseAt(p*1.1+wide.rg*2.), mid = noiseAt(p*5.3+big.gb*2.), fine = noiseAt(p*29.+mid.rg*2.);
    vec3 n = unit(vec3(1.1*(big.r-.5)+.9*(mid.g-.5)+.8*near*(fine.r-.5),1.,1.1*(big.b-.5)+.9*(mid.b-.5)+.8*near*(fine.g-.5)));
    float ash = smoothstep(.42,.7,.55*wide.b+.45*big.g+.25*(mid.r-.5)), graze = max(0.,dot(n,unit(uKey+vec3(0.,.35,0.))));
    float light = uGlow*(.008+.03*mid.r+ash*(.05+.16*graze)*(.4+.9*fine.g));
    // Who stands there keeps the light from the ground.
    vec2 foot = (p-uStand.xy)/(uStand.z*vec2(.62,.42));
    light *= 1.-.85*exp(-dot(foot,foot));
    // Coals lie in heaps, and each heap is a crowd of single coals.
    float heap = smoothstep(.6,.8,.5*noiseAt(p*.8+17.).g+.3*big.a+.2*mid.g), coal = smoothstep(.5,.8,.6*mid.b+.4*fine.r)*(.3+fine.b);
    float ember = uCoals*uHeat*heap*(3.4*coal*coal+.05)*(.75+.5*noiseAt(p*1.7+.09*uCrawl).r), T = through(z);
    frag = vec4(light*(1.-.6*heap)*T,ember*T,1./max(z,.03),1.);
}
