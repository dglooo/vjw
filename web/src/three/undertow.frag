precision highp float;
in vec2 vLocal;
flat in vec4 vLight; // pin luminance, silk, defocus, end face
out vec4 color;

void main() {
    float blur = vLight.z;
    if (vLight.w > .5) {
        float r = length(vLocal);
        float aa = clamp(.57*fwidth(r) + .25*blur, .12, .52);
        float mask = 1.-smoothstep(.66-aa,.66+aa,r);
        float core = (1.-smoothstep(.13,.64,r))*(1.-blur);
        vec3 tip = vec3(.058,1.24,.71)*vLight.x;
        tip += vec3(.94,.43,.66)*core*smoothstep(.29,1.26,vLight.x);
        color = vec4(tip,mask*(1.-.27*blur));
    } else {
        float width = abs(vLocal.y);
        float mask = 1.-smoothstep(.32-.22*blur,1.,width);
        float edge = 1.-smoothstep(.01,.71+blur*.26,abs(vLocal.y+.22));
        float tip = vLocal.x*vLocal.x;
        float silk = vLight.y*(.10+1.06*edge)*(.61+.66*tip);
        silk += .29*vLight.x*tip*tip*tip*edge;
        color = vec4(vec3(.053,1.,.68)*silk,mask*(.19+.47*edge));
    }
}
