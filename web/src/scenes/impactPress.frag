#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uOpen, uTime;
out vec4 colour;

float hash(vec2 p) {
    vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}

float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}

void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    float scale = min(uRes.y,uRes.x/1.4);
    vec2 p = (2.*gl_FragCoord.xy-uRes)/scale;
    vec4 plates = textureLod(uImage,uv,0.);
    vec3 c = plates.rgb;
    if (plates.a < 1.) {
        vec2 wind = vec2(.074,.149)*uTime;
        float mist = .58*noise(3.4*p+wind)+.27*noise(8.*p-wind)+.15*noise(24.5*p+wind);
        float air = (.28+.66*mist+.49*exp2(-4.3*p.y*p.y))*smoothstep(.34,1.68,abs(p.x));
        c += vec3(.48,.011,.84)*(1.-plates.a)*air;
    }

    // Scatter the brightest radial highlights just beyond each silhouette.
    float lod = log2(scale/940.);
    vec3 nearGlow = textureLod(uImage,uv,lod+2.4).rgb;
    vec3 farGlow = textureLod(uImage,uv,lod+4.8).rgb;
    c += vec3(.20,.11,.26)*(nearGlow+farGlow*.73);

    float gap = .131+.011*sin(1.91*uTime);
    float y = p.y+.022+.012*p.x+.009*sin(1.23*uTime);
    float d = abs(abs(y)-gap);
    float aa = 1./scale;
    float core = 1.-smoothstep(.005-aa,.007+aa,d);
    float halo = .93*exp2(-78.*d)+.39*exp2(-16.*d);
    float transmit = 1.-max(0.,plates.a-1.);
    float planes = smoothstep(.12,.84,uOpen);
    c += planes*(vec3(1.48,1.31,1.62)*core*transmit +
                 vec3(.78,.087,1.4)*halo*(.062+.938*transmit));

    c = min(c,.76)+.24*(1.-exp(-max(vec3(0.),c-.76)/.24));
    colour = vec4(c+.006*(hash(gl_FragCoord.xy)-.5),1.);
}
