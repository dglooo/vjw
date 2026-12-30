// ОПОЗДАВШИЕ ЗЕРКАЛА · a real lens: what is not at the right distance goes soft. The one of ЖИДКИЙ КУБ, but without its grain: here the sharp edges are lines of light.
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
    outColor = vec4(mix(sharp.rgb,soft.rgb,smoothstep(.5,1.5,soft.a)),1.);
#else
    vec4 c = texture(uSharp,uv);
    float own = disc(c.a), size = own, sum = 1., r = 1., reach = 0.;
    // Nothing near here is out of focus: the spiral need not run.
    for (int i=0; i<8; i++) reach = max(reach,disc(texture(uSharp,uv+vec2(cos(float(i)*.785),sin(float(i)*.785))*WIDE*.6/uRes).a));
    reach = min(WIDE,max(reach,own)+1.5);
    vec3 light = c.rgb;
    // Wide blur starts everywhere at another angle: grain instead of rings.
    for (float a = 6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*smoothstep(2.,5.,reach-1.5); r < reach; a += 2.39996323) {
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
