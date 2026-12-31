in vec3 vPos, vN, vAlong;
in vec4 vQ;
flat in vec4 vI, vJ;
void main() {
    float u = vQ.x, v = vQ.y, w = vQ.z, s1 = vI.x, s2 = vI.y, far = dot(vPos-uEye,uLook[2]);
    vec3 V = normalize(uEye-vPos), X = normalize(vAlong), N = normalize(vN);
    N = normalize(N-X*dot(N,X));
    vec3 Y = cross(N,X);
    N = normalize(N+Y*v*.32*vQ.w); // the faces are hollow ground
    vec3 l = vec3(dot(V,X),dot(V,Y),max(.2,dot(V,N)));
    vec2 q = vec2(u*2.6,v*w*.5), seed = vec2(s1*7.3,s2*5.1), slide = -l.xy/l.z;
    // Growth lines run from the keel to the edge, like the barbs of a feather.
    float a = .62*vQ.w, c = cos(a), k = sin(a);
    mat2 m = mat2(c,-k,k,c);
    vec4 top = texture(uSkin,m*q*vec2(.5,.9)+seed), mid = texture(uSkin,m*(q+slide*.1)*vec2(.42,.55)+seed.yx+.37), low = texture(uSkin,(q+slide*.24)*vec2(.3,.42)+seed*1.7);
    float groove = top.z-.5, edge = 1.-abs(v), rim = smoothstep(.1,.015,edge)*smoothstep(.0,.1,w), thick = edge*w;
    vec3 n = normalize(N+Y*groove*.42*w+X*(mid.x-.5)*.12);
    float face = .5+.5*dot(n,KEY), facing = max(0.,dot(N,V)), fres = .04+.96*pow(1.-facing,5.);
    // Light inside: it enters at the thin edges and the tip, breaks on the plates and dies in the thick root.
    float back = pow(max(0.,.5-.5*dot(V,KEY)),1.5), tip = smoothstep(.25,1.,u), glow = vI.z, amb = vI.w;
    float plate = smoothstep(.28,.95,low.x)*(.35+.9*mid.x);
    float inner = .08+.62*plate*(.45+.8*face)+.4*face*face*(.5+mid.w)+.24*(mid.w-.5)+.42*mid.y*(.3+low.w)+.26*low.y;
    inner *= .62+.75*top.z;
    inner += .28*exp(-thick*7.)+.22*tip*face+.25*back;
    inner *= mix(.34,1.,smoothstep(.0,.42,u))*(.72+.5*s1);
    inner *= 1.+.35*clamp(vJ.y,0.,1.2);
    inner = inner*amb*(.86+.5*glow)+glow*amb*(.42+.75*tip+.35*top.z)+vJ.w*amb*(.5+1.2*tip);
    vec3 color = crystal(inner,s2*.75*(1.-glow));
    // The skin: grooves break the boxes into threads, the ground edge holds one bright line.
    vec3 R = reflect(-V,n), Re = reflect(-V,normalize(N+Y*vQ.w*.9));
    float occ = amb*smoothstep(0.,.35,u);
    color += occ*(.16+.84*fres)*studio(R)*vec3(.93,1.,.86)*(.35+.9*top.z);
    color += occ*rim*(crystal(.75+.7*face+.5*glow,s2*.4)*.75+.55*studio(Re)*vec3(1.,1.,.9));
    color += occ*smoothstep(.05,.0,abs(v))*.22*crystal(.9*face+.3,s2);
    frag = shot(color,far);
}
