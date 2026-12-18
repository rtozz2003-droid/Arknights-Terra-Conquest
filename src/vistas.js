import {Color} from 'three'
import {Batch,dice} from './scenery.js'

// The playable plateau stands above a continuous basin. All of this scenery
// is baked into the existing two static batches, separate from the pick grid.
const tau=2*Math.PI
const mix=(c,d,t)=>new Color(c).lerp(new Color(d),Math.max(0,Math.min(1,t)))
const shade=(c,v)=>new Color(c).multiplyScalar(v)
const themes={
  // Cliff crown, lower strata, basin, water or valley floor, accents, local paint
  classic:[0x648d63,0x364b52,0x24455b,0x23868b,0xffbf59,0xb0cdac],
  volcano:[0x66404a,0x332534,0x381f32,0xc64a2b,0xff963f,0xaa6252],
  polar:[0x93b7cb,0x425e7a,0x23374e,0x377899,0xffac55,0xa3c9dd],
  storm:[0xab734a,0x6d4940,0x413347,0x835244,0xffc57b,0xd79a63],
  shoal:[0x307678,0x1e4157,0x0d2339,0x115b72,0x68ffde,0x6dbabb],
  abyss:[0x49395e,0x282442,0x18142d,0x563197,0xe492ff,0x8172ac],
  thunder:[0x4f6977,0x30384e,0x17283d,0x234868,0x68d8ff,0x7e98a4]
}
const steel=0x273645,black=0x152435,zinc=0x637480,trim=0xe8a230

// Colored vertices allow large surfaces to roll off into mist even with the
// fog disabled in preview renders. The base of a cliff always stays in shade.
function triangle(b,A,B,C){
  for(const {x,y,z,c} of [A,B,C]){
    b.positions.push(x,y,z)
    b.colors.push(c.r,c.g,c.b)
  }
}
const point=(x,y,z,c)=>({x,y,z,c:new Color(c)})
function beam(b,x,y,z,X,Y,Z,r,color){
  const u=X-x,v=Y-y,w=Z-z,len=Math.hypot(u,v,w)
  if(len<1e-4)return
  const H=Math.hypot(u,w)
  const ax=H?w/H:1,az=H?-u/H:0
  const bx=az*v/len,by=H/len,bz=-ax*v/len
  const p=(i,j,k)=>[x+i*u+r*(ax*j+bx*k),y+i*v+r*by*k,z+i*w+r*(az*j+bz*k)]
  const corners=[[-1,-1],[-1,1],[1,1],[1,-1]]
  for(let i=0;i<4;i++){
    const a=corners[i],d=corners[(i+1)%4]
    const s=p(0,...a),e=p(1,...a),q=p(0,...d),t=p(1,...d)
    b.tri(s,e,q,color);b.tri(q,e,t,color)
  }
}

