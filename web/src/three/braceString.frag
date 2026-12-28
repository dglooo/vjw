precision highp float;
in vec2 vCoord;
flat in float vWidth, vPin, vGold;
out vec4 colour;

void main() {
    float d = length(vCoord);
    float core = clamp(min(vWidth - d, 2.*vWidth - .5) + .5, 0., 1.);
    vec3 gold = vec3(1.19,.98,.022);
    float halo = .13 * exp2(-1.44 * max(0.,d-vWidth)) * min(1.,vWidth);
    if (vPin > .5) {
        vec2 p = vCoord / max(.01, vWidth);
        float rim = smoothstep(.57,.82,length(p));
        float light = 1.-smoothstep(.15,.62,length(p - vec2(-.23,.29)));
        gold = mix(vec3(.62,.33,.009),gold,rim) + light * vec3(.99,.83,.27);
    } else {
        gold *= .85 + .18 * vGold;
    }
    colour = vec4(gold, core + (1.-core)*halo);
}
