// How steep it is there: metres sideways per metre of height, taken over the neighbours.
precision highp float;
precision highp int;
uniform sampler2D uRaw;
uniform float uSize;
out vec4 frag;
void main() {
    ivec2 c = ivec2(gl_FragCoord.xy), top = ivec2(uSize)-1;
    vec4 f = texelFetch(uRaw,c,0);
    ivec2 l = max(c-ivec2(1,0),ivec2(0)), r = min(c+ivec2(1,0),top), b = max(c-ivec2(0,1),ivec2(0)), t = min(c+ivec2(0,1),top);
    vec2 dx = toBark((vec2(r)+.5)/uSize)-toBark((vec2(l)+.5)/uSize), dy = toBark((vec2(t)+.5)/uSize)-toBark((vec2(b)+.5)/uSize);
    float hx = texelFetch(uRaw,r,0).x-texelFetch(uRaw,l,0).x, hy = texelFetch(uRaw,t,0).x-texelFetch(uRaw,b,0).x;
    f.z = 1./clamp(length(vec2(hx/dx.x,hy/dy.y)),.8,8.);
    frag = f;
}
