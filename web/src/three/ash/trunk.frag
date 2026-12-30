precision highp float;
uniform vec3 cameraPosition;
uniform float uAway, uMelt; // uMelt: whether a blow takes the heart as well
in vec3 vP, vN;
in vec2 vBark;
flat in vec4 vTree, vNet; // the seats of the bark: from, to, around, up
in float vDepth, vTurn;
out vec4 frag;
void main() {
    vec3 v = unit(cameraPosition-vP);
    vec4 big = noiseAt(vBark*vec2(5.,2.7)+vTree.y*99.), fine = noiseAt(vBark*vec2(19.,9.)+big.rg*2.), coal = noiseAt(vBark*vec2(83.,51.)+fine.rg*2.5), spark = noiseAt(vBark*vec2(260.,190.)+coal.rg*2.);
    float melt = uMelt*(.75+.5*fract(vTree.y*37.3)); // some trees go, and some stay as ruins
    // It crumbles from many places at once and hangs on as lace for a while. A broken trunk ends in splinters.
    float t = blown(vP,vTree.y), m = .5*big.r+.38*fine.g+.12*coal.b, spike = noiseAt(vec2(vTurn*2.3+vTree.y*50.,.5)).r;
    float gone = melt*(.6*smoothstep(.03,.3,t)+.16*smoothstep(.7,2.4,t))+.55*uAway*(1.-uSeal);
    if (m < gone*.86 || vTree.w > .5 && vBark.y > vTree.z-.5*spike*spike-.12*fine.r-.25*(1.+cos(vTurn-vTree.y*50.))) discard;
    float close = smoothstep(.0026,.0006,max(length(dFdx(vBark)),length(dFdy(vBark))));
    vec4 face = checked(vBark);
    vec3 n = unit(vN+.9*(fine.rgb-.5)+.7*(coal.rgb-.5)+close*.6*(face.xyz-.5));
    // Fire lives in the cracks between the plates, on both sides of a black crust.
    float col = (vTurn-vTree.y*6.)*vNet.z/6.28318+.5+1.5*(big.b-.5)+.45*(fine.b-.5), row = (vBark.y-vNet.x)/(vNet.y-vNet.x)*vNet.w+.5-fract(mod(floor(col),vNet.z)*.618+vTree.y*9.)+.9*(fine.g-.5);
    vec2 off = abs(fract(vec2(col,row))-.5);
    float link = smoothstep(.42,.62,noiseAt(vec2(floor(col)*7.3+vTree.y*31.,floor(row)*3.7)).r);
    float net = max(smoothstep(mix(.3,.47,big.g),.5,off.x),.8*link*smoothstep(.38,.49,off.y)), vein = 1.-abs(2.*coal.g-1.), glut = (.13+1.15*vein*vein*vein)*(.5+.9*spark.r);
    if (vNet.w < 1.5) net = .5*smoothstep(.38,.49,off.x); // too far for plates: only the long splits
    net = max(net*(1.-.6*close*step(.62,face.y)),close*.8*(1.-face.w)*smoothstep(.3,.62,fine.r)); // and in the fine checks of the wood
    float hot = bed(vBark,vTree.y)*net;
    if (vTree.x < .5) { // the last crack: hottest in its depth, and the wood beside it takes the light
        float open = gape(vBark.y), off = abs(turned(vTurn-crackAt(vBark.y)));
        hot = max(hot,uHeat*(1.05*smoothstep(1.05,.1,off/max(open,1e-3)+.9*(fine.b-.5)+.6*(coal.r-.5))+.3*step(1e-3,open)*exp(-off/.13)*coal.b));
    }
    hot = hot*glut*exp(-3.*melt*t)+.8*uHeat*melt*smoothstep(.07,.0,m-gone*.86)*smoothstep(.0,.08,t)*exp(-1.5*t)*smoothstep(.5,.62,big.b);
    float T = through(vDepth);
    frag = vec4(.5*graphite(n,v,fine.r*mix(1.,(.3+1.4*face.z*face.z)*(.1+.9*face.w),close))*T,hot*T,1./max(vDepth,.03),1.);
}
