#version 300 es
precision highp float;
uniform sampler2D uImage,uRaw;
uniform vec2 uRes;
out vec4 outColor;

void main() {
    vec2 uv=gl_FragCoord.xy/uRes;
    vec3 c=texture(uImage,uv).rgb;
    // Only the trunks in the first few metres write zero alpha to the raw target.
    vec2 pixel=1./uRes;
    vec4 raw=texture(uRaw,uv);
    vec4 nw=texture(uRaw,uv+pixel*vec2(-.81,.81));
    vec4 ne=texture(uRaw,uv+pixel*.81);
    vec4 sw=texture(uRaw,uv-pixel*.81);
    vec4 se=texture(uRaw,uv+pixel*vec2(.81,-.81));
    vec3 nearby=.25*(nw.rgb+ne.rgb+sw.rgb+se.rgb);
    float a=min(min(nw.a,ne.a),min(sw.a,se.a));
    // Snow-laden needles are thinner than one pixel at the centre of the valley.
    c+=(nearby-raw.rgb)*mix(.07,.45,smoothstep(.06,.39,abs(raw.g-nearby.g)));
    if(a<.99) {
        vec3 soft=c;
        for(int i=0;i<12;i++) {
            float phi=float(i)*2.4;
            vec2 p=pixel*(uRes.y*.0032)*sqrt((float(i)+.5)/8.)*vec2(sin(phi),cos(phi));
            soft+=texture(uImage,uv+p).rgb;
        }
        c=mix(soft/13.,c,a);
    }
    c=min(c,.76)+.24*(1.-exp(-max(vec3(0.),c-.76)/.24));
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    outColor=vec4(c+.008*grain,1.);
}
