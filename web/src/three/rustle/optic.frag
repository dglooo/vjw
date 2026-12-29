precision highp float;
uniform sampler2D uHazed, uBlurred;
uniform vec2 uRes;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 sharp = textureLod(uHazed,uv,0.), soft = texture(uBlurred,uv);
    float x = mix(sharp.r,soft.r,soft.g);
    frag = vec4(vec3(x>0. && x<32. ? x : 0.),1.); // one bad pixel would grow to a blot in the halation
}
