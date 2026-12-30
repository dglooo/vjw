#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes,uSize;
uniform vec4 uFeet;
uniform float uTime;
out vec4 outColor;
float random(vec2 p) {
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float water(vec2 p) {
  vec2 f=fract(p), j=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(random(j),random(j+vec2(1,0)),f.x),
    mix(random(j+vec2(0,1)),random(j+1.),f.x),f.y);
}
vec3 sampleAt(vec2 p){
  return texture(uSrc,(p-vec2(836.,470.5))*vec2(1.,-1.)/uSize+.5).rgb;
}
void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=(uv-.5)*vec2(1.,-1.)*uSize+vec2(836.,470.5);
  vec4 image=texture(uSrc,uv);
  vec3 col=image.rgb;
  if(image.a>.01){
    vec2 texel=1.68/uRes;
    float a=texture(uSrc,uv+vec2(-texel.x,texel.y*.41)).a;
    float b=texture(uSrc,uv+vec2(texel.x,texel.y*.41)).a;
    float c=texture(uSrc,uv+vec2(0.,texel.y)).a;
    float l=clamp(image.a-a,0.,1.);
    float r=clamp(image.a-b,0.,1.);
    vec3 tint=mix(vec3(1.,.098,.128),vec3(.255,.518,1.),smoothstep(718.,941.,p.x));
    float ragged=.69+.31*water(p/vec2(3.,8.));
    col+=tint*ragged*(.72*(l+r)+.55*max(0.,image.a-c));
  }
  float grain=random(gl_FragCoord.xy);
  if(p.y>669.) {
    vec2 q=p-vec2(836.,761.);
    float y=max(0.,q.y);
    float r=water(p/vec2(41.,3.6)-vec2(0.,2.)*uTime);
    float n=water(p/vec2(10.,1.93)+vec2(0.,1.4)*uTime);
    float f=.65*r+.35*n;
    float w=length((p-vec2(p.x<836.?uFeet.x:uFeet.z,761.))*vec2(.075,.57));
    float ring=sin(w-5.*uTime+.83*r);
    float slope=f-.53+.18*ring*exp2(-.072*w);
    vec2 v=vec2(p.x+slope*(17.+y*.48),760.-y*.95+(.26+1.3*slope)*min(y,192.)-24.*n);
    vec3 reflection=sampleAt(v);
    vec3 tint=mix(vec3(1.,.034,.099),vec3(.115,.437,1.),smoothstep(793.,988.,p.x));
    float white=pow(max(0.,slope+.39),5.);
    float halo=exp2(-.00044*q.y*q.y);
    float crest=halo*(.33+r+.33*ring);
    float glint=pow(f,5.)*(.21+.86*crest)+white*(1.14+crest);
    vec3 floorCol=reflection*(.13+.84*r)+tint*(glint+.026*halo);
    col=mix(col,floorCol,smoothstep(754.,781.,p.y+7.*n));
    col+=smoothstep(675.,760.,p.y)*crest*tint*glint*(1.-image.a);
    col+=tint*exp2(-w*.16)*(.17+9.*glint)*(1.-image.a);
  }
  float vig=1.-.39*smoothstep(.42,.66,length(uv-.5));
  col=col*vig+(grain-.5)*(.015+.14*col);
  outColor=vec4(max(vec3(0.),col),1.);
}
