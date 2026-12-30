// What every pass of the field shares: the lens, and the texture with one texel per pillar.
uniform highp sampler2D uField; // height, light in the gap on the +x side, light in the gap on the +z side, speed
uniform vec3 uEyeAt, uFocus; // focus distance, px of blur at infinity, limit
uniform mat3 uLook;
uniform vec2 uTan;
uniform float uGap; // half the width of a gap
// No two rows stand in line: no gap runs on to the horizon. The same numbers as in field.ts.
float off(int z) { return (float((z&127)*37%64)/63.-.5)*.8; }
ivec2 beside(float x, int z) { return ivec2(round(x-off(z)),z); } // the pillar of this row at a place
vec4 cell(ivec2 c) { return texelFetch(uField,c&127,0); }
vec4 clip(vec3 p) { vec3 v = (p-uEyeAt)*uLook; return vec4(v.xy/uTan,1.0008*v.z-.08,v.z); } // from .04 to 100
vec4 seen(float steel, float acid, float z) { // what is far goes soft only a little
    float b = uFocus.y*(uFocus.x/z-1.);
    return vec4(steel,acid,b < 0. ? .45*b : min(b,uFocus.z),1./z);
}
