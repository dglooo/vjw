#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 outColor;
void main() {
    vec3 c = texture(uImage, gl_FragCoord.xy/uRes).rgb;
    // Let the soft, blue scatter wrap the bead highlights without clipping the folds.
    c = max(c, vec3(0.));
    c = min(c, .65) + .35*(1.-exp(-max(vec3(0.),c-.65)/.35));
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    outColor = vec4(c + .004*grain,1.);
}
