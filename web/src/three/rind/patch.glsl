// The piece of bark in view, denser where the lens is: middle x, first z, width there, length; width at the far end, 1 = squeezed.
uniform vec4 uPatch;
uniform vec2 uWide;
vec2 toMap(vec2 q) {
    float l = clamp((q.y-uPatch.y)/uPatch.w,0.,1.), v = uWide.y>.5 ? sqrt(l) : l;
    return vec2((q.x-uPatch.x)/mix(uPatch.z,uWide.x,v)+.5,v);
}
vec2 toBark(vec2 st) {
    return vec2(uPatch.x+(st.x-.5)*mix(uPatch.z,uWide.x,st.y),uPatch.y+uPatch.w*(uWide.y>.5 ? st.y*st.y : st.y));
}
