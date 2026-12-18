import {Color} from 'three'
import {STOCK} from './rules/maps.js'
import {rockHp} from './rules/rocks.js'
import {loc,stream,themes,tileKey} from './terrain.js'

const TAU=Math.PI*2
const tint=(value,k=1)=>new Color(value).multiplyScalar(k)
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

// Per-vertex light lets the undersides sit in shadow and the crystal cores
// catch the light. Keep the same two opaque batches for every deposit.
function facet(batch,a,b,c,u,v=u,w=u){
  batch.positions.push(...a,...b,...c)
  batch.colors.push(u.r,u.g,u.b,v.r,v.g,v.b,w.r,w.g,w.b)
}

// Foot, fresh fracture, cap, inclusions, relative height and crown width.
const stone={
  classic:[0x353c3d,0x817767,0xacac87,0x7d9750,.91,.62],
  volcano:[0x251c2b,0x55404a,0x80605b,0xff6421,1.08,.43],
  polar:[0x203b55,0x4d7494,0xd8f6ff,0x8cdbf7,1.08,.55],
  storm:[0x5a302a,0xa76140,0xeeb977,0xe89c57,.83,.82],
  shoal:[0x142638,0x325163,0x648995,0x80f6d5,.93,.42],
  abyss:[0x1c162c,0x523e72,0x9878b4,0xcf71f7,1.11,.27],
  thunder:[0x202935,0x485464,0x8197a9,0x6bccdf,1.03,.65]
}

function contact(b,origin,base,rnd){
  const {x,y,z}=origin
  const ground=tint(base,.85),shadow=tint(base,.15)
  const rim=Array.from({length:13},(_,i)=>{
    const angle=TAU*(i+rnd()*.29)/13
    const edge=.685+rnd()*.139
    const at=r=>[x+Math.cos(angle)*r,y+.014,z+Math.sin(angle)*r*.93]
    return [at(edge*.66),at(edge)]
  })
  for(let i=0;i<rim.length;i++){
    const [p,q]=rim[i],[r,s]=rim[(i+1)%rim.length]
    facet(b,[x,y+.014,z],r,p,shadow)
    facet(b,q,p,s,ground,shadow,ground)
    facet(b,p,r,s,shadow,shadow,ground)
  }
}

function outcrop(b,a,map,t,origin,rnd){
  const {x,y,z}=origin
  const [foot,face,cap,vein,lift,width]=stone[map.id]
  const damaged=t.rock<rockHp(map.id,t)/2,angle=rnd()*TAU
  const snow=map.id==='polar',lava=map.id==='volcano',mesa=map.id==='storm'
  // One large inclined stone, three broken shoulders and five loose chips.
  // Sample all geometry independently of wear, so damage only changes facets.
  for(let k=0;k<9;k++){
    const main=k===0,chip=k>=4
    const n=main?7:chip?4:5
    const dir=angle+(chip?(k-4)*TAU/5+.51:(k-1)*TAU/3)+rnd()*.34
    const offset=main?.07:chip?.52+rnd()*.105:.31+rnd()*.105
    const radius=main?.46:chip?.1+rnd()*.081:.254+rnd()*.095
    const h=lift*(main?.728+rnd()*.14:chip?.088+rnd()*.106:.27+rnd()*.29)
    const spin=dir+rnd()*.7,lean=(rnd()-.5)*.58,cut=rnd()*TAU
    const cx=x+Math.cos(dir)*offset,cz=z+Math.sin(dir)*offset
    const center=[cx+radius*lean,y+h,cz]
    const sides=[],shades=[.72,.98,1.13,.82,1.02],base=.88+rnd()*.19
    for(let j=0;j<n;j++){
      const u=spin+(j+.39*rnd())*TAU/n
      const d=radius*(.88+rnd()*.15)
      const point=(r,v)=>[cx+Math.cos(u)*d*r+radius*lean*v,y+v*h,cz+Math.sin(u)*d*r*.9]
      const slope=Math.cos(u-cut)*(mesa?.065:.16)
      sides.push({
        low:point(1,-.045),
        mid:point(.76+rnd()*.21,.44+slope+rnd()*.145),
        high:point(width*(.69+rnd()*.36),.86+slope+rnd()*.09)
      })
    }
    for(let j=0;j<n;j++){
      const i=sides[j],next=sides[(j+1)%n],shade=base*shades[(j+k)%shades.length]
      const dark=tint(foot),wall=tint(face,shade)
      const top=tint(damaged&&j%2===0?face:cap,shade)
      const roof=snow?top.clone().lerp(tint(vein),.22):wall.clone().lerp(top,mesa?.67:.39)
      if(chip){
        facet(b,center,next.low,i.low,top,wall,dark)
        continue
      }
      facet(b,i.mid,next.mid,i.low,wall,wall,dark)
      facet(b,next.mid,next.low,i.low,wall,dark,dark)
      facet(b,i.high,next.high,i.mid,roof,roof,wall)
      facet(b,next.high,next.mid,i.mid,roof,wall,wall)
      facet(b,center,next.high,i.high,top,tint(top,1.09),top)
      if(damaged&&main&&(j===0||j===2||j===5)){
        // A split in the cap continues down the same sloping face.
        const raised=([x,y,z])=>[x,y+.009,z]
        const u=raised(mix(i.high,next.high,.4)),v=raised(mix(i.high,next.high,.54))
        const k=raised(mix(center,i.high,.55))
        a.tri(raised(center),u,v,foot)
        a.tri(v,u,raised(mix(i.high,i.mid,.64)),foot)
        a.tri(k,u,mix(raised(center),u,.61),foot)
      }
      if((j+2*k)%3===1||mesa){
        // The slanted stratum rests on the exact triangles of the cliff.
        // Slightly dilate the seam around the local centre to prevent z-fighting.
        const edge=(a,c,f)=>{
          const p=mix(a,c,f)
          return [cx+(p[0]-cx)*1.018,p[1]+.003,cz+(p[2]-cz)*1.018]
        }
        const u=edge(i.mid,i.low,.16),v=edge(next.mid,i.low,.16),w=edge(i.mid,i.low,.29)
        const stripe=tint(damaged?foot:vein)
        const batch=lava||map.id==='shoal'||map.id==='abyss'||map.id==='thunder'?a:b
        facet(batch,u,v,w,stripe,stripe,wall)
        facet(batch,v,edge(next.mid,next.low,.16),edge(next.mid,next.low,.21),stripe)
      }
    }
  }
}

