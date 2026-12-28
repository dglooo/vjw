precision highp float;
uniform sampler2D uNoise;
in vec2 vUv, vSteel;
in vec3 vEye;
flat in vec3 vNormal;
flat in vec2 vStrip;
flat in float vSide;
out vec4 colour;

void main() {
    vec2 p = vSteel;
    vec3 noise = texture(uNoise, p * .0027).rgb;
    vec3 grain = texture(uNoise, p * vec2(.00031,.0039)).rgb;
    vec2 cut = vec2(p.x, p.y + .17 * p.x);
    float scratch = texture(uNoise, cut * vec2(.00043,.0031)).b;
    float etch = smoothstep(.75,.94,max(scratch, grain.b));
    float rough = .47 + .34 * noise.g + .61 * grain.r + .14 * scratch + .6 * etch;
    vec3 n = vNormal;
    vec3 eye = normalize(vEye);
    float key = dot(reflect(-eye,n), normalize(vec3(-.38,.49,.72)));
    float location = vUv.x + .5 - vStrip.x + .084 * key + .029 * vUv.y;
    float gleam = exp2(-148. * location * location) + .37 * exp2(-28. * location * location);
    float bounce = .13 * exp2(-96. * pow(abs(vUv.x - .46),2.));
    float sky = .58 + .23 * n.y + .25 * max(n.z,0.);
    float reflection = vStrip.y * gleam + bounce;
    float metal = (.087 + .71 * reflection) * sky * rough;
    float accent = mix(1., .23, vSide);
    vec3 steel = vec3(.76,.81,.96) * (metal * accent + .017 + .027 * etch);
    steel += vec3(.073,.048,.002) * (vSide * max(.0,-n.y) * grain.g);

    vec2 pixels = (.5 - abs(vUv)) / max(fwidth(vUv), vec2(.000001));
    float bevel = min(pixels.x, pixels.y);
    float edge = .14 + .53 * smoothstep(-.24,.44, vUv.y) + .33 * vStrip.y;
    steel += vec3(.82,.88,1.) * edge * rough * (exp2(-1.12 * bevel) + .061 * exp2(-.17 * bevel));
    colour = vec4(steel,1.);
}
