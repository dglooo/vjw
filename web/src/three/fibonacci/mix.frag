precision highp float;
uniform sampler2D uWorld, uSoft;
uniform vec2 uRes;
uniform vec3 uSmear; // the point the flight goes to, how much it smears
out vec4 frag;
vec3 at(vec2 uv) {
    vec2 e = .5/vec2(textureSize(uSoft,0));
    vec4 s = .25*(texture(uSoft,uv+e)+texture(uSoft,uv-e)+texture(uSoft,uv+vec2(e.x,-e.y))+texture(uSoft,uv+vec2(-e.x,e.y)));
    return mix(textureLod(uWorld,uv,0.).rgb,s.rgb,s.a);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, way = (uv-uSmear.xy)*uSmear.z;
    vec3 c = at(uv);
    if (uSmear.z > .002) {
        float turn = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        for (int i=0; i<11; i++) c += at(uv-way*(float(i)+turn)/11.);
        c /= 12.;
    }
    frag = vec4(all(greaterThanEqual(c,vec3(0.))) ? min(c,vec3(4.)) : vec3(0.),1.);
}