function crystal(b,a,cx,y,cz,radius,height,dir,lean,spin,active){
  const dx=Math.cos(dir)*lean,dz=Math.sin(dir)*lean
  const tip=[cx+dx,y+height,cz+dz]
  const ridge=[],stone=tint(active?0x171425:0x232c32)
  const light=tint(active?0xfff5ab:0x66717b)
  const facets=active?[0xffac19,0xff6511,0xffdc63,0xc7450f,0xff8d11]:[0x48525a,0x3f4649,0x69747e,0x313a45,0x3e474b]
  for(let i=0;i<5;i++){
    const angle=spin+TAU*i/5
    const point=(r,t)=>[cx+Math.cos(angle)*r*radius+dx*t,y+height*t,cz+Math.sin(angle)*r*radius+dz*t]
    ridge.push({low:point(.68,0),mid:point(1,.41+i%2*.105),high:point(.79,.63+i%2*.099)})
  }
  for(let i=0;i<5;i++){
    const u=ridge[i],v=ridge[(i+1)%5]
    const edge=tint(facets[i]),core=stone.clone().lerp(edge,i%2?.34:.065)
    facet(b,u.mid,v.mid,u.low,core,stone,stone)
    facet(b,v.mid,v.low,u.low,stone)
    facet(b,u.high,v.high,u.mid,edge,tint(edge,.55),core)
    facet(b,v.high,v.mid,u.mid,edge,stone,core)
    facet(b,tip,v.high,u.high,light,edge,tint(edge,i%2?.54:1.08))
    if(active&&i%2===0){
      // Knife-edge glints inset into the front facets, never transparent cards.
      const start=mix(u.high,u.mid,.78),end=mix(u.high,v.high,.17)
      const lift=p=>[cx+(p[0]-cx)*1.017,p[1]+height*.005,cz+(p[2]-cz)*1.017]
      facet(a,lift(u.high),lift(end),lift(start),light,light,edge)
      facet(a,tip,lift(end),lift(u.high),light,edge,light)
    }
  }
}

function seam(b,a,t,origin,rnd,occupied){
  const {x,y,z}=origin
  const grade=t.mine,fraction=t.stock/STOCK[grade],active=fraction>0
  const trim=active?0xffaa2c:0x67767b
  // Recessed socket, painted guide strip, steel teeth and two-sided grade lamps.
  b.slab(x,y+.043,z,.714,.079,6,0x29303c,0x121e2a,0,1.074)
  b.ring(x,y+.046,z,.71,.047,6,0x89949a)
  a.ring(x,y+.049,z,.64,.031,6,trim)
  b.ring(x,y+.049,z,.487,.075,12,active?0x5e372e:0x15212c)
  for(let i=0;i<6;i++){
    const u=i*TAU/6
    const fx=x+.615*Math.cos(u),fz=z+.615*Math.sin(u)
    b.box(fx,y+.062,fz,.185,.055,.147,0x596372,-u)
    b.box(fx,y+.092,fz,.106,.011,.124,0x28313e,-u)
  }
  for(const sign of [-1,1]){
    const fz=z+sign*.522
    b.box(x,y+.062,fz,.465,.049,.132,0x101622)
    for(let i=0;i<grade;i++){
      const fx=x+(i-(grade-1)*.5)*.139
      a.box(fx,y+.086,fz,.089,.018,.094,active?0xffe781:0x586472)
    }
  }
  if(occupied?.has(tileKey(t)))return
  // Depletion scales only the vertical coordinates, keeping the same footprint.
  const scale=(.55+grade*.175)*(.16+.84*fraction)
  const axis=rnd()*TAU
  crystal(b,a,x,y+.045,z,.202+.011*grade,scale,axis,.068,rnd()*TAU,active)
  const n=grade+3
  for(let i=0;i<n;i++){
    const angle=axis+(i+.19*rnd())*TAU/n
    const rad=.189+.082*rnd()
    const cx=x+rad*Math.cos(angle),cz=z+rad*Math.sin(angle)
    crystal(b,a,cx,y+.045,cz,.105+.052*rnd(),scale*(.43+.23*rnd()+.12*(i%2)),angle,.166+.105*rnd(),rnd()*TAU,active)
  }
}

export function drawDeposit(b,a,map,t,occupied){
  const origin=loc(t,map),{x,y,z}=origin,p=themes[map.id]
  const base=t.high?p[1]:t.river?p[3]:p[2]
  if(t.rock){
    contact(b,origin,base,stream(t,513))
    outcrop(b,a,map,t,origin,stream(t,317))
  }
  if(t.mine){
    const shadow=tint(base,.28)
    b.slab(x,y+.014,z,.777,.016,6,shadow,shadow)
    seam(b,a,t,origin,stream(t,773),occupied)
  }
}
