import { CanvasTexture, LinearMipmapLinearFilter } from 'three'

// A seed-grown spray for each radial bough. Mip filtering keeps distant needles
// together. White at the tips records how much backlight reaches the needles.
export function needles() {
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=512
  const c=canvas.getContext('2d')!
  c.lineCap='round'
  let seed=57031
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function twig(x:number,y:number,u:number,v:number,w:number,light:number) {
    const f=Math.round(255*light)
    c.strokeStyle='rgb('+f+','+f+','+f+')'
    c.lineWidth=w
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.stroke()
  }
  const stem=(x:number)=>165+47*Math.sin(x*.0045)+11*Math.sin(x*.0098)
  for(let j=0;j<110;j++){
    const x=9*j
    twig(x,stem(x),x+10,stem(x+10),17-.014*x,.12)
  }
  for(let j=0;j<61;j++) {
    const x=19+j*15.6+rand()*9,y=stem(x)
    const s=j%4?1:-1
    const len=(s>0?261:148)*(.5+rand()*.58)*(1.07-x*.00085)
    const dx=len*(.13+.6*rand()),dy=len*s
    const shade=Math.min(1,(s<0?.5:.1)+rand()*.48)
    for(let i=0;i<14;i++) {
      const a=i/14
      const p=x+dx*a,q=y+a*dy
      twig(p,q,p+dx/13,q+dy/13,1+6*(1-a),shade*.53)
      for(const b of [-1,1]) {
        const size=(1-a*.58)*(.21+rand()*.3)
        const u=size*(.6*dx+b*.59*dy), v=size*(.68*dy-b*.42*dx)
        twig(p,q,p+u,q+v,2.4,shade)
        for(let k=0;k<16;k++){
          const f=k/16, sign=k%2?1:-1
          const h=rand()*.41+.1
          const m=p+u*f,n=q+v*f
          twig(m,n,m+h*(.5*u+sign*.39*v),n+h*(.38*v-sign*.5*u),1.12+rand(),shade*(.51+.49*rand()))
        }
      }
    }
  }
  const mask=new CanvasTexture(canvas)
  mask.minFilter=LinearMipmapLinearFilter
  mask.flipY=false
  return mask
}
