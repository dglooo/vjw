precision highp float;
uniform sampler2D uNoise;
in vec2 vLocal;
flat in vec2 vAxis;
flat in float vRadius, vSeed, vWire;
out vec4 colour;

void main() {
    if (vWire > .5) {
        float crimp = 1. - smoothstep(1.087, 1.104, vLocal.y);
        float halfWidth = .43 + vRadius * (.0066 + .016 * crimp);
        float cover = clamp(halfWidth + .5 - abs(vLocal.x), 0., 1.);
        float edge = smoothstep(.52, 1., vLocal.x / halfWidth);
        colour = vec4(vec3(.025 + (.074 + .21 * crimp) * edge), cover);
        return;
    }

    float dist = length(vLocal);
    float radius = min(1., dist);
    float depth = sqrt(1. - radius * radius);
    vec3 n = vec3(vLocal / max(1., dist), depth);
    float inset = (1. - dist) * vRadius;
    float cover = clamp(inset + .5, 0., 1.);

    // Fine turning marks run in latitudes, following the ferrule as the ball swings.
    vec2 across = vec2(vAxis.y, -vAxis.x);
    vec2 brush = vec2(dot(across,n.xy), dot(vAxis,n.xy) + .41 * depth);
    float grain = texture(uNoise, brush * vec2(.062, 2.73) + vSeed).r;
    float marks = texture(uNoise, brush * vec2(.039, .91) + vSeed).g;
    float finish = .38 + .88 * grain + .36 * marks;
    float key = max(0., dot(n, normalize(vec3(.62,.64,.48))));
    float shine = .096 * pow(key, 9.) + .126 * pow(key, 48.);
    float sky = max(0., n.y) * (.025 + .12 * pow(radius, 7.));
    vec3 carbon = vec3(.028,.023,.024) + vec3(.98,.96,1.) * (shine + sky) * finish;

    float top = dot(n.xy, vec2(.6,.8));
    float arc = smoothstep(.69,.99,top);
    float band = abs(inset - (.016 * vRadius + .52));
    float width = .008 * vRadius + .52;
    float strip = 1. - smoothstep(width - .54, width + .54, band);
    carbon += vec3(1.,.99,1.) * arc * (strip + .15 * exp2(-.058 * abs(inset)));
    float bounce = smoothstep(-.28,.91,dot(n.xy,vec2(.56,-.83)));
    float rim = .18 * pow(radius, 11.) + .44 * exp2(-.81 * abs(inset));
    carbon += vec3(1.,.258,.027) * (bounce * rim * finish);
    colour = vec4(carbon, cover);
}
