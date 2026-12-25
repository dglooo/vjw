import { BufferGeometry, Float32BufferAttribute } from 'three'
import { smooth } from '../../scenes/flight'
import { incline, stride } from './wave'

const { cos, sin, PI, max } = Math

// Dressmaker's sections in metres. One bind mesh feeds five skeletal poses.
export function figure(tile: boolean) {
  const points: number[] = [], stitch: number[] = [], index: number[] = []
  const fine = tile ? 12 : 32
  function loop(n: number, i: number, kind: number, bone: number, sample: (a: number) => number[]) {
    const base = points.length/3
    for (let j=0; j<n; j++) {
      const [x,y,z,hang=0,seed=0] = sample(2*PI*j/n)
      points.push(x,y,z)
      stitch.push(bone,kind,hang,seed)
      if (!i) continue
      const a = base+j, b = base+(j+1)%n
      index.push(a-n,a,b,b,b-n,a-n)
    }
  }
  function cut(kind: number, bone: number, z: number, rows: number[][], n = fine) {
    for (const [i,[y,r,w,x=0]] of rows.entries()) {
      loop(n,i,kind,bone,a => [x+r*cos(a),y,z+w*sin(a)])
    }
  }
  const dress = [
    [.191,.385,.207,-.009],[.201,.39,.208,-.009],[.224,.396,.215,-.008],
    [.235,.398,.214,-.014],[.288,.39,.22],[.36,.372,.224,.011],
    [.447,.35,.217,.017],[.536,.319,.204,.02],[.63,.282,.197,.017],
    [.715,.248,.192,.015],[.805,.208,.182,.006],[.882,.165,.176],
    [.949,.146,.169],[1.018,.127,.15],[1.077,.114,.144],
    [1.124,.107,.139],[1.14,.113,.146],[1.176,.11,.143],[1.212,.115,.144,.004],
    [1.254,.124,.154,.009],[1.29,.138,.163,.014],[1.32,.146,.168,.016],
    [1.356,.143,.173,.014],[1.396,.122,.18,.004],[1.442,.104,.189],
    [1.466,.092,.178],[1.48,.078,.146],[1.496,.075,.096],[1.504,.068,.062],
  ]
  for (const [i,[h,r,w,x=0]] of dress.entries()) {
    const bone = h<1.48 ? max(0,(h-.94)/.09) : 6+(h-1.48)/.065
    loop(tile?36:104,i,0,bone,a => {
      const t = sin(h*4.8+a)+.33*sin(a*6-h*13)
      const fold = .085*sin(9*a+t)+.044*sin(17*a+2*t)+.027*sin(28*a-t)
      const f = 1+fold*(1-.61*smooth((h-.72)/.46))
      const hem = (.052*cos(a)-.012*cos(2*a)+.042*fold)*smooth((.7-h)/.51)
      return [x+r*f*cos(a),h+hem,w*f*sin(a)]
    })
  }
  cut(1,6,0,[[1.43,.072,.062],[1.5,.063,.059],[1.55,.053,.048],[1.626,.06,.055]])
  for (let k=0; k<2; k++) {
    const s = k*2-1, foot = stride*s, dy = incline*foot
    // Sole, instep and boot shaft overlap the ankle hinge.
    const boot = [[-.022,.123,.051,.047],[.014,.128,.057,.046],[.038,.121,.056,.046],
      [.056,.095,.053,.024],[.081,.063,.05],[.119,.056,.055],[.153,.061,.054]]
    cut(3,18,.084*s,boot.map(([h,r,w,x=0])=>[h+dy,r,w,x+foot]))
    cut(3,14+2*k,.084*s,[.085,.176,.296,.41,.512,.59].map((y,i) => {
      const r = [.048,.049,.068,.079,.067,.056][i]
      return [dy+y,r,r*.91,foot]
    }))
    cut(3,15+2*k,.084*s,[[.419,.059,.061,foot],[.541,.079,.071,foot],
      [.76,.102,.09,foot],[.949,.102,.093,foot]])
    const j=8+3*k, z=.175*s
    const sleeve = [[.897,.071],[.905,.072],[.929,.067],[.95,.06],[1.02,.065],
      [1.101,.07],[1.121,.067],[1.136,.078],[1.164,.071],[1.316,.079],
      [1.399,.084],[1.445,.078],[1.475,.057],[1.491,.028],[1.495,.003]]
    for (const [i,[h,r]] of sleeve.entries()) {
      loop(fine,i,6,j+smooth((1.174-h)/.093),a => {
        const f = r*(1+.079*sin(7*a+8*h)+.039*cos(11*a-h*37))
        const cuff = .012*sin(3*a)*smooth((1-h)/.085)
        return [f*cos(a),h+cuff,z+f*.934*sin(a)]
      })
    }
    cut(1,j+1,z,[[.853,.026,.021],[.89,.031,.023],[.933,.039,.034]])
    cut(1,j+2,z,[[.775,.033,.014,.004],[.792,.038,.018,.005],
      [.824,.036,.019,.005],[.864,.027,.02],[.888,.024,.019]])
    for (let f=0; f<4; f++) {
      const x=.031-f*.019, h=.702+[.008,0,.005,.021][f]
      cut(1,j+2,z,[
        [h,.003,.004,x-.004],[h+.004,.006,.006,x-.003],[h+.02,.007,.007,x+.001],
        [.761,.008,.008,x+.002],[.79,.009,.009,x*.9],
      ],tile?5:10)
    }
    cut(1,j+2,z-.012*s,[[.749,.005,.005,.056],[.756,.009,.008,.057],
      [.781,.01,.01,.055],[.811,.014,.012,.043],[.836,.015,.015,.024]],12)
    // Ear, brow and closed lids.
    cut(1,7,s*.07,[[1.584,.006,.005,-.006],[1.596,.015,.009,-.012],
      [1.621,.017,.012,-.01],[1.634,.012,.009,-.009],[1.638,.005,.006,-.009]],14)
    cut(4,7,s*.036,[[1.632,.004,.009,.087],[1.635,.006,.019,.088],
      [1.637,.003,.017,.087]],12)
    cut(4,7,s*.037,[[1.644,.003,.018,.088],[1.648,.006,.023,.088],
      [1.651,.003,.016,.086]],12)
  }

  // Profile from jaw to crown. The bridge of the nose rises between the eyelids.
  const skull = [
    [1.517,.011,.013,.074],[1.522,.023,.024,.068],[1.534,.048,.043,.048],
    [1.545,.066,.05,.029],[1.551,.076,.054,.025],[1.556,.074,.057,.024],
    [1.561,.081,.059,.022],[1.568,.078,.059,.02],[1.581,.084,.061,.013],
    [1.586,.086,.062,.013,.015],[1.593,.088,.065,.012,.028],
    [1.603,.089,.068,.012,.022],[1.618,.09,.07,.009,.017],
    [1.634,.091,.072,.006,.009],[1.643,.096,.073,.005,.005],
    [1.651,.099,.075,.004],[1.68,.098,.078,0],[1.698,.092,.075,-.004],
    [1.715,.083,.07,-.005],[1.739,.058,.055,-.008],[1.749,.033,.03,-.008],
    [1.753,.002,.002,-.009],
  ]
  for (const [i,[y,r,w,x,nose=0]] of skull.entries()) {
    loop(tile?20:56,i,1,7,a=>[x+r*cos(a)+nose*max(0,cos(a))**48,y,w*sin(a)])
  }
  cut(4,7,0,[[1.555,.001,.018,.1],[1.557,.002,.021,.101],[1.559,.001,.017,.1]])
  cut(3,7,0,[[1.551,.031,.035,-.045],[1.585,.056,.061,-.047],[1.629,.07,.074,-.042],
    [1.68,.09,.083,-.022],[1.705,.094,.081,-.009],[1.721,.088,.077,-.007],
    [1.743,.069,.064,-.008],[1.757,.044,.041,-.01],[1.765,.003,.004,-.011]])
  // Wet locks grow out of the cranium in local space. The shader attaches
  // each root to the skull, then hangs the rest of the fibre in world gravity.
  const locks = tile?29:124
  for (let i=0; i<locks; i++) {
    const phase = i*13.3, a = 1.18 + (i*.618034%1)*3.93
    const r = i%5===0 ? .011 : .0032+.0029*(.5+.5*cos(phase))
    const len = .406 + .162*sin(phase*.36) + .081*cos(phase*.73)
    const h = 1.621+.105*(.5+.5*cos(phase*.82))
    const x = -.024+.086*cos(a), z = .075*sin(a)
    const n = tile ? 7 : 24
    for (let j=0; j<=n; j++) {
      loop(tile?3:5,j,2,7,b=>{
        const t = j/n, radius = r*(1.12-.82*t**1.9)
        return [x+radius*cos(b),h,z+radius*sin(b),t*len,phase]
      })
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setAttribute('stitch',new Float32BufferAttribute(stitch,4))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