export function drawVistas(b,a,map,p,group){
  const {id,cols,rows}=map
  const rotors=[]
  const [cap,stone,basin,pool,lamp,paint]=themes[id]
  const seed=cols*47+rows*31+id.charCodeAt(1)
  const rnd=dice(seed)
  const W=cols*.75+.25,D=(rows+.5)*.8660254
  const fans=[[W+4.73,-.16,1.82,1.02],[W-.92,-.18,D+4.69,.81],[-4.94,-.24,D+4.11,.62]]
  const polar=id==='polar',lava=id==='volcano',forest=id==='classic'
  const ruins=id==='storm',rift=id==='abyss'||id==='shoal',electric=id==='thunder'
  const river=forest||polar||lava,sky=new Color(p[0])
  const drift=(x,z)=>Math.max(0,Math.abs(x)-W,Math.abs(z)-D)
  const haze=(co,x,z)=>mix(co,sky,Math.max(0,drift(x,z)-5)/10)
  // A low valley beyond the table edge. The banks break into wedges, with
  // the central waterway flowing off both ends into the distance.
  const grid=[]
  for(let i=0;i<=22;i++){
    const row=[]
    for(let j=0;j<=22;j++){
      const x=(j-11)*(W+17)/11+rnd()*.83,z=(i-11)*(D+17)/11+rnd()*.83
      const d=drift(x,z),g=Math.min(1,d*.63)
      const vein=rift||electric?.5+.5*Math.sin(z*1.7+x*.54):0
      const base=mix(basin,pool,vein*.45)
      const c=haze(shade(base,(.66+rnd()*.47)*(.49+g*.51)),x,z)
      row.push(point(x,-1.54+g*rnd()*.44,z,c))
    }
    grid.push(row)
    if(i)for(let j=1;j<=22;j++){
      const last=grid[i-1]
      triangle(b,row[j-1],row[j],last[j]);triangle(b,row[j-1],last[j],last[j-1])
    }
  }
  if(river)for(const s of [-1,1]){
    // Run the distant channel below the irregular lip of the board so the
    // open inlets reveal water instead of a straight cut through the basin.
    let prev=Array.from({length:5},(_,k)=>
      point((k-2)*1.14,-.97-.061*Math.abs(k-2),s*(D-4.8+Math.abs(k-2)*.6),shade(pool,.39)))
    for(let j=0;j<=14;j++){
      const d=j*1.34-.85,z=s*(D+d)
      const line=[]
      for(let k=-2;k<=2;k++){
        const x=k*(1.25+Math.min(4,j)*.17)+(j?rnd()-.5:0)
        const y=-.66-.028*j+(k===0?.035:0)
        const c=haze(shade(pool,(.58+.36*rnd())*(1-.14*Math.abs(k))),x,z)
        line.push(point(x,y,z,c))
      }
      if(prev)for(let i=1;i<5;i++){
        triangle(a,prev[i-1],prev[i],line[i]);triangle(a,prev[i-1],line[i],line[i-1])
      }
      if(j&&j<9)for(let i=0;i<4;i++){
        const x=(rnd()-.5)*4.7
        b.box(x,-.63-.028*j,z-s*rnd(),.12+rnd()*.58,.013,.024+rnd()*.038,
          haze(mix(pool,lava?lamp:0x96d6d5,.22+rnd()*.27),x,z),.1)
      }
      if(j&&j<7&&polar){
        // Stranded pieces of shelf ice along alternate banks.
        const x=(j%2?1:-1)*1.62
        b.slab(x,-.55-.028*j,z,.59,.22,5,0x72a4b8,0x477890,j,1.13,.63)
        b.slab(x-.44,-.55-.028*j,z+.39,.28,.22,5,0x84b3c3,0x426484,j,1.13,.73)
      }
      prev=line
    }
  }

  // Asymmetric slabs with continuous strata and bevels. Distinct heights
  // keep the snow ledges, eroded sandstone and basalt away from the tile grid.
  function ledge(x,z,y,r,w,top,weather){
    const n=ruins?8:6,angle=rnd()*tau
    const local=dice(Math.floor(3378*x+138*z))
    const crown=haze(shade(top,(.75+rnd()*.36)*(polar||ruins?.62:forest?.92:.81)),x,z)
    const wall=haze(mix(stone,crown,.16),x,z)
    const rim=haze(mix(crown,paint,polar?.27:.16),x,z)
    const foot=haze(shade(stone,.41),x,z)
    const lip=polar?.115:ruins?.24:.083
    const center=point(x,y+.032,z,shade(crown,1.12))
    const rings=[]
    for(let i=0;i<n;i++){
      const rad=i/n*tau+angle,len=.83+rnd()*.17
      const dx=Math.cos(rad)*r*len,dz=Math.sin(rad)*w*len
      const level=y-rnd()*(ruins?.055:.16)
      const column=[
        point(x+dx*.86,level,z+dz*.86,shade(crown,.68+.18*dx/r)),
        point(x+dx,level-lip,z+dz,rim),
        point(x+dx*1.025,level-lip-.12,z+dz*1.025,wall)
      ]
      if(ruins&&r>.8)column.push(
        point(x+dx*.93,level-.55,z+dz*.93,shade(wall,.92)),
        point(x+dx,level-.64,z+dz,mix(wall,paint,.32))
      )
      column.push(point(x+dx*1.19,-2.24,z+dz*1.19,foot))
      rings.push(column)
    }
    for(let i=0;i<n;i++){
      const l=rings[i],q=rings[(i+1)%n]
      triangle(b,center,q[0],l[0])
      for(let j=1;j<l.length;j++){
        triangle(b,l[j-1],q[j-1],l[j]);triangle(b,l[j],q[j-1],q[j])
      }
    }
    // Fit surface detail to the sloping crown with barycentric coordinates.
    // Mineral veins on fractured rock, patches of turf, wind streaks in snow.
    if(drift(x,z)<7.9&&r>.59&&local()<.76){
      const i=Math.floor(local()*n),l=rings[i][0],q=rings[(i+1)%n][0]
      const surface=(u,v)=>[x+(l.x-x)*u+(q.x-x)*v,
        center.y+.008+(l.y-center.y)*u+(q.y-center.y)*v,z+(l.z-z)*u+(q.z-z)*v]
      const seam=mix(crown,lava?0xff772e:rift?0xbc86ff:forest?0x9eae6b:paint,lava?.29:.26)
      if(lava||rift||electric){
        const f=local()*.31+.12
        const ink=mix(seam,lamp,.13)
        b.tri(surface(.02,.07),surface(.1,.2),surface(.41,f),seam)
        b.tri(surface(.41,f),surface(.32,f+.045),surface(.47,.49),ink)
        b.tri(surface(.35,f),surface(.29,f-.05),surface(.76,.15),seam)
      }else{
        const d=local()*.16
        b.tri(surface(.06,.16),surface(.23,.07),surface(.45+d,.33),seam)
        b.tri(surface(.06,.16),surface(.19,.32),surface(.45+d,.33),shade(seam,.91))
        b.tri(surface(.15,.48),surface(.19,.52),surface(.45,.44),seam)
        if(forest&&local()<.72){
          const [gx,gy,gz]=surface(.22,.26)
          for(let k=0;k<7;k++){
            const rx=local()*.29-.145,rz=local()*.22-.11
            b.tri([gx+rx,gy-.02,gz+rz],[gx+rx+.042,gy-.02,gz+rz],
              [gx+rx*1.25-.047,gy+.086+local()*.147,gz+rz*1.41],k%3?0x516e42:0xbeae6d)
          }
        }
      }
    }
    if(weather&&y>-.7){
      if(forest||polar){
        const count=polar?2:r>1.28?3:2
        for(let i=0;i<count;i++){
          const u=x+(local()-.5)*r,v=z+(local()-.5)*w
          const h=(i?.68+local()*.63:1.5+local()*.67)*(polar?.86:1)
          const leaf=polar?0x5c7888:(i?0x385954:0x345952)
          if(forest&&fans.some(([ax,,az,f])=>
            Math.min(Math.hypot(ax-u,az-v),Math.hypot(ax+u,az+v))<1.67*f))continue
          b.box(u,y+.15,v,.085,.56,.085,haze(0x423439,x,z))
          for(let k=0;k<3;k++){
            const base=h*(.29-k*.046),peak=y+h*(.58+k*.224)
            const co=haze(shade(leaf,.81+.26*k+.18*local()),x,z)
            b.slab(u,peak,v,.032,h*.445,5,co,co,i*.94+k*.41,base/.032)
            if(polar)b.slab(u,peak+.035,v,.02,h*.294,5,cap,haze(0x87a9be,x,z),
              i*.94+k*.41,base*.79/.02)
          }
        }
      }else if(lava||rift||electric){
        for(let i=0;i<4;i++){
          const tx=x+(local()-.5)*r*.8,tz=z+(local()-.5)*w*.8
          const h=(i?.34+local()*.8:1.75)*(electric?.71:1)
          b.shard(tx,y-.11,tz,.08+h*.12,h,(tx-x)*.83,haze(stone,x,z),
            haze(rift?i===1?0xd681fa:0x774ba3:lava?i===1?0xd46c40:0x733f42:0x648399,x,z),i*.74)
        }
      }else if(ruins){
        const angle=.24+local()*.84
        for(let i=0;i<3;i++)b.box(x+(local()-.5)*r*.68,y+.08,z+(local()-.5)*w*.54,
          .22+local()*.59,.28+local()*.33,.33,haze(mix(stone,paint,.42),x,z),angle)
      }
    }
  }
  const railZ=D*.48,plantX=electric?1.79:2.44
  for(const s of [1,-1]){
    for(let row=0;row<4;row++){
      const spread=1.3+2.05*row
      for(let j=-D-1.4;j<D+2;j+=1.78+rnd()*.94){
        const x=s*(W+spread+(rnd()-.5)*.7),z=s*(j+(rnd()-.5)*.65)
        const r=Math.min(Math.abs(x)-W-.14,1.35+rnd()*.93)
        const gap=Math.abs(z*s-railZ)<4.8||Math.abs(z*s+railZ*.72)<3.42
        const y=gap&&row<2?-.78-rnd()*.22:Math.min(.78,-.55+row*.24+rnd()*.91)
        ledge(x,z,y,r,1.47+rnd()*.62,cap,row>0&&!(gap&&row<2)&&rnd()<.69)
      }
    }
    for(let row=0;row<4;row++){
      for(let j=-W-.35;j<W+.34;j+=1.8+rnd()*.86){
        const x=j+(rnd()-.5)*.6,z=s*(D+1.15+row*2.37+rnd()*.36)
        const d=Math.abs(z)-D
        let r=1.2+rnd()*.86
        if(river)r=Math.min(r,Math.abs(x)-1.95-.17*row)
        if(r<.36)continue
        // At 45° a unit of height projects as a unit of depth. Leave a full
        // lip of clearance for edited outside rows lowered to river level.
        const y=Math.min(d-1.67,-.66+.25*row+rnd()*.94)
        ledge(x,z,y,r,Math.min(d-.15,1.35+rnd()*.74),cap,row>=2&&rnd()<.55)
      }
    }
  }

  // Natural black originium grows in radial fans. Long, uneven facets and a
  // narrow sky reflection separate it from glowing, mineable ore on the grid.
  function outcrop(x,y,z,size,sign){
    const local=dice(77+Math.floor(348*z))
    const shard=(dx,dz,height,r,spin)=>{
      const X=x+size*dx,Z=z+size*dz,Y=y+size*height
      const base=(i,t)=>{
        const rad=spin+tau*.2*i,s=.96-.4*t
        return [x+size*(t*dx+r*s*Math.cos(rad)),y+size*(t*height),z+size*(t*dz+r*s*Math.sin(rad))]
      }
      const palette=[0x323e52,0x202433,0x161d2b,0x42506a,0x1e283f]
      for(let i=0;i<5;i++){
        const A=base(i,0),B=base(i+1,0),C=base(i,.52),D=base(i+1,.52)
        const c=palette[i]
        b.tri(A,B,C,shade(c,.63))
        b.tri(C,B,D,c)
        b.tri(C,D,[X,Y,Z],i===3?0x52627d:c)
        if(i===3)b.tri(D,base(i+.917,.52),[X,Y,Z],0xa0b1c4)
      }
    }
    for(let i=0;i<13;i++){
      const t=i*2.4
      const d=.84+local()*1.28
      const height=1.04+local()*1.21
      shard(d*Math.cos(t),d*Math.sin(t),height,.19+height*.065,t)
    }
    shard(sign*.34,sign*.36,4.25,.49,.42)
    shard(sign*1.94,-sign*1.37,2.72,.42,.92)
    shard(-sign*1.37,sign*.89,3.25,.38,.17)
  }

  // Two cantilevered service railways. Keep the full silhouette outside the
  // board so swapping seats can't hide a ship or an outer deployment cell.
  for(const s of [1,-1]){
    if(forest)for(const [X,Y,Z,f] of fans)outcrop(s*X,Y,s*Z,f,s)
    const x=s*(W+(electric?1.51:1.68)),z=s*railZ,h=.01
    const steelLight=mix(zinc,paint,.29)
    const deckLength=5.8
    b.box(x,h-.41,z,1.55,.57,deckLength,black)
    b.box(x,h-.139,z,1.41,.175,deckLength,steelLight)
    b.box(x,h-.051,z,1.12,.036,deckLength-.12,steel)
    for(let i=-8;i<=8;i++){
      b.box(x,h-.027,z+i*.315,.98,.053,.12,mix(steel,paint,.23))
      if(i%2===0)for(const side of [1,-1]){
        const X=x+side*.67,Z=z+i*.315
        b.box(X,h-.057,Z,.18,.11,.55,steel)
        if(i%4===0)a.box(X,h+.003,Z,.06,.018,.21,i?lamp:0xff6641)
      }
    }
    for(const side of [1,-1]){
      const X=x+side*.33,Z=z+side*2.76
      b.box(X,h+.015,z,.074,.072,5.33,black)
      b.box(X,h+.06,z,.082,.024,5.33,steelLight)
      b.box(x,h-.52,Z,1.62,1.37,.28,steel)
      b.box(x,h+.195,Z,1.63,.112,.32,steelLight)
      b.box(x,h+.26,Z,1.56,.028,.27,black)
      for(let i=-3;i<=3;i++)b.box(x+i*.207,h+.28,Z,.093,.018,.24,trim,-.48)
      // Gold pipe guard with insulated red-and-white upright posts.
      const gx=x+side*.724
      for(let i=-2;i<=2;i++){
        const gz=z+i*1.06
        if(side===s&&i===-2*s)continue
        b.box(gx,.235,gz,.064,.545,.071,trim)
        b.box(gx,.291,gz,.075,.11,.083,0xd95738)
        b.box(gx,.398,gz,.075,.087,.083,0xe1e3d7)
      }
      const dz=side===s?.51:0
      for(const level of [.205,.507])b.box(gx,level,z+s*dz,.052,.06,4.32-2*dz,trim)
      for(const j of [1,-1]){
        b.box(x+side*.74,h-.39,z+j*1.79,.19,1.87,.35,steel)
        b.box(x+side*.82,h-.18,z+j*1.79,.15,.44,.41,steelLight)
        beam(b,x+side*.765,-.97,z+j*1.8,x+side*.765,-.24,z+j*.46,.059,zinc)
      }
    }
    // Signal mast, ladder shields and cable suspended over the access cut.
    const mx=x+s*.92,mz=z-s*2.18
    b.box(mx,-.74,mz,.98,1.85,1.22,steel)
    b.box(mx,.21,mz,1.05,.18,1.33,zinc)
    b.slab(mx,.56,mz,.44,.31,8,zinc,black,.19,1.27)
    b.slab(mx,1.76,mz,.174,1.24,8,zinc,forest?trim:steelLight,.19,1.9)
    b.slab(mx,1.44,mz,.246,.073,8,black,steel,.19,1.11)
    for(let i=0;i<3;i++){
      const H=1.72+i*.235
      b.slab(mx,H+.052,mz,.31,.126,8,steel,black,.18)
      a.slab(mx,H+.152,mz,.26,.10,8,lamp)
    }
    b.slab(mx,2.39,mz,.16,.066,8,zinc,black,0,2.16)
    b.box(mx,2.64,mz,.065,.59,.065,steel)
    a.box(mx,2.962,mz,.075,.082,.075,0xff6237)
    const cx=s*(W+plantX),cz=-s*railZ*.72
    // Service walkway joining the track to its adjacent survey platform.
    const length=railZ*1.72-3.56
    const dx=s*(W+.96),dz=s*(railZ-2.69-length*.5)
    b.box(dx,-.28,dz,.91,.39,length,black)
    for(let i=0;i<5;i++){
      const gz=dz+(i-2)*length*.2
      b.box(dx,-.069,gz,.895,.12,length*.2-.028,steel)
      b.box(dx+s*.199,.001,gz,.049,.017,length*.183,0xb2bbc1)
      b.box(dx-s*.34,.132,gz,.054,.32,.062,trim)
    }
    b.box(dx-s*.34,.311,dz,.064,.057,length,trim)
    b.box(dx-s*.19,.005,dz,.11,.016,length-.088,trim)
    b.box(dx,.009,dz,.098,.013,length-.18,0x863934)
    b.box(dx+s*.23,-.045,dz-s*(length*.5-.19),1.32,.13,.57,steel)
    // Balance the service platform and its off-axis power cabinet.
    b.slab(cx,-.06,cz,1.57,1.54,8,steel,black,Math.PI/8,1.08,1.13)
    b.slab(cx,.042,cz,1.54,.105,8,shade(steelLight,.57),steel,Math.PI/8,1.025,1.13)
    b.ring(cx,.052,cz,1.41,.048,8,steelLight,Math.PI/8,1.13)
    for(let i=0;i<8;i++){
      const u=cx+1.35*Math.cos(i*tau/8),v=cz+1.53*Math.sin(i*tau/8)
      b.box(u,.07,v,.195,.101,.22,steel,-i*tau/8)
      if(i%2===0)a.box(u,.127,v,.081,.019,.17,lamp,-i*tau/8)
    }
    b.box(cx+s*1.02,.24,cz-s*.66,.48,.4,.68,steel)
    for(let i=0;i<3;i++)b.box(cx+s*1.018,.466,cz-s*(.43+i*.2),.45,.062,.134,zinc)
    const poleX=cx+s*1.17,poleZ=cz+s*.61
    b.box(poleX,.86,poleZ,.068,1.67,.085,black)
    b.box(poleX,1.56,poleZ,.37,.075,.095,zinc)
    a.box(poleX,1.74,poleZ,.082,.082,.082,lamp)
    for(const side of [-1,1]){
      const cord=t=>[mx+(poleX-mx)*t+side*.125,
        1.58+(1-t)*.069-1.04*4*t*(1-t),mz+(poleZ-mz)*t]
      for(let j=0;j<6;j++)beam(b,...cord(j/6),...cord((j+1)/6),.015,black)
    }
    const shaft=(y,r,h,co=steel,base=1)=>b.slab(cx,y,cz,r,h,10,shade(co,1.14),co,.31,base)
    const band=(y,r,h,co=lamp)=>a.slab(cx,y,cz,r,h,10,co,co,.31)
    // Each biome has a distinct silhouette, not just a palette swap.
    if(forest){
      // Three swept blades, lifted wind pennant and a low generator pod.
      shaft(.31,.66,.27,zinc,1.22)
      shaft(.52,.43,.24,black,1.37)
      shaft(2.76,.105,2.25,paint,2.6)
      shaft(1.01,.24,.1,trim)
      b.box(cx,2.93,cz,.37,.33,.84,0xd4daca)
      b.box(cx,2.89,cz-s*.38,.34,.31,.21,steel)
      b.box(cx,3.02,cz-s*.47,.269,.063,.084,trim)
      a.box(cx,3.167,cz-s*.21,.079,.099,.084,0xff6343)
      const rz=cz+s*.52
      const rotor=new Batch()
      for(let i=0;i<3;i++){
        const theta=s*(.053+i*tau/3)
        const blade=(r,w)=>[r*Math.cos(theta)-w*Math.sin(theta),r*Math.sin(theta)+w*Math.cos(theta),s*(.052*r+.17*w)]
        for(const [r,R,v,V,c] of [[.09,.49,.081,.165,zinc],[.49,1.45,.165,.082,0xdce2d1],
          [1.45,1.63,.082,.069,0xe65e37],[1.63,1.74,.069,.046,paint]]){
          rotor.tri(blade(r,-v),blade(r,v),blade(R,V),c)
          rotor.tri(blade(r,-v),blade(R,V),blade(R,-V),shade(c,.72))
        }
      }
      const wheel=rotor.mesh(group)
      wheel.name='turbine'
      wheel.position.set(cx,2.95,rz)
      rotors.push(wheel)
      b.box(cx,2.95,rz,.31,.31,.28,steel)
      a.box(cx,2.95,rz+s*.15,.123,.123,.06,lamp)
      b.box(cx-s*.57,.295,cz-s*.81,.79,.55,.42,steel)
      b.box(cx-s*.57,.592,cz-s*.81,.83,.071,.46,paint)
      for(let k=-1;k<2;k++)b.box(cx-s*.56+k*.19,.32,cz-s*.596,.086,.29,.022,black)
    }else if(lava){
      // A short smelter with slotted refractory jacket, twin exhausts and feed pipes.
      shaft(.45,.93,.41,steel,1.15)
      shaft(1.54,.76,1.12,black)
      band(1.38,.78,.74,0xd95a27)
      for(let i=0;i<10;i++){
        const angle=(i+1)*tau/10
        b.box(cx+.774*Math.cos(angle),1.01,cz+.774*Math.sin(angle),.18,1.04,.30,steel,-angle)
      }
      shaft(1.67,.99,.18,paint)
      shaft(2.04,.47,.37,steel,1.96)
      shaft(2.59,.42,.56,black)
      shaft(2.66,.49,.079,zinc)
      band(2.683,.37,.024,0xff6121)
      band(2.69,.235,.01,0xffb233)
      for(const k of [1,-1]){
        const tx=cx+k*.84,tz=cz-s*.61,tall=2.76+k*s*.45
        b.slab(tx,tall,tz,.188,tall,8,black,steel)
        for(let j=0;j<3;j++)b.slab(tx,tall-.13-j*.54,tz,.23,.13,8,paint)
        b.box(tx,.54,cz+s*.25,.18,.18,1.65,trim)
        b.box(tx,.25,cz+s*1.02,.18,.6,.18,trim)
      }
    }else if(polar){
      // Faceted quartz radome with an open receiver bowl and antenna feed.
      shaft(.57,.91,.54,black,1.25)
      shaft(1.51,.69,.95,paint,1.26)
      band(.97,.837,.088,0x8ddeec)
      shaft(1.67,.99,.21,steel)
      shaft(2.19,.28,.55,zinc,1.86)
      const arm=(i,r,d)=>[cx+r*Math.cos(i),2.18+d*.94+r*Math.sin(i)*.34,cz+s*(d*.34-r*Math.sin(i)*.94)]
      for(let i=0;i<12;i++){
        const u=i*tau/12,v=(i+1)*tau/12
        const c=i%2?0x8caec3:0xa8c8d3
        b.tri(arm(0,0,0),arm(u,.66,.098),arm(v,.66,.098),shade(c,.75))
        b.tri(arm(u,.66,.098),arm(v,.66,.098),arm(v,1.17,.395),c)
        b.tri(arm(u,.66,.098),arm(u,1.17,.395),arm(v,1.17,.395),shade(c,.91))
        beam(b,...arm(u,1.17,.395),...arm(v,1.17,.395),.038,zinc)
        if(i%4===1)beam(b,...arm(u,1.17,.395),...arm(u,0,1.05),.026,black)
      }
      b.box(...arm(0,0,1.04),.165,.186,.22,steel)
      a.box(...arm(0,0,1.15),.12,.125,.13,lamp)
    }else if(ruins){
      // Wind-scoured megaliths with cut-through lintel and tattered banner.
      const rock=shade(paint,.56)
      for(const k of [1,-1]){
        const tx=cx+k*.75
        for(let i=0;i<5;i++){
          const width=.688-i*.043
          b.box(tx,.31+.55*i,cz,width,.533,width*1.45,i%2?rock:shade(rock,1.16),i*.051*k)
          b.box(tx,.28+.55*i,cz+s*width*.718,.096,.47,.046,steel)
        }
        b.box(tx,2.66,cz,.79,.28,1.04,paint)
        b.box(tx,2.49,cz,.72,.09,.97,steel)
        b.box(tx,.36,cz+s*.78,.69,.58,.76,rock,.07)
      }
      b.box(cx,3.02,cz,2.58,.43,.84,rock)
      b.box(cx,3.28,cz,2.76,.143,.96,paint)
      b.box(cx,3.41,cz,1.22,.14,.71,rock)
      for(let k=-3;k<=3;k++)a.box(cx+k*.28,3.014,cz+s*.43,.124,.085,.022,k===0?lamp:0xa77c4e)
      const pennant=[[0,2.81],[.06,2.25],[-.19,1.79],[-.26,1.53]]
      for(let i=0;i<3;i++){
        const v=(j,sign)=>[cx+s*pennant[j][0]+sign*.25,pennant[j][1]+(j===3?sign*.22:0),cz+s*(.49+j*.16)]
        b.tri(v(i,-1),v(i,1),v(i+1,-1),0x96442c)
        b.tri(v(i,1),v(i+1,-1),v(i+1,1),0xb25632)
      }
    }else if(rift){
      // A segmented, tilted containment ring surrounding suspended splinters.
      shaft(.32,1.03,.28,stone,1.28)
      shaft(.54,.88,.22,black)
      a.ring(cx,.547,cz,.78,.058,12,lamp)
      const vertex=(ang,r,d)=>[cx+r*Math.cos(ang),1.91+r*Math.sin(ang)*.987+d*.16,cz+s*(d*.987-r*Math.sin(ang)*.16)]
      for(let j=0;j<13;j++){
        const u=tau*j/13,v=tau*(j+.9)/13
        const R=j===3||j===5?1.57:1.37
        for(const d of [-.154,.154]){
          const A=vertex(u,1.04,d),B=vertex(v,1.04,d),C=vertex(v,R,d),D=vertex(u,R,d)
          b.tri(A,B,C,paint);b.tri(A,C,D,shade(paint,.66))
          beam(b,...vertex(u,1.094,d),...vertex(v,1.094,d),.022,lamp)
        }
        for(const r of [1.04,R]){
          const A=vertex(u,r,.154),B=vertex(v,r,.154),C=vertex(v,r,-.154),D=vertex(u,r,-.154)
          b.tri(A,B,C,stone);b.tri(A,C,D,stone)
        }
      }
      for(let i=0;i<6;i++){
        const u=tau*i/6,v=tau*(i+1)/6
        const p=t=>[cx+.4*Math.cos(t),1.89,cz+.34*Math.sin(t)]
        a.tri(p(u),p(v),[cx+.075,2.72,cz],i%2?0xb170eb:0x8c53da)
        b.tri(p(u),p(v),[cx-.075,1.09,cz],i%2?0x5e2d92:0xa056d2)
      }
    }else{
      // Tripod surge collector with ceramic insulators and a branching discharge.
      shaft(.49,.78,.45,steel,1.3)
      shaft(1.71,.31,1.24,black,1.84)
      for(let i=0;i<5;i++){
        const y=.78+i*.29,r=.889-i*.088
        shaft(y,r,.143,zinc)
        band(y+.064,r*.88,.069,0x4794ad)
      }
      shaft(2.21,.29,.26,black)
      band(2.26,.32,.08)
      shaft(3.52,.037,1.25,steel,5.69)
      for(let j=0;j<3;j++){
        const t=j*tau/3+.27
        const X=cx+1.05*Math.cos(t),Z=cz+1.05*Math.sin(t)
        b.slab(X,1.79,Z,.123,1.76,6,zinc,steel,0,2.1)
        for(let k=0;k<3;k++)b.slab(X,1.58-k*.29,Z,.201,.12,8,paint,steel)
        a.slab(X,1.86,Z,.133,.108,6,lamp)
        const q=k=>[X+(cx-X)*k/5+.115*Math.sin(k*tau*.6),1.86+1.66*k/5,Z+(cz-Z)*k/5]
        for(let i=0;i<5;i++)beam(a,...q(i),...q(i+1),.019,lamp)
      }
    }
  }
  return rotors
}
