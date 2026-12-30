uniform highp sampler2D uTrees;
uniform float uMirror, uSway;
vec4 tree(int i, int k) { return texelFetch(uTrees,ivec2(k,i),0); }
/** The middle of a trunk at a height. */
vec3 stem(vec4 T, vec4 H, float y) { return vec3(T.x+H.x*y+.25*sin(y*.21+H.z*40.)*smoothstep(1.,9.,y),y,T.y+H.y*y+.2*sin(y*.17+H.z*70.)*smoothstep(1.,9.,y)); }
float girth(vec4 T, float y) { return T.z*(1.-.96*pow(max(0.,y)/T.w,1.35))*(1.+.75*exp(-max(0.,y)/(2.2*T.z))); }
