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
    float groove = top.z-.5, edge = 1.-abs(v), rim = smoothstep(.09,.02,edge), thick = edge*w;
    vec3 n = normalize(N+Y*groove*.42*w+X*(mid.x-.5)*.12);
    float face = .5+.5*dot(n,KEY), facing = max(0.,dot(N,V)), fres = .04+.96*pow(1.-facing,5.);
    // Light inside: it gathers in the thick heart, breaks on the plates, and leaves at the thin edges.
    float back = pow(max(0.,.5-.5*dot(V,KEY)),1.5), tip = smoothstep(.3,1.,u), glow = vI.z, amb = vI.w, heart = exp(-pow((u-.36)/.24,2.));
    float plate = smoothstep(.42,.9,low.x+.25*(mid.x-.5)), key = smoothstep(.25,.95,face);
    float inner = .1+.26*key+(.16+.62*heart)*plate*(.35+.9*key)+.22*mid.y*(.25+heart*low.w)+.42*low.y*heart*(.3+key)+.3*(mid.w-.5);
    inner = max(0.,inner)*(.2+1.55*top.z);
    inner += .2*exp(-thick*9.)+.22*back*heart;
    inner *= mix(.3,1.,smoothstep(.0,.3,u))*(.66+.6*s1);
    inner *= 1.+.35*clamp(vJ.y,0.,1.2);
    inner = inner*amb*(.95+.5*glow)+glow*amb*(.38+.85*tip+.5*(top.z-.4))+vJ.w*amb*(.5+1.2*tip);
    float hue = clamp(s2*.45+.5*smoothstep(.1,-.9,vPos.y)-glow,0.,1.);
    vec3 color = crystal(inner,hue);
    // The skin: grooves break the boxes into threads, the ground edge holds one bright line.
    vec3 R = reflect(-V,n), H = normalize(V+KEY), D = normalize(X*c+Y*k);
    float occ = amb*smoothstep(0.,.3,u), sheen = pow(max(0.,1.-pow(dot(H,D),2.)),26.)*pow(max(0.,dot(n,H)),5.);
    color += occ*((.12+.88*fres)*studio(R)*(.25+top.z)+1.1*sheen*smoothstep(.45,.95,top.z+.15*mid.w))*vec3(.95,1.,.86);
    // One long edge is ground to a second facet: it carries the white of the box, combed by the grooves.
    float ground = smoothstep(.66,.69,abs(v)+.05*(low.w-.5))*smoothstep(-.1,.5,dot(Y*vQ.w,KEY))*smoothstep(.02,.2,w);
    vec3 F = normalize(N+Y*vQ.w*.75+X*.25*(mid.w-.5));
    color = mix(color,crystal(.38+.75*key*top.z+.6*glow,hue)*amb,ground*.7);
    color += occ*ground*(1.5*pow(max(0.,dot(F,H)),14.)+studio(reflect(-V,F)))*(.15+1.3*top.z*top.z)*vec3(.95,1.,.84);
    float bright = .25+.9*smoothstep(-.35,.8,dot(normalize(N+Y*vQ.w*1.2),KEY));
    color += occ*rim*bright*(crystal(1.+.4*glow,hue)*.8+vec3(.5,.55,.42)*bright);
    color += occ*smoothstep(.035,.0,abs(v))*.3*crystal(.9*key+.25,hue);
    frag = shot(color,far);
}
