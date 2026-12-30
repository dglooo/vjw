// ПОДО ЛЬДОМ · the nearest crack wins: distance to its edge, force, depth of its wall, half its gap.
precision highp float;
uniform vec4 uWindow;
flat in vec4 vSpan;
flat in vec2 vForm;
in vec2 vAt;
layout(location=0) out vec4 outColor;
void main() {
#ifdef EMPTY
    outColor = vec4(uWindow.w,0.,0.,0.);
    gl_FragDepth = 1.;
#else
    vec2 d = vSpan.zw-vSpan.xy, p = vAt-vSpan.xy;
    float s = length(p-d*clamp(dot(p,d)/(dot(d,d)+1e-9),0.,1.))-vForm.x;
    if (s > uWindow.w) discard;
    outColor = vec4(s,vForm.y,.16+.75*vForm.y,vForm.x);
    gl_FragDepth = clamp(.5+.49*s/uWindow.w,0.,1.);
#endif
}
