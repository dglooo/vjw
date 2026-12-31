// МЕРКАБА · the splinters. Their place is a pure function of the flow: out of the seam both ways along one rising arc.
in vec3 position, normal, bary;
in vec4 aSeed, aMore; // four even random numbers; three normal ones and the size
uniform float uFlow, uSuck, uBlast, uStorm, uRush, uTick;
out vec3 vWorld, vN, vBary;
out float vBurn, vSize;
mat3 turn(vec3 a, float w) {
    float c = cos(w), s = sin(w), k = 1.-c;
    return mat3(c+k*a.x*a.x,k*a.x*a.y+s*a.z,k*a.x*a.z-s*a.y,k*a.x*a.y-s*a.z,c+k*a.y*a.y,k*a.y*a.z+s*a.x,k*a.x*a.z+s*a.y,k*a.y*a.z-s*a.x,c+k*a.z*a.z);
}
void main() {
    float size = aMore.w, big = smoothstep(.03,.12,size), side = aSeed.x < .5 ? -1. : 1.;
    float run = fract(aSeed.y+uFlow*(.55+.9*aSeed.z)*(1.-.5*big)), near = pow(run,.85);
    float s = side*(.12+6.4*near*mix(1.,.3,uSuck)), far = abs(s);
    vec3 deep = cross(uAlong,uCut);
    float wide = ((aSeed.w > .72 ? .24 : .05)+.125*far)*mix(.42,1.15,big)*(aSeed.w < .5 ? .45 : 1.3)*mix(1.,.14,uSuck)*(1.+1.4*uBlast);
    vec3 p = uAlong*s+uCut*(side > 0. ? .125 : .055)*side*pow(max(far-1.3,0.),2.)*(1.-.7*uSuck);
    p += uCut*aMore.x*wide+deep*aMore.y*wide*1.2+uAlong*aMore.z*.1;
    // The blow of the drop: a shell of splinters that runs out past the lens.
    vec3 out3 = normalize(vec3(aMore.xy,aMore.z)+uAlong*.4*side+1e-3);
    p += out3*uStorm*(1.2+5.*aSeed.w)*(.35+.65*fract(aSeed.x*7.3));
    vec3 heading = out3;
    // Some of the larger ones come straight at the lens and go by.
    if (uStorm > 0. && size > .026 && aSeed.z > .45) {
        vec3 to = normalize(uEye), side3 = normalize(cross(to,vec3(0.,1.,0.)));
        float go = uStorm*(.7+1.1*aSeed.y)*length(uEye);
        p = mix(p,to*go+(side3*aMore.x+cross(side3,to)*aMore.y)*(.3+.13*go)*1.5,smoothstep(0.,.12,uStorm));
        heading = to;
    }
    vec3 axis = normalize(aMore.yzx+vec3(.01,.02,.3));
    mat3 m = turn(axis,aSeed.w*6.28+uTime*(.25+1.3*aSeed.z)*(1.-.6*big)+uFlow*9.*(aSeed.x-.5));
    float show = smoothstep(0.,.05,run)*smoothstep(1.,.93,run);
    vec3 w = m*(position*vec3(1.,1.,.55)*size*show);
    w += heading*dot(w,heading)*uRush*2.6; // while the blow lasts they are drawn out along their flight
    vWorld = p+w;
    vN = m*normalize(normal/vec3(1.,1.,.55));
    vBary = bary;
    vSize = size;
    // A hat finds a few of the smallest ones.
    float pick = fract(sin(dot(aSeed.xy,vec2(12.9898,78.233))+floor(uTick)*1.7)*43758.5453);
    vBurn = 1.+(pick < .14 ? 7.*(1.-big)*exp(-7.*fract(uTick)) : 0.)+1.6*exp(-far*1.1);
    gl_Position = uView*vec4(vWorld,1.);
}
