precision highp float;
uniform sampler2D uSharp, uSoft;
uniform vec2 uRes, uFocus; // distance, width of the blur far behind it in px of this picture
layout(location=0) out vec4 outColor;
const float WIDE = 15.;
float disc(float z) { return min(uFocus.y*abs(z-uFocus.x)/max(z,.02),WIDE); }
/** One spiral over the disc of the lens: a point adds its light wherever its own disc reaches (after Dennis Gustafsson, "Bokeh depth of field in a single pass"). */
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
#ifdef MERGE
    vec4 sharp = texture(uSharp,uv), soft = texture(uSoft,uv);
    outColor = vec4(mix(sharp.rgb,soft.rgb,smoothstep(.35,1.1,soft.a)),1.);
#else
    vec4 c = texture(uSharp,uv);
    float own = disc(c.a), size = own, sum = 1., r = 1.;
    vec3 light = c.rgb;
    // Every pixel starts the spiral elsewhere: grain instead of rings.
    for (float a = 6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); r < WIDE; a += 2.39996323) {
        vec4 q = texture(uSharp,uv+vec2(cos(a),sin(a))*r/uRes);
        float k = disc(q.a);
        if (q.a > c.a) k = min(k,own*2.);
        float m = smoothstep(r-.7,r+.7,k);
        light += mix(light/sum,q.rgb,m);
        size += mix(size/sum,k,m);
        sum += 1.;
        r += 1.15/r;
    }
    outColor = vec4(light/sum,size/sum);
#endif
}
