precision highp float;
in vec3 vEye;
in vec2 vCut;
flat in vec3 vNormal;
flat in vec4 vFace;
out vec4 colour;

void main() {
    float pink = vFace.x, polish = vFace.y, tip = vFace.w;
    float lit = abs(vFace.z - (1. - tip));
    float span = vCut.x + vCut.y;
    float lane = vCut.x / max(span, .00001);
    vec3 bary = vec3(vCut, 1. - span);
    vec3 bevel = exp2(-1.63 * max(bary, vec3(0.)) / max(fwidth(bary), vec3(.00001)));
    vec3 eye = normalize(vEye);
    vec3 ray = reflect(-eye, vNormal);
    float grazing = 1. - clamp(dot(vNormal, eye), 0., 1.);
    float sky = clamp(.63 + .44 * ray.y + .23 * ray.z, .1, 1.);
    float occlusion = clamp(1.51 - .00047 * vEye.z, .48, 1.);

    // The long softbox follows the grind. A shorter, angled card cuts across the opposite facet.
    float offset = lane - .195 - dot(ray, vec3(.107, .063, .078)) + .042 * span;
    float strip = 1. - smoothstep(.079, .144, abs(offset));
    float falloff = exp2(-4.7 * offset * offset);
    float card = .85 * span + .39 * lane + dot(ray, vec3(.31, .23, -.095));
    float panel = smoothstep(.83, .846, card) * (1. - smoothstep(.86, 1.24, card));
    float face = .044 + .047 * sky + .48 * falloff + .62 * strip;
    float back = .012 + .021 * sky + .04 * grazing + panel * (.094 + .43 * sky);
    float shine = mix(back, face, lit) * mix(.57, 1., tip) * polish;
    shine += max(0., polish - 1.) * (.39 + .51 * sky);
    float edge = bevel.x * (.67 + .48 * sky) + bevel.y * (.32 + .41 * sky) + bevel.z * .36;
    vec3 silver = vec3(1., .971, .998);
    vec3 fuchsia = vec3(1.13, .003, .516);
    vec3 nickel = silver * shine + vec3(.011, .006, .011);
    // Narrow reflections of the fuchsia undersides carry through to the outer knife edges.
    float lip = exp2(-42. * abs(lane - .938 + .027 * ray.z));
    float mirror = lane - .75 + .18 * ray.y + .21 * (1. - span);
    float glint = exp2(-71. * abs(mirror)) * span * (.39 + .58 * sky);
    float bounce = (.015 + .95 * lip + .38 * bevel.y) * (1. - .74 * lit) * (.5 + .65 * span);
    nickel += glint * mix(fuchsia, silver, lit) * (.31 + .63 * grazing);
    nickel += fuchsia * bounce;
    vec3 enamel = fuchsia * mix(.19 + .36 * panel, 1.02 + .26 * sky, lit);
    enamel += vec3(.25, .065, .154) * strip * lit;
    vec3 blade = mix(nickel, enamel, pink);
    blade += edge * mix(silver, fuchsia, pink * .76) * (.25 + .66 * polish);
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5;
    colour = vec4(blade * occlusion + .013 * grain, 1.);
}
