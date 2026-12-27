#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 color;

void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    float lod = log2(uRes.y/1080.);
    vec3 c = textureLod(uImage,uv,0.).rgb;
    // Red is concentrated in the white cores. Scatter those across the
    // neighbouring shafts without lifting the black hollow or the velvet.
    vec3 local = textureLod(uImage,uv,lod+1.71).rgb;
    float mist = textureLod(uImage,uv,lod+3.86).r;
    float air = textureLod(uImage,uv,lod+5.5).r;
    c += vec3(.13,1.,.57)*(.32*local.g + .85*local.r + 1.8*mist + 1.05*air);
    c += vec3(.64,.38,.51)*max(0.,c.g-1.);
    color = vec4(min(c,.84)+.16*(1.-exp(-max(c-.84,vec3(0.))/.16)),1.);
}
