// The shared lens looks through 44 holes and turns them from pixel to pixel: a thin bright rim out of focus grows hair. Nine neighbours together see the whole iris.
precision highp float;
uniform sampler2D uSoft; // steel, acid, how much out of focus
out vec4 frag;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), last = textureSize(uSoft,0)-1;
    vec4 sum = vec4(0.);
    for (int i=0; i<9; i++) {
        vec3 s = texelFetch(uSoft,clamp(p+ivec2(i%3,i/3)-1,ivec2(0),last),0).xyz;
        sum += vec4(s.xy*(.04+s.z),s.z/9.,.04+s.z);
    }
    frag = vec4(sum.xy/sum.w,sum.z,1.);
}
