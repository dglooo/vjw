precision highp float;
uniform sampler2D uNoise;
in vec2 vUv, vSteel;
in vec3 vEye;
flat in vec3 vNormal;
flat in vec4 vFace;
out vec4 colour;

void main() {
    vec3 eye = normalize(vEye);
    vec3 n = vNormal * (dot(eye,vNormal) < 0. ? -1. : 1.);
    vec3 key = normalize(vec3(-.61,.78,.26));
    float light = .5+.5*dot(key,n);
    float gloss = pow(max(0.,dot(n,normalize(eye+key))),18.);
    vec2 p = vSteel;
    vec3 grain = texture(uNoise,p*.31).rgb;
    vec3 pit = texture(uNoise,p*.045).rgb;
    vec2 scratch = vec2(p.x+.23*p.y,p.y-.15*p.x);
    float cut = texture(uNoise,scratch*vec2(.39,.017)).r;
    float scuff = texture(uNoise,(p.yx+vec2(.68,-.24)*p)*vec2(.58,.021)).g;
    float etch = smoothstep(.77,.956,max(cut,scuff)) * (.23+.77*pit.b);
    float rough = .72+.28*grain.r+.24*pit.r+.11*(cut-.5)+.24*etch;
    vec2 scale = max(fwidth(vUv),vec2(.00001));
    vec2 ridge = mix(1.-vUv,vUv,vFace.xy);
    vec2 bevel = exp2(-1.9*ridge/scale);
    vec2 groove = exp2(-1.08*(1.-ridge)/scale);
    float edge = max(bevel.x,bevel.y);
    float enamel;

    if (vFace.w < .5) {
        // The deep side walls lose the strip light to the next overhanging fold.
        float table = .36+.28*vFace.x+.09*vFace.y+.18*light;
        float wall = (.104+.91*vFace.y) * (.61+.48*vFace.x+.28*light);
        float occlusion = (.58+.42*(1.-ridge.x))*(.66+.43*(1.-ridge.y));
        wall = wall*occlusion+.045+.22*exp2(-7.*ridge.y);
        enamel = mix(table,wall,vFace.z);
        enamel *= 1.-.62*max(groove.x,groove.y);
        edge *= .32+.45*vFace.y+.31*vFace.z;
    } else if (vFace.w < 1.5) {
        enamel = .16+.73*vFace.x+.17*light+.16*vFace.y;
        edge = max(edge,exp2(-1.8*vUv.y/scale.y));
    } else if (vFace.w < 2.5) {
        enamel = .29+.35*vFace.x+.52*light;
        edge *= .39;
    } else {
        enamel = .044+.17*vUv.x+.08*light;
        edge = exp2(-1.36*(1.-vUv.x)/scale.x);
    }

    enamel = enamel*rough + gloss*.31;
    vec3 red = vec3(1.,.023,.051)*enamel;
    red += vec3(.26,.21,.17)*max(0.,enamel-.85);
    red += vec3(.62,.41,.37)*(etch*.35+gloss*.19)*enamel;
    red += edge*(.54+.81*grain.g+.37*pit.g)*vec3(1.06,.37,.27);
    if (vFace.w > 2.5) {
        red += vec3(2.04,.76,.092)*exp2(-.55*(1.-vUv.x)/scale.x);
    }
    colour = vec4(red,1.);
}
