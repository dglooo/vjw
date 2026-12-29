in vec3 vPos;
in float vTone;
flat in int vBank;
out vec4 color;

void main() {
    vec3 ice=vec3(.69,.81,1.);
    float light=clamp(vTone,0.,1.);
    if(vBank==0) {
        float needles=.59+.63*frost(vPos.xy*.43).r;
        vec3 bark=vec3(.025,.061,.115)+vec3(.034,.064,.093)*(1.-smoothstep(-40.,161.,vPos.z));
        color=vec4((bark+ice*(.21*light+.96*light*light))*needles,1.);
    } else if(vBank<=2) {
        float brush=frost(vPos.xy*vec2(.18,.066)).r;
        float snow=frost(vPos.xy*vec2(.024,.013)).g;
        float clearing=vPos.y-.426*vPos.x+79.*snow+54.*brush;
        float ledge=smoothstep(-87.,-7.,clearing)*(1.-smoothstep(8.,92.,clearing));
        vec3 shadow=vBank==1?vec3(.012,.084,.215):vec3(.01,.046,.121);
        color=vec4(shadow*(.81+.47*brush+.69*light)+ice*.21*ledge*brush,1.);
    } else {
        color=vec4(ice*((vBank==3?.044:.019)+.035*light),vBank==4?0.:1.);
    }
}
