precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
in vec3 vP, vN;
in vec2 vBark;
in float vRoot;
out vec4 frag;

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}

void main() {
    vec3 eye = cameraPosition - vP;
    float d = length(eye);
    vec3 n = normalize(vN);
    vec2 p = vBark * vec2(21.,6.);
    vec4 knot = noiseAt(p*.34);
    vec4 ridge = noiseAt(p + 3.*knot.rg);
    vec4 crumb = noiseAt(3.4*p + 3.12*ridge.ra);
    vec4 fleck = noiseAt(8.2*p + 5.*crumb.ga);
    float wood = .33*knot.b + .28*ridge.a + .24*crumb.r + .15*fleck.b;
    vec3 rough = .24*(ridge.gba-.5) + .36*(crumb.rgb-.5) + .31*(fleck.rgb-.5);
    vec3 normal = normalize(n+rough);
    vec3 light = normalize(vec3(-vP.x*.4, 4.6, -5.2));
    vec3 v = eye / max(.01,d);
    float lit = max(0.,dot(normal,light));
    float rim = pow(1.-clamp(abs(dot(normal,v)),0.,1.),3.);
    float sheen = max(0.,dot(normal,normalize(light+v)));
    float wet = smoothstep(.34,.76,wood) * (.34+.66*fleck.g);
    float silver = (lit*.24 + rim*.22 + 1.32*pow(sheen,26.))*wet;
    // Water clings to the ends and the ridges of the torn bark.
    float glints = (.055*ridge.a*ridge.a + .39*wet*(.13+rim))*(.41+.59*crumb.r);
    float ground = 1.-smoothstep(.0,.38,vP.y);
    float value = .007 + .017*wood + (1.-.62*ground)*silver + (.41+.77*vRoot)*glints;

    // Store reflected light, atmospheric transmittance and range separately.
    // The same three channels feed the water and the direct view.
    float z = max(0.,mix(-vP.z,d,.29)-4.13);
    float fog = z*sqrt(.04*z)*(.048 + .014*exp(-.36*max(0.,vP.y)));
    float transmission = exp2(-fog*(1.-.42*vRoot) - .048*vRoot);
    frag = vec4(value*transmission, transmission, d, 1.);
}
