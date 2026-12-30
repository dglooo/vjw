precision highp float;
flat in vec4 vTint;
flat in vec4 vBody;
flat in vec2 vSoft;
out vec4 frag;
void main() {
    vec2 q = (gl_PointCoord-.5)*2.*vSoft.x*vec2(1.,-1.);
    q = vec2(dot(q,vBody.xy),dot(q,vec2(-vBody.y,vBody.x)));
    // A splinter, thin at both ends.
    float a = smoothstep(vSoft.y,-vSoft.y,(length(q/vBody.zw)-1.)*vBody.w);
    if (a<.004) discard;
    frag = vTint*a;
}
