#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uTime;
out vec4 colour;

vec3 light(vec2 uv, float lod) {
    // B-spline over one mip in four taps: the wide glow has no visible blocks.
    vec2 size = vec2(textureSize(uImage,int(lod))), x = uv*size-.5, f = fract(x);
    x -= f;
    vec2 f2 = f*f, f3 = f2*f;
    vec2 w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (4.-6.*f2+3.*f3)/6., w3 = f3/6., w2 = 1.-w0-w1-w3;
    vec2 g0 = w0+w1, g1 = w2+w3, a = (x-.5+w1/g0)/size, b = (x+1.5+w3/g1)/size;
    vec3 c = (textureLod(uImage,vec2(a.x,a.y),lod).rgb*g0.x+textureLod(uImage,vec2(b.x,a.y),lod).rgb*g1.x)*g0.y
           + (textureLod(uImage,vec2(a.x,b.y),lod).rgb*g0.x+textureLod(uImage,vec2(b.x,b.y),lod).rgb*g1.x)*g1.y;
    return c;
}

void main() {
    vec2 uv = gl_FragCoord.xy/uRes, p = 2.*uv-1.;
    vec3 c = min(textureLod(uImage,uv,0.).rgb,.985);
    c /= 1.-max(c.r,max(c.g,c.b));

    // Halation of the burning lines only; the dark stone stays dark.
    float lod = max(0.,log2(uRes.y/1080.));
    vec3 near_ = light(uv,floor(lod+2.5)), mid = light(uv,floor(lod+4.5)), far_ = light(uv,floor(lod+6.5));
    c += .10*max(near_-.08,0.)+.16*max(mid-.05,0.)+.26*max(far_-.03,0.);

    c *= 1.-.30*dot(p,p)*.5;
    // Filmic shoulder per channel: vermilion burns through orange to white, blacks keep their weight.
    c = max(c-.0012,0.);
    c = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
    c = mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy+floor(uTime*24.)*vec2(5.6,3.1),vec2(.06711,.00584))))-.5;
    colour = vec4(clamp(c,0.,1.)+grain*.010,1.);
}
