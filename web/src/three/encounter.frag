// ВСТРЕЧНЫЕ · encounter
precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform float uOpen, uEncounter;
in vec3 vP, vN, vLocal;
in vec2 vSurface;
out vec4 frag;

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}

void main() {
    vec3 toEye = cameraPosition - vP;
    float d = max(.1,toEye.z);
    vec3 eye = normalize(toEye);
    vec3 n = normalize(vN);
    float edge = 1.-clamp(abs(dot(n,eye)),0.,1.);
    float kind = vSurface.x;
    float x = .5+vP.x/(1.6*d);
    float glow = exp2(-16.*(x-uEncounter)*(x-uEncounter));
    float side = uEncounter-x;
    vec3 beam = normalize(vec3(2.4*side,.23,-1.));
    float value;
    if (kind > 3.5) {
        // Narrow grazing light in the turned face. Leave the eye sockets in shadow.
        vec3 key = normalize(vec3(-1.+.73*side,.39,.12+.36*uOpen));
        float cheek = max(0.,dot(key,n));
        float hair = 1.-.86*vSurface.y;
        float eyeLine = smoothstep(.005,.022,abs(vLocal.y-.126));
        float glint = pow(max(.0,dot(n,normalize(eye+key))),19.);
        float wet = hair*(.36+.64*eyeLine)*(.275*cheek*cheek + .42*glint);
        value = .011 + wet*(.09 + .98*uOpen) + pow(edge,3.)*(.064+.21*glow);
    } else if (kind > 2.5) {
        float grain = noiseAt(vLocal.xy*vec2(74.,16.)).g;
        float lip = max(0.,dot(beam,n));
        value = .011 + grain*.008 + (.032+.087*glow)*(lip + pow(edge,3.))*(.3+grain);
    } else if (abs(kind-1.) < .5) {
        vec2 p = vP.xz*vec2(4.1,23.);
        vec4 ridge = noiseAt(p);
        vec4 bark = noiseAt(3.45*p + 2.8*ridge.rg);
        vec4 grain = noiseAt(10.8*p + 1.56*bark.ba);
        float h = dot(vec3(ridge.a,bark.b,grain.g),vec3(.33,.33,.34));
        float wet = smoothstep(.48,.801,h);
        float wash = (.49+.71*glow)*(.32+.68*ridge.g);
        float grit = .075*h + 1.23*wet*wet + .91*smoothstep(.74,.95,grain.r)*wet;
        value = .009 + vSurface.y * wash * grit;
    } else {
        vec2 p = (vP.xy+vec2(.71,.13)*vP.z)*vec2(36.,9.);
        vec4 split = noiseAt(p*.41);
        vec4 shard = noiseAt(p+split.bg*1.75);
        vec4 grain = noiseAt(p*vec2(3.66,5.52)+shard.gr*2.63);
        vec4 speck = noiseAt(p*vec2(11.,17.)+grain.ar*3.);
        float sap = .23*split.a + .28*shard.r + .27*grain.b + .22*speck.g;
        float wet = smoothstep(.49,.79,sap);
        vec3 rough = normalize(n + .56*(grain.rgb-.5) + .37*(speck.bgr-.5));
        float lip = max(0.,dot(beam,rough));
        float sheen = pow(max(0.,dot(rough,normalize(beam+eye))),31.);
        float crown = edge*edge*(.19+.81*lip);
        float grainLight = (.032*shard.a + .13*wet*wet)*(.17+.83*speck.b);
        float reflected = (2.2*sheen + crown*1.55)*wet*wet;
        if (kind > 1.5) {
            float cut = smoothstep(.55,.83,sap);
            float leaf = (.083+.29*abs(rough.y))*smoothstep(.35,.73,sap);
            value = .013 + leaf + (1.68*cut + reflected)*(.51+.61*glow);
            if (kind > 2.1) value *= 1.83;
        } else {
            float nearBark = 1.-smoothstep(1.96,3.82,d);
            float rim = smoothstep(.24,.94,edge+.25*(grain.b-.5));
            float dew = (1.41 + 2.5*nearBark)*wet*wet*rim*(.28+.72*lip);
            value = .009 + (.45 + glow)*(grainLight + reflected)*(1.-.5*smoothstep(2.,7.,vP.y)) + dew;
        }
    }
    // The air pass uses the surface transmission to stop the shaft at real occluders.
    float z = max(0., d-4.6);
    float tau = .0044*z*sqrt(z);
    if (kind > 2.5) tau *= .8;
    if (abs(kind-1.) < .5) tau *= .31;
    // The last stand is behind the band of lit rain, even at the far end of the hill.
    if (kind < .5) tau += .94*smoothstep(10.6,18.8,d) + .034*max(0.,d-13.);
    float transmission = exp(-tau);
    float lens = abs(kind-2.) < .5 ? max(2.31,d) : d;
    frag = vec4(value*transmission, transmission, lens, 1.);
}
