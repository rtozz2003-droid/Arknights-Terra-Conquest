import {Color} from 'three'

const PI=Math.PI,TAU=PI*2
const color=(hex,gain=1)=>new Color(hex).multiplyScalar(gain)
const dark=0x192431,yellow=0xf5ad31,ivory=0xe3ece5
function quad(b,a,p,c,d,tint){
  b.tri(a,p,c,tint)
  b.tri(a,c,d,tint)
}

// Low, wind-cut terraces. Distances are compressed into the orthographic
// camera's visible slice by lowering the terrain towards the horizon.
function height(x,z){
  return -.46+.165*(z+1.5)+.078*Math.sin(x*2.8+z*1.65)+.036*Math.sin(x*5-z*3.5)
}
function escarpment(b,rnd){
  const ground=(i,j)=>{
    const x=i*.194+rnd()*.115,z=-6.49+j*.211+rnd()*.102
    return [x,height(x,z)+rnd()*.018,z]
  }
  const slope=(a,p,c)=>{
    const x=(a[0]+p[0]+c[0])/3,z=(a[2]+p[2]+c[2])/3
    const band=Math.sin(x*3.03+z*1.87)+.37*Math.cos(z*4.3-x*1.4)+Math.cos(x*10.2+z*6)*.19
    const co=band<-.61?0x365968:band<-.28?0x48665c:band<.19?0x647f50:band<.72?0x81934b:0xafad5a
    b.tri(a,p,c,color(co,.89+.22*rnd()))
  }
  let row
  for(let j=0;j<26;j++){
    const next=Array.from({length:62},(_,i)=>ground(i-37,j))
    if(row)for(let i=1;i<next.length;i++){
      slope(row[i-1],row[i],next[i])
      slope(row[i-1],next[i],next[i-1])
    }
    row=next
  }
  // A branching pale road winds down the escarpment, with marker lights.
  for(const branch of [false,true]){
    let pair
    for(let i=0;i<=66;i++){
      const k=i/66,z=branch?-4.18+k*2.82:-6.26+4.87*k
      const x=.53+.47*Math.sin(z*2.5)+.22*Math.cos(4.15*z)-(branch?2.88*k:0)
      const w=(branch?.021:.014)+k*.011
      const next=[x-w,x+w].map(u=>[u,height(u,z)+.023,z])
      if(pair)quad(b,...pair,next[1],next[0],branch?0x96c7c7:0xe3dfa7)
      if(i%6===3)b.box(x+w+.02,next[1][1]+.02,z,.017,.04,.017,0x516061)
      pair=next
    }
  }
  // Low patches of scrub anchor the base of the tall crystals.
  for(let i=0;i<47;i++){
    const x=rnd()*7-4,z=-2.21-rnd()*3.83
    for(let j=0;j<6;j++){
      const u=x+.43*rnd(),v=z+.16*rnd(),s=.016+rnd()*.042
      b.slab(u,height(u,v)+s,v,s*.17,s*1.56,4,0x9aaf61,0x486143,i,5.2)
    }
  }
}

function fan(b,rnd,x,z,s,mirror){
  const y=height(x,z)+.016
  const faces=[0x0f1224,0x1c2939,0x49556d,0x283749,0x121a2b]
  function spike(base,reach,lift,r,depth,rotation){
    const px=x+base*mirror*s,half=.29+rnd()*.28
    const tip=[px+reach*mirror*s,y+lift*s,z+depth*s]
    function point(i,t){
      const angle=rotation+TAU*i/5,rad=r*s*(1-t*.86)
      return [px+t*(tip[0]-px)+rad*Math.cos(angle),y-.107+s*lift*t,z+t*depth*s+rad*Math.sin(angle)]
    }
    for(let i=0;i<5;i++){
      const lo=point(i,0),hi=point(i,half),p=point(i+1,0),q=point(i+1,half)
      quad(b,lo,p,q,hi,color(faces[i],.64))
      b.tri(hi,q,tip,faces[i])
      if(i===1||i===3){
        const glint=[hi[0]+(q[0]-hi[0])*.164,hi[1]+.003,hi[2]+(q[2]-hi[2])*.164]
        b.tri(hi,glint,tip,i===1?0x818ba2:0x697589)
      }
    }
  }
  spike(0,.083,1.04,.121,-.045,.35)
  spike(-.052,-.931,.731,.159,-.034,.14)
  spike(-.048,-.423,.67,.106,.025,.36)
  spike(.059,.317,.781,.145,.055,.76)
  spike(.099,.683,.472,.093,-.08,.43)
  for(let i=0;i<14;i++){
    const side=rnd()-.5
    spike(side*.32,side*.87,.125+rnd()*.49,.047+rnd()*.08,rnd()*.27-.134,rnd())
    const dx=x+side*.64*s,dz=z+rnd()*.107
    b.slab(dx,height(dx,dz)+s*rnd()*.085,dz,.077*s,.178,5,0x404956,0x262b35,i,2.18)
  }
}

export function valley(b,rnd){
  escarpment(b,rnd)
  fan(b,rnd,-1.268,-4.23,.759,1)
  fan(b,rnd,1.331,-4.75,.441,-1)
  fan(b,rnd,-2.619,-3.37,.51,1)
  fan(b,rnd,2.17,-3.25,.667,-1)
}

// A flat painted strip. The deck and its paint share the shadow receiver.
function mark(b,x,y,z,w,d,co,angle=0){
  const at=(u,v)=>[x+Math.cos(angle)*w*u+Math.sin(angle)*d*v,y,z-Math.sin(angle)*w*u+Math.cos(angle)*d*v]
  quad(b,at(-.5,.5),at(.5,.5),at(.5,-.5),at(-.5,-.5),co)
}

