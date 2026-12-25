import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'

// The rest camera uses pixels of the approved 1672 × 941 frame as film coordinates.
export const lens = 1190, surface = -239
export function unproject(x: number, y: number, d: number) {
  return new Vector3((x-836)*d/lens, (470.5-y)*d/lens, -d)
}

// Catmull-Rom loft. Each section specifies the two tangencies in the rest
// camera, then distance to the spine and the transverse radius in world units.
function loft(tile: boolean) {
  const pos: number[] = [], rib: number[] = [], index: number[] = []
  const n = tile ? 24 : 64
  function tube(from: number, to: number, rings: number[][]) {
    const skull = from >= .88
    const steps = tile ? 2 : skull ? 8 : 6
    const count = steps*(rings.length-1)
    for (let i = 0; i <= count; i++) {
      const k = Math.floor(i/steps), t = i/steps-k
      const a = rings[k-1] ?? rings[k], b = rings[k], c = rings[k+1] ?? b, e = rings[k+2] ?? c
      const [ax,ay,bx,by,d,r] = b.map((v,j) => {
        const m = .5*(c[j]-a[j]), h = .5*(e[j]-v), delta = c[j]-v
        return v+t*(m+t*((3*delta-2*m-h)+t*(m+h-2*delta)))
      })
      const center = unproject(.5*(ax+bx),.5*(ay+by),d)
      const start = pos.length/3
      for (let j = 0; j < n; j++) {
        const angle = j*2*Math.PI/n
        const f = .5-.5*Math.cos(angle), z = Math.sin(angle)
        const x = ax+(bx-ax)*f, y = ay+(by-ay)*f
        let depth = d-r*z
        if (skull) {
          // Flatter crown, broad masseter, recessed naris and the eye's domed spectacle.
          const eye = ((x-1265)/34)**2+((y-257)/32)**2
          const nose = ((x-1053+(y-357)*.62)/14)**2+((y-357)/23)**2
          const lip = (y-424+.00085*(x-1080)**2)/6
          depth += z*(18*Math.exp(-nose) + 6*Math.exp(-lip*lip)
            + 13*Math.exp(-eye*.77) - 32*Math.exp(-eye*1.54)
            - r*(.067*Math.cos(3.7*(f-.61)) + .075*Math.exp(-110*(f-.66)**2)))
        }
        pos.push((x-836)*depth/lens, (470.5-y)*depth/lens, -depth)
        rib.push(center.x,center.y,center.z,from+(to-from)*i/count)
        if (i) {
          const u = start+j, v = start+(j+1)%n
          index.push(u-n,v-n,u,u,v-n,v)
        }
      }
    }
  }
  function geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos,3))
    g.setAttribute('rib', new Float32BufferAttribute(rib,4))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  return { tube, geometry }
}

