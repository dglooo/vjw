precision highp float;
in vec3 vCell;
in float vZ;
out vec4 frag;
void main() {
    float y = vCell.y, x = abs(vCell.x), tier = fract(y*(7.+3.*vCell.z)+.3*sign(vCell.x)), n = noiseAt(vec2(vCell.x*5.+vCell.z*91.,y*23.)).r;
    float wide = (1.-y)*(.5+.5*(1.-tier))*(.55+.7*n)*smoothstep(.02,.14,y)+.03;
    if (x > max(wide,.9*smoothstep(.06,.0,y))) discard;
    frag = vec4(0.,0.,1./vZ,1.);
}
