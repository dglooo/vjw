// ПОДО ЛЬДОМ · one step of a crack, seen from straight above: a map of how far the next one is.
uniform vec4 uWindow; // middle, half size, how far a crack is felt
uniform float uNow, uGape;
in vec3 position;
in vec4 aSpan, aLife; // from, to · when the tip passes both, half the gap, force
flat out vec4 vSpan;
flat out vec2 vForm;
out vec2 vAt;
void main() {
    vec2 a = aSpan.xy, b = mix(a,aSpan.zw,clamp((uNow-aLife.x)/max(aLife.y-aLife.x,1e-4),0.,1.)), d = b-a;
    float l = length(d), far = uWindow.w+aLife.z*uGape;
    vec2 e = l > 1e-5 ? d/l : vec2(1.,0.);
    vAt = .5*(a+b)+e*position.x*(.5*l+far)+vec2(-e.y,e.x)*position.y*far;
    vSpan = vec4(a,b);
    vForm = vec2(aLife.z*uGape,aLife.w);
    gl_Position = uNow < aLife.x ? vec4(2.,2.,2.,1.) : vec4((vAt-uWindow.xy)/uWindow.z,0.,1.);
}
