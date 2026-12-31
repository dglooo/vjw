precision highp float;
uniform sampler2D uWorld, uSoft;
uniform vec2 uRes;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = .5/vec2(textureSize(uSoft,0));
    vec4 s = .25*(texture(uSoft,uv+e)+texture(uSoft,uv-e)+texture(uSoft,uv+vec2(e.x,-e.y))+texture(uSoft,uv+vec2(-e.x,e.y)));
    vec3 c = mix(textureLod(uWorld,uv,0.).rgb,s.rgb,s.a);
    frag = vec4(all(greaterThanEqual(c,vec3(0.))) ? min(c,vec3(4.)) : vec3(0.),1.);
}