export function python(tile: boolean) {
  const g = loft(tile)
  // One length coordinate carries each contraction through the hidden bends.
  g.tube(0,.17,[
    [-96,429,-110,1190,504,165], [0,438,37,1154,524,161],
    [127,448,208,1066,554,158], [235,455,333,988,593,158],
    [322,468,420,890,644,157], [391,480,493,791,706,153],
    [462,496,550,700,775,141], [509,510,566,623,834,116],
    [542,538,559,569,888,77], [552,552,553,553,937,39],
  ])
  g.tube(.17,.325,[
    [555,571,474,670,1026,110], [536,501,414,578,1129,131],
    [493,451,360,523,1269,137], [425,409,285,501,1425,143],
    [335,368,212,474,1605,146], [235,334,146,450,1762,147],
    [183,298,112,399,1995,146], [174,263,84,349,2190,136],
    [202,254,108,299,2376,110],
  ])
  g.tube(.325,.455,[
    [121,295,193,370,2423,124], [172,262,203,359,2544,129],
    [235,253,263,377,2732,130], [318,261,330,399,2880,130],
    [485,286,510,423,3031,132], [625,306,631,433,3221,126],
    [755,337,721,441,3340,124], [879,366,845,431,3374,110],
  ])
  g.tube(.455,.59,[
    [481,395,511,600,1520,141], [575,384,615,563,1641,142],
    [667,375,701,530,1786,139], [752,367,775,493,1961,137],
    [814,366,843,469,2134,134], [894,364,920,446,2283,126],
    [917,342,958,404,2466,108], [884,321,940,348,2693,78],
  ])
  // The upright coil masquerades as the central spruce.
  g.tube(.59,.7,[
    [361,444,566,488,1383,119], [355,367,554,382,1367,117],
    [362,269,549,269,1353,111], [369,152,552,152,1330,106],
    [380,26,555,26,1315,101], [388,-98,560,-98,1306,99],
  ])
  g.tube(.7,.77,[
    [825,399,780,378,3310,110], [770,347,742,315,3380,100], [824,294,742,279,3521,120],
    [868,281,779,250,3830,129], [953,265,913,218,4128,116],
    [1042,253,1038,206,4510,94],
  ])
  g.tube(.77,.865,[
    [1302,163,1334,221,2670,106], [1354,115,1410,247,2341,153],
    [1430,71,1510,218,2120,152], [1527,37,1583,204,1960,147],
    [1654,5,1697,182,1833,140], [1756,-23,1792,146,1803,140],
  ])
  // Neck, jaws and snout, swept from the hidden nape towards the front of the lens.
  g.tube(.88,1,[
    [1784,158,1831,311,1692,141], [1651,144,1729,307,1664,148],
    [1574,128,1612,312,1616,153], [1492,120,1550,329,1548,163],
    [1407,124,1507,347,1480,172], [1349,135,1447,369,1418,178],
    [1287,155,1371,398,1364,183], [1245,170,1310,416,1338,181],
    [1197,198,1259,430,1317,176], [1150,224,1214,443,1298,168],
    [1110,247,1166,454,1282,156], [1081,264,1135,461,1269,142],
    [1071,276,1104,464,1254,132], [1066,289,1073,462,1231,120],
    [1036,309,1044,454,1211,102], [1012,326,1021,439,1198,85],
    [995,341,1005,420,1190,58], [987,356,992,391,1187,29],
    [986,366,986,367,1186,1],
  ])
  return g.geometry()
}

export function trunks(tile: boolean) {
  const g = loft(tile)
  // The bends pass behind four real occluders and in front of the distant stands.
  g.tube(0,0,[
    [1636,-40,1835,-40,1049,106], [1618,74,1848,74,1048,110],
    [1590,166,1860,166,1043,117], [1570,274,1872,274,1032,122],
    [1539,369,1882,369,1021,131], [1496,459,1894,459,1007,137],
    [1448,530,1897,530,998,150], [1401,583,1897,583,985,162],
    [1292,661,1897,661,967,161], [1159,744,1878,744,932,153],
    [1282,765,1878,765,905,135], [1537,781,1868,781,892,117],
  ])
  g.tube(0,0,[
    [-111,-90,139,-90,1573,150], [-97,80,137,80,1549,146],
    [-109,243,131,243,1528,143], [-120,342,132,342,1510,148],
    [-139,435,144,435,1493,160], [-182,551,181,551,1464,179],
  ])
  g.tube(0,0,[
    [819,-50,871,-50,1795,47], [816,164,871,164,1783,48],
    [811,302,885,302,1750,54], [806,436,890,436,1720,61],
    [791,536,902,536,1682,82], [765,584,921,584,1634,94],
    [691,616,1000,616,1590,128], [623,683,1083,683,1518,132],
  ])
  g.tube(0,0,[
    [644,-69,699,-69,2360,64], [635,154,697,154,2345,64],
    [629,327,693,327,2327,68], [616,463,707,463,2281,90],
  ])
  return g.geometry()
}