function turntable(b,a){
  b.slab(0,-.023,0,1.583,.06,64,0x24303a,dark)
  b.slab(0,-.009,0,1.493,.066,48,0x45515c,0x0c1922)
  b.ring(0,-.006,0,1.459,.026,48,yellow)
  b.ring(0,-.005,0,1.277,.006,48,0x909a9f)
  b.ring(0,-.004,0,1.096,.013,48,0x344049)
  b.ring(0,-.003,0,1.032,.024,48,0x9d4b31)
  for(let i=0;i<48;i++){
    const angle=i*TAU/48,c=Math.cos(angle),s=Math.sin(angle)
    mark(b,c*1.374,-.003,s*1.374,i%3?.041:.087,.012,i%3?0x9c9e9d:ivory,-angle)
    mark(b,c*1.542,-.018,s*1.542,.04,.116,0x111c23,-angle)
    if(i%4)continue
    mark(b,c*1.198,-.002,s*1.198,.022,.379,ivory,-angle)
    b.box(c*1.53,-.013,s*1.53,.108,.048,.164,dark,-angle)
    a.box(c*1.535,.014,s*1.535,.034,.009,.101,i%3?0xfbd26d:0x95edff,-angle)
  }
  for(const x of [-.33,.33]){
    mark(b,x,-.006,0,.038,2.61,0x31404b)
    mark(b,x+.043,-.003,0,.01,2.51,0x85969a)
  }
}

function guardrail(b,a,x,z,w){
  const n=Math.ceil(w/.43)
  for(let i=0;i<=n;i++){
    const u=x+w*(i/n-.5)
    b.box(u,.024,z,.019,.221,.017,dark)
    b.box(u,-.008,z,.037,.064,.034,0x59666d)
    if(i%3===1)a.box(u,.101,z,.017,.023,.025,0xff964a)
  }
  b.box(x,.129,z,w+.02,.014,.015,yellow)
  b.box(x,.054,z,w+.02,.008,.008,0x73858b)
  b.box(x,-.036,z,w+.057,.073,.071,0x344151)
  b.box(x,.003,z,w+.057,.011,.041,0xcda357)
}

function floodlights(b,a,x,z,h){
  b.box(x,.099,z,.135,.315,.155,dark)
  b.box(x,.26,z,.169,.033,.182,0x54616a)
  b.box(x,h/2,z,.04,h,.044,0x2a3947)
  for(let i=0;i<=4;i++)b.box(x,.33+(h-.41)*i/4,z,.054,.028,.059,i%2?0x6f8490:yellow)
  const back=z-.02
  b.box(x,h,back,.167,.233,.049,dark)
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const cx=x+(i-1)*.05,cy=h+(j-1.5)*.051
    b.box(cx,cy,z+.015,.044,.044,.029,0x68737a)
    a.box(cx,cy,z+.032,.032,.032,.013,0xfff5d1)
  }
  b.box(x+.034,h+.18,z,.006,.179,.007,dark)
  a.box(x+.034,h+.269,z,.012,.019,.012,0xff712c)
}

function rim(b,a,side){
  const x=side*1.739
  for(let i=0;i<7;i++){
    const z=-1.26+i*.595
    mark(b,x,-.05,z,.189,.533,dark)
    for(let j=0;j<12;j++)mark(b,x,-.043,z-.234+j*.042,.144,.019,0x46525b)
    if(i%2===0)a.box(x-side*.14,-.043,z,.012,.008,.227,0xaeeaff)
  }
  for(let i=0;i<31;i++)mark(b,x+side*.224,-.043,i*.105-1.49,.042,.124,yellow,side*.83)
  mark(b,x+side*.36,-.052,.176,.046,3.38,ivory)
  mark(b,x+side*.412,-.052,.176,.014,3.38,ivory)
  // Edge service cabinets with recessed handles and running lights.
  for(let i=0;i<3;i++){
    const z=-1.24+i*.34
    b.box(x-.093*side,.049,z,.223,.244,.288,0x334452)
    b.box(x-.093*side,.178,z,.241,.031,.299,0x68808d)
    mark(b,x-.093*side,.196,z,.037,.259,yellow)
    b.box(x-.093*side,.077,z+.149,.111,.053,.018,dark)
    a.box(x-.093*side,.077,z+.161,.083,.014,.008,0xffbd48)
  }
}

export function apron(b,a,rnd){
  // Large recessed plates, inset channels and sparse white registration marks.
  b.box(0,-.283,1.29,11.5,.31,5.879,0x0e1921)
  for(let i=-10;i<=10;i++)for(let j=0;j<9;j++){
    const x=i*.554,z=-1.324+j*.649
    if(x*x+z*z<1.13)continue
    const plate=color(0x3e4a56,.81+rnd()*.28)
    b.box(x,-.106,z,.547,.099,.641,plate)
    for(const side of [-1,1]){
      mark(b,x+.213*side,-.052,z+.287*side,.066,.01,0x78878f)
      mark(b,x+.239*side,-.052,z+.233*side,.016,.016,dark)
    }
  }
  for(const s of [-1,1]){
    guardrail(b,a,s*1.64,-1.593,3.138)
    rim(b,a,s)
    mark(b,s*1.782,-.045,.841,.027,.784,0xc84831,s*.79)
  }
  turntable(b,a)
  floodlights(b,a,1.476,-1.422,.907)
  for(let i=-2;i<=2;i++){
    mark(b,i*.155,-.049,1.84,.055,.377,yellow,.6)
    mark(b,i*.155,-.049,2.199,.055,.167,ivory,.6)
  }
}
