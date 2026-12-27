precision highp float;
uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform float uSheen;
in vec3 vLocal, vNormal;
flat in vec4 vCell, vGaps;
flat in float vShaft;
out vec4 colour;

const vec3 acid = vec3(.93,1.21,.016);
float sq(float x) { return x*x; }

vec3 shaft(vec3 n, vec2 seed) {
    float y = -.137-vLocal.y;
    float edge = dot(vLocal.xz,vec2(-n.z,n.x));
    vec2 p = vec2(edge,y);
    float grain = texture(uNoise, p*vec2(1.76,.039)+seed).r;
    float streak = texture(uNoise, p*vec2(.34,.009)+seed).g;
    vec4 side = vec4(n.x,-n.x,n.z,-n.z);
    float base = vLocal.y-dot(max(side,0.),vGaps);
    // Recessed under the lip. Most light escapes along the corners.
    float exposure = (.29+.71*smoothstep(0.,.23,y)) * (.45+.55*smoothstep(-.04,.18,base));
    float glow = .63 + .68*smoothstep(.04,.42,abs(edge));
    glow *= smoothstep(.69,2.63,vCell.y) * exp2(-1.87*y*y);
    return vec3(.031,.036,.021) + acid * exposure * glow * (.65+.32*grain+.35*streak);
}

vec3 cap(vec3 n, vec3 eye, vec2 seed) {
    vec2 uv = vLocal.xz;
    vec4 dist = .5 - vec4(uv.x,-uv.x,uv.y,-uv.y);
    vec4 occlusion = exp2(-6.8*dist) * smoothstep(.012,.52,vGaps);
    vec4 light = occlusion * smoothstep(.63,2.56,vCell.y+vGaps);
    float shadow = max(.14,1.-.76*dot(occlusion,vec4(1.)));
    float spill = dot(light,vec4(.44,1.,.56,1.));

    vec2 grainUV = uv + vec2(.11*uv.y,-.18*uv.x);
    float fine = texture(uNoise,grainUV*1.6+seed).g;
    float motes = texture(uNoise,grainUV*.084+seed).b;
    float brush = texture(uNoise,grainUV*vec2(1.24,.043)+seed).r;
    float wear = smoothstep(.73,.92,brush) * (.26+motes);
    float rough = .64 + .31*fine + .21*motes + .19*brush + .52*wear;
    vec3 reflected = reflect(-eye,n);
    vec3 key = normalize(vec3(-.23+.18*sin(uSheen),.32,-1.));
    float spec = max(0.,dot(reflected,key));
    float sky = .118+.19*pow(spec,19.)+.08*pow(spec,78.);
    float sheen = sky * max(0.,n.y) * shadow;
    // Grazing reflections along the rolled edges and nicked corners of each cap.
    float bevel = sq(4.*abs(n.y)*(1.-abs(n.y)));
    float strip = .33 + .49*abs(n.z) + .27*pow(max(0.,dot(n,eye)),6.);
    float glint = bevel*strip*(.59+.41*shadow);
    float steel = .035 + sheen + glint;
    float bounce = spill * (.07 + .39*max(0.,n.y)) * (.53+.9*brush);
    return rough * (steel*vec3(1.,.99,.97) + bounce*acid);
}

void main() {
    vec3 n = normalize(vNormal);
    vec3 toEye = cameraPosition-vCell.xyz-vLocal;
    vec2 seed = fract(vCell.w*vec2(.0371,.0719));
    vec3 c = vShaft > .5 ? shaft(n,seed) : cap(n,normalize(toEye),seed);
    float distanceFade = 1.-smoothstep(7.,30.,length(toEye));
    float trough = .16+.84*smoothstep(.2,2.62,vCell.y);
    colour = vec4(c*distanceFade*trough,1.);
}
