precision highp float;
uniform sampler2D uPlate, uSoft;
uniform vec2 uRes;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 soft = texture(uSoft,uv);
    frag = vec4(mix(textureLod(uPlate,uv,0.).rgb,soft.rgb,soft.a),1.);
}
