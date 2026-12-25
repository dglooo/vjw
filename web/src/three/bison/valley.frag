uniform sampler2D uArt;
uniform mat4 uBody;
uniform float uClock,uFlow,uOpen,uRise,uSpan;
in vec2 vUv;
out vec4 frag;
vec3 art(vec2 q){return texture(uArt,q/vec2(1672.,941.)).rgb;}
float sq(float x){return x*x;}
void main(){
    float x = vUv.x, y = vUv.y;
    float t = uClock;
    vec2 drift = vec2(.16*uFlow,.021*t);
    vec3 fog = vec3(.294,.348,.393);
    float edge = max(0.,abs(x-836.)-689.);
#ifdef NEAR
    vec2 q = vUv;
    // Keep the out-of-focus boughs at the outer edge of a wide lens.
    q.y = 940.-abs(y-940.);
    float side = sign(x-836.);
    float e = abs(x-836.);
    vec3 grove = mix(art(q),art(q-vec2(622.*side,0.)),smoothstep(429.,665.,e));
    vec2 outer = q-vec2(side*max(0.,.5*uSpan-806.),0.);
    float border = abs(outer.x-836.);
    vec3 trees = mix(grove,art(outer),smoothstep(392.,552.,border));
    trees *= 1.-.87*smoothstep(788.,882.,border);
    float mist = cloud(q*vec2(.0051,.033)+drift*1.6)-.5;
    float bank = smoothstep(680.,739.,y + 13.*mist);
    float clear = smoothstep(710.,737.,y+4.*mist);
    vec3 vapor = fog*(.74+.21*bank+.52*mist);
    trees = mix(vapor,trees,clear);
    float veil = exp2(-sq((y-774.+21.*sin(.011*x))/72.));
    trees += veil*(.115*mist+.017*uOpen)*fog*2.;
    trees *= 1.-.7*smoothstep(890.,1110.,y);
    float fogHeight = y+54.*mist+16.*sin(x*.014+t*.55);
    float cover = smoothstep(543.,758.,fogHeight);
    cover = max(cover,.32*smoothstep(494.,705.,fogHeight+35.*mist));
    float driftbank = smoothstep(438.,637.,fogHeight+20.*sin(x*.022+t*.31));
    cover = max(cover,(1.-uRise)*.71*driftbank*smoothstep(428.,482.,y));
    frag = vec4(trees,max(cover,bank));
#else
    vec2 local = transpose(mat2(uBody))*(vec2(x-836.,470.5-y)-uBody[3].xy);
    vec2 p = vec2(836.+local.x,470.5-local.y);
    float ridge = 72.+.00064*sq(min(970.,p.x)-900.);
    ridge = min(ridge,430.-.492*p.x+max(0.,p.x-451.));
    ridge += max(0.,p.x-961.)*.48;
    ridge = mix(ridge,249.,smoothstep(1200.,1420.,x));
    float wind = cloud(vUv*.016+drift);
    float veil = cloud(vUv*vec2(.005,.014)-drift*.39);
    float vapor = .66*wind+.34*veil;
    float corona = exp2(-abs(p.y-ridge-6.-26.*(vapor-.5))/36.)*(1.-smoothstep(984.,1416.,x));
    vec3 sky = mix(vec3(.084,.123,.151),vec3(.022,.045,.068),smoothstep(100.,1390.,x));
    sky += .09*(vapor-.32);
    float blizzard = exp2(-sq((x-782.)/606.)-sq((y-214.+68.*veil)/181.));
    sky += (1.-uRise)*blizzard*vec3(.095,.14,.164)*smoothstep(.21,.78,vapor);
    sky += mix(vec3(.49,.56,.65),vec3(.77,.63,.57),smoothstep(866.,1120.,x))*corona*(.19+.67*wind);
    float slit = exp2(-sq((x-1120.)/262.));
    float copper = exp2(-abs(y-551.+16.*(vapor-.51))*.016)*slit;
    sky += vec3(.9,.58,.391)*copper*(.49+.49*wind);
    sky += vec3(.27,.15,.08)*exp2(-sq((x-1350.)/279.)-sq((y-436.)/88.))*(.19+.66*veil);
    sky += vec3(.58,.38,.236)*slit*exp2(-sq((y-551.+4.*sin(x*.053)+12.*(vapor-.52))/5.));
    vec2 corner = vUv + vec2(.5*(uSpan-1672.) + 3.1*sin(.88*t),1.7*sin(1.31*t));
    corner.y += max(0.,(1630.-uSpan)*.67);
    float margin = min(558.-corner.x, 285.-.335*corner.x-corner.y);
    float inside = (1.-smoothstep(245.,342.,corner.y)) * smoothstep(-42.,51.,margin);
    vec3 needles = art(max(vec2(0.),corner));
    sky = mix(sky,needles,inside);
    float mx = 1195.+abs(mod(x-717.,956.)-478.);
    vec3 hills = art(vec2(mx,y));
    float horizon = 555.+9.*sin(.018*x)+4.*(wind-.5);
    float mountains = smoothstep(horizon-21.,horizon+14.,y);
    float shadow = 1.-smoothstep(800.,1120.,x);
    hills = mix(hills,fog*.54,shadow*.87);
    sky = mix(sky,hills,mountains);
    float low = smoothstep(581.,729.,y+31.*(wind-.5));
    sky = mix(sky,fog*(.52+.93*veil),low*(.64+.32*shadow));
    frag = vec4(sky*(1.-.38*smoothstep(30.,343.,edge)),1.);
#endif
}
