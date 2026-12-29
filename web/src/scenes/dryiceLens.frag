
uniform sampler2D uSrc;
out vec4 pixel;
void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 pt=(2.*uv-1.)*span();
  vec4 sample0=texture(uSrc,uv);
  vec3 col=sample0.rgb;
  if(sample0.a==0.) col+=beam(pt.y-origin());
  if(sample0.a>.01 && sample0.a<.1) {
    vec2 d=.57/uRes;
    vec3 box=texture(uSrc,uv+d).rgb+texture(uSrc,uv-d).rgb;
    box+=texture(uSrc,uv+d*vec2(1.,-1.)).rgb+texture(uSrc,uv+d*vec2(-1.,1.)).rgb;
    col=mix(col,.25*box,.39);
  }
  if(abs(uv.x-.5)>.26 && abs(uv.y-.5)>.13 && (uv.y-.5)*(uv.x-.5)<0.) {
    vec4 sum=vec4(0.);
    float phi=6.28*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec2 angle=vec2(cos(phi),sin(phi));
    for(int i=0;i<52;i++) {
      float r=2.25*sqrt(float(i))/941.;
      vec4 tap=texture(uSrc,uv+angle*r*vec2(uRes.y/uRes.x,1.));
      sum+=tap;
      angle=mat2(-.737,.676,-.676,-.737)*angle;
    }
    col=mix(col,sum.rgb/52.,smoothstep(.0,.82,sum.a/52.+sample0.a*.71));
  }
  col+=silver*spray()*(.54*bell(length(pt-vec2(0.,origin()))/33.)+.066*bell(pt.x/77.));
  pixel=vec4(col,1.);
}
