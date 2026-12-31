in vec3 vPos, vN, vAlong;
in vec4 vQ; // clamped below: a tiny triangle hands out values from far outside itself
flat in vec4 vI, vJ;
void main() {
    float u = clamp(vQ.x,0.,1.), v = clamp(vQ.y,-1.,1.), w = clamp(vQ.z,0.,1.), s1 = vI.x, s2 = vI.y, far = dot(vPos-uEye,uLook[2]);
    vec3 V = normalize(uEye-vPos), X = normalize(vAlong), N = normalize(vN);
    N = normalize(N-X*dot(N,X));
    vec3 Y = cross(N,X);
    N = normalize(N+Y*v*.32*vQ.w); // the faces are hollow ground
    vec3 l = vec3(dot(V,X),dot(V,Y),max(.2,dot(V,N)));
    float across = mix(-.34,vQ.w,abs(v))*w*.5, size = vJ.x/far/uTan.y, fine = smoothstep(.012,.07,size);
    vec2 q = vec2(u*2.9,across), seed = vec2(s1*7.3,s2*5.1), slide = -l.xy/l.z;
    // Growth lines run along the splinter; inside some plates they turn, as they do where a crystal has grown twice.
    vec4 low = texture(uSkin,(q+slide*.24)*vec2(.34,.5)+seed*1.7), mid = texture(uSkin,mat2(.985,-.17,.17,.985)*(q+slide*.1)*vec2(.34,1.5)+seed.yx+.37);
    float grown = smoothstep(.5,.56,low.x), a = mix(.05,.75,grown)*vQ.w, c = cos(a), k = sin(a);
    vec4 top = mix(texture(uSkin,mat2(.9987,-.05,.05,.9987)*q*vec2(.3,.95)+seed),texture(uSkin,mat2(.73,-.68,.68,.73)*q*vec2(.5,.8)+seed),grown);
    float groove = (top.z-.5)*fine, edge = 1.-abs(v), hair = 1.4*fwidth(v), rim = smoothstep(.08+hair,.02,edge)*.08/(.08+.6*hair), thick = edge*w;
    vec3 n = normalize(N+Y*groove*.42*w+X*(mid.x-.5)*.12);
    float face = .5+.5*dot(n,KEY), facing = max(0.,dot(N,V)), fres = .04+.96*pow(1.-facing,5.);
    // Light inside: it gathers in the thick heart, breaks on the plates, and leaves at the thin edges.
    float back = pow(max(0.,.5-.5*dot(V,KEY)),1.5), tip = smoothstep(.3,1.,u), glow = vI.z, amb = vI.w, heart = exp(-(u-.35)*(u-.35)/.045);
    float plate = mix(.42,smoothstep(.42,.9,low.x+.25*(mid.x-.5)),smoothstep(.2,.75,size)), key = smoothstep(.25,.95,face);
    float inner = .06+.2*key+(.14+1.05*heart*(1.+.35*smoothstep(.12,.6,size)))*plate*(.35+.9*key)+.3*mid.y*(.35+heart)*fine+(.75+.6*smoothstep(.6,.2,size))*low.y*(.3+heart)*(.35+key)+.3*(mid.w-.5);
    inner = max(0.,inner)*(.2+1.55*top.z);
    inner = inner < .8 ? inner : .8+.45*(1.-exp(-(inner-.8)/.45)); // the pale end belongs to the lit arm
    inner += .2*exp(-thick*9.)+.22*back*heart;
    inner *= mix(.3,1.,smoothstep(.0,.2,u))*mix(1.12,.62,smoothstep(.35,.95,u))*(.7+.55*s1)*mix(.55,1.,smoothstep(.01,.09,size));
    inner *= 1.+.12*clamp(vJ.y,0.,1.2);
    inner *= 1.-.5*vJ.z;
    inner = inner*amb*(.95+.5*glow)+glow*amb*(.3+.72*tip)*(.4+1.15*top.z)+vJ.w*amb*(.5+1.2*tip);
    float hue = clamp(s2*.3+.6*smoothstep(.15,-.9,vPos.y)-glow-.3*plate*heart,0.,1.);
    vec3 color = crystal(inner,hue);
    // The skin: grooves break the boxes into threads, the ground edge holds one bright line.
    rough = length(fwidth(N));
    vec3 R = reflect(-V,n), H = normalize(V+KEY), D = normalize(X*c+Y*k);
    float occ = amb*smoothstep(0.,.3,u), sheen = pow(max(0.,1.-dot(H,D)*dot(H,D)),26.)*pow(max(0.,dot(n,H)),5.);
    color += occ*mix(.3,1.,fine)*((.05+.13*smoothstep(.15,.5,size)+.85*fres)*studio(R)*(.2+top.z)+1.1*sheen*smoothstep(.45,.95,top.z+.15*mid.w))*vec3(.95,1.,.86);
    // One long edge is ground to a second facet: it carries the white of the box, combed by the grooves.
    float ground = fine*smoothstep(.66,.69,abs(v)+.05*(low.w-.5))*smoothstep(-.45,.3,dot(Y*vQ.w,KEY))*smoothstep(.02,.2,w);
    vec3 F = normalize(N+Y*vQ.w*.75+X*.25*(mid.w-.5));
    color = mix(color,crystal(.38+.75*key*top.z+.6*glow,hue)*amb,ground*.7);
    color += occ*ground*(2.6*pow(max(0.,dot(F,H)),30.)+.8*studio(reflect(-V,F)))*3.*smoothstep(.35,.95,top.z)*vec3(.95,1.,.84);
    rim *= fine;
    // The long box lies along that facet as one white streak.
    color += occ*ground*smoothstep(.12,.4,u)*smoothstep(.98,.55,u)*smoothstep(.5,.85,top.z+.35*(low.w-.5))*vec3(1.9,2.,1.6)*smoothstep(.05,.3,size);
    float bright = .2+1.15*smoothstep(-.35,.8,dot(normalize(N+Y*vQ.w*1.2),KEY));
    color += (1.+.7*smoothstep(.5,.15,size))*occ*rim*bright*(crystal(1.+.4*glow,hue)*.95+vec3(.95,1.,.75)*bright*bright);
    color += occ*fine*smoothstep(.03+hair,.0,abs(v))*.03/(.03+hair)*.5*crystal(.9*key+.25,hue);
    frag = shot(color,far);
}
