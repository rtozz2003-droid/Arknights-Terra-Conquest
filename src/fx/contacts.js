import {aim,offset,lift,mix,out,saturate,sine,TAU,pearl,inkBlack,point,hoop,ribbon,fracture} from './geometry.js'
import {eye} from './weapons.js'

const {sin,cos}=Math
const sharp=new Set(['blade','pike','charge','bolt','aim','pierce','volley','wing','shot','blood','shatter','quill','shackle'])
const crushed=new Set(['hammer','fist','piston','drill','shell','bombard','fire','solar','verdict'])
const natural=new Set(['bud','vine','spore','wave','sonar','urchin','reef','jelly','egg','nerve','maw','bloom'])
const defensive=new Set(['ward','core','prize','mirrorGuard','veil','soul','bell','pack'])
const bites=new Set(['claw','fang','maw'])
const binding=new Set(['chain','prison','shackle','clamp'])

// Follow a ballistic arc. Each fragment gets its own speed, rotation, fall
// time and saturation. No random state, so seeking reproduces the same pose.
function debris(b,g,p,a,t,r,ink,edge,n,organic,heavy,seed){
  for(let i=0;i<n;i++){
    const seedAngle=i*2.39996+seed*.47
    const k=t*(1+.29*sin(seedAngle*3)**2)
    if(k>=1)continue
    const alpha=1-k*k
    const angle=a+seedAngle
    const dx=r*(.23+(.45+.39*sin(seedAngle*4)**2)*k)
    const h=(heavy?.97:organic?.79:.56)*(.45+.55*cos(i*7.3)**2)
    const pos=offset(p,angle,dx,0,h*4*k*(1-k)-.19*k)
    const w=r*(heavy?.092:organic?.068:.041)*(1-.48*k)
    if(organic){
      b.gem(pos,w,w*1.47,ink,alpha,.07*sin(k*TAU),angle)
      g.gem(lift(pos,w*.49),w*.57,w*.57,edge,alpha)
    }else{
      const tail=offset(pos,angle,-(heavy?.14:.21)*r,.02,.23*(k-.5))
      point(b,tail,pos,w,heavy?inkBlack:ink,i%3?ink:edge,alpha)
      g.line(tail,pos,w*.39,i%3?edge:pearl,.83*alpha,0)
    }
  }
}

function cut(b,g,p,a,t,spin,r,ink,edge){
  const open=out(t*3.1),fade=(1-t)**2
  const end=offset(p,a,r*open,.34*spin*r,.47*r)
  const tail=offset(p,a,-r*(1-.74*t),-.51*spin*r,-.37*r)
  point(b,tail,end,.115*r*fade,ink,edge,fade,.56)
  g.line(tail,end,.028*r*fade,pearl,fade,.012*r)
  for(const sign of [-1,1]){
    const angle=a+sign*.57
    const base=offset(p,angle,r*.39*open,sign*r*.09)
    const head=offset(p,angle,r*(.52+.34*open),sign*r*.19,.19*sign*spin)
    g.line(base,head,.036*r,edge,fade,.001)
  }
}

function shock(b,g,floor,a,t,r,ink,edge){
  const fade=1-t*t
  const wide=r*(.12+.92*out(t))
  for(let i=0;i<7;i++){
    const az=a+.8976*i
    const left=offset(floor,az-.36,wide,0,.012)
    const right=offset(floor,az+.36,wide,0,.012)
    const top=offset(floor,az,wide*.87,0,.36*sine(t*1.24))
    b.tri(left,right,top,ink,fade*.61,fade*.61,0)
    g.line(left,right,.042*fade,edge,fade,.011)
  }
}

function blossom(b,g,p,a,t,r,ink,edge,count,thorn){
  const alpha=1-t*t
  for(let i=0;i<count;i++){
    const f=a+i*TAU/count+.55*t
    const s=sine(t)*(.71+.29*sin(12.4*i+3)**2)
    const base=offset(p,f,r*.25)
    const tip=offset(p,f,r*(.39+.51*out(t)),0,r*(thorn?.79:1.19)*s+.08)
    const elbow=offset(p,f,r*.49,.13*sin(i),s*r*.64)
    if(thorn){
      point(b,base,tip,r*.115,ink,edge,alpha,.34)
      g.line(elbow,tip,.028,edge,alpha,0)
    }else{
      const branch=offset(elbow,f,.11,-.22,.19*s)
      point(b,base,elbow,r*.083,ink,edge,alpha)
      point(b,elbow,tip,r*.056,ink,edge,alpha)
      point(b,elbow,branch,r*.066,ink,edge,alpha)
      g.gem(tip,.055,.097,edge,alpha)
    }
  }
}

function links(b,g,p,a,t,r,ink,edge){
  const alpha=1-t*t
  for(let i=0;i<10;i++){
    const angle=a+TAU*i/10+t*.84
    const center=offset(p,angle,r*(.94-.36*out(t*2.4)),0,.27+.48*sine(t)+.18*sin(2*angle))
    hoop(b,center,angle,.23*r,.115*r,.044,ink,alpha,i%2?.31:1.32,0,TAU,7)
    hoop(g,lift(center,.012),angle,.212*r,.102*r,.017,edge,alpha,i%2?.31:1.32,0,3.1,4)
  }
}

// Telegraphs leave no debris or damage burst until their separate
// resolution event. Distinguish arrows, concentrated light and ordnance.
export function paintMarker(e,b,g,p,t){
  const {ink,edge,profile}=e
  const fade=1-t*t
  if(profile.shape==='volley'){
    for(let i=-1;i<=1;i++){
      const base=offset(p,0,i*.28,.15*Math.abs(i),.11)
      const end=offset(base,0,i*.19,0,.78+.15*cos(i))
      point(b,end,base,.076,ink,edge,fade,.76)
      for(const s of [-1,1])point(g,end,offset(end,0,.11*s,0,.16),.044,edge,pearl,fade)
    }
  }else if(profile.shape==='solar'){
    const orb=lift(p,.93+.33*t)
    b.gem(orb,.16,.31,ink,fade)
    for(let i=0;i<2;i++)hoop(g,orb,t*3+i*1.57,.37,.49,.034,edge,fade,.35,0,TAU,8)
    g.line(orb,p,.029,edge,fade,.009)
  }else{
    const size=.71-.14*out(t*2)
    for(let i=0;i<4;i++){
      const f=i*TAU/4
      b.ring(p,size,.091,ink,fade,6,f+.24,1.1,.04)
      g.line(offset(p,f,size+.08,0,.07),offset(p,f,size-.19,0,.07),.04,edge,fade,.021)
    }
    b.ring(lift(p,.09+t*.61),.29,.038,ink,fade,12)
    g.line(lift(p,1.4),p,.017,edge,fade,.03)
  }
}

export function falling(e,b,g,dest,u){
  const {ink,edge,profile}=e
  if(u<0||u>1.16)return
  const k=saturate(u),dir=aim(e.from,dest)
  const alpha=1-saturate((u-1)*6.25)
  const floor=lift(dest,.127)
  if(profile.shape==='solar'){
    const top=lift(dest,2.86)
    const tip=mix(top,floor,k)
    for(let i=0;i<6;i++){
      const a=TAU*i/6+u*2
      b.tri(offset(top,a,.28),offset(top,a+1.05,.28),tip,ink,.15*alpha,.15*alpha,alpha)
    }
    g.line(top,tip,.083,edge,alpha,.042)
  }else{
    const arrows=profile.shape==='volley'
    for(let i=0;i<(arrows?3:1);i++){
      const d=arrows?i-1:0
      const start=offset(floor,dir,-.97,d*.76,3.19)
      const end=offset(floor,dir,0,d*.24,.09)
      const head=mix(start,end,k*k),tail=mix(start,end,saturate(k*k-.18))
      point(b,tail,head,arrows?.103:.184,arrows?ink:inkBlack,edge,alpha,arrows?.18:.54)
      ribbon(b,g,s=>mix(start,head,.18+.82*s),dir,arrows?.061:.13,.54,ink,edge,alpha)
    }
  }
  g.ring(floor,.84-.61*k,.054,edge,alpha,12)
}

export function contact(e,b,g,dest,t,index,featured){
  const {profile,from,ink,edge,mode,step,skill,team}=e
  const {shape,force,hand}=profile
  const a=aim(from,dest),spin=team?-hand:hand
  const p=lift(dest,.57),floor=lift(dest,.14),fade=1-t*t
  const r=(index?.53:skill?.93:.73)*(.64+.36*force)
  const quiet=defensive.has(shape)&&!e.impact
  const heavy=crushed.has(shape)||e.impact
  const organic=natural.has(shape)
  const pop=1-out(t*2.7)
  if(pop>.005){
    const core=quiet?lift(p,.42):p
    const size=r*(.12+.085*pop)
    if(sharp.has(shape)||shape==='clamp'){
      const side=offset(core,a,.33*r,.24*r*spin,.26*r)
      const root=offset(core,a,-.24*r,-.19*r*spin,-.16*r)
      point(g,root,side,size*.57,edge,pearl,pop)
    }else if(organic||quiet){
      hoop(g,core,a,.34*r,.31*r,.046,edge,pop,-.58,0,TAU,10)
      b.gem(core,size,size,ink,pop)
    }else{
      b.gem(core,size,size*1.23,ink,pop)
      g.gem(core,size*.62,size*1.02,edge,pop)
    }
    const rays=heavy?7:organic?3:4
    for(let i=0;i<rays;i++){
      const az=a+i*TAU/rays+spin*.23
      g.line(core,offset(core,az,r*(i%2?.41:.72),0,.24*(i%2?-1:1)),.047*r,edge,pop,0)
    }
  }
  if(!quiet)debris(b,g,heavy?lift(floor,.2):p,a,t,r,ink,edge,index?3:skill?9:6,organic,heavy,step)
  if(index||featured)return
  if(sharp.has(shape))cut(b,g,p,a,t,spin,r,ink,edge)
  if(heavy){
    if(!['shaft','breach','furrow','tusk'].includes(mode))
      fracture(b,g,floor,a,r*(.38+.84*out(t*2.7)),ink,edge,fade,skill?6:4)
    shock(b,g,floor,a,t,r,ink,edge)
  }
  if(bites.has(shape)){
    for(const s of [-1,1]){
      const gap=r*(.73-.44*out(t*3.6)+.21*t)
      for(let j=-1;j<=1;j++){
        const root=offset(p,a,.21*j,gap*s,.25*s)
        const tip=offset(p,a,.21*j-.04,.29*gap*s,.05*s)
        point(b,root,tip,.092*r,ink,edge,fade)
      }
    }
  }
  if(binding.has(shape))links(b,g,dest,a,t,r,ink,edge)
  switch(shape){
    case 'iris':{
      const center=lift(dest,1.04+.18*sine(t))
      const alpha=out(t*7)*(1-saturate((t-.66)*3))
      // Two oblique planes keep the pupil readable across both camera banks.
      eye(b,g,center,Math.PI*.5,.68*r,alpha,ink,edge)
      hoop(b,center,0,.68*r,.3*r,.048,ink,alpha,.72,t,TAU,12)
      break
    }
    case 'void':case 'veil':case 'dread':case 'eclipse':{
      const collapse=shape==='void'
      for(let i=0;i<5;i++){
        const angle=i*TAU/5+t*spin
        const h=(.73+.37*sin(i*8))*r
        const path=u=>{
          const f=angle+1.53*u
          const distance=r*(collapse?1.18-.89*u:.44+.44*u)*(.75+.27*sine(t))
          return offset(floor,f,distance,0,(.1+h*u)*(.24+sine(t)*.9))
        }
        ribbon(b,g,path,angle,.128*r,1.25,inkBlack,shape==='dread'?0xe34447:edge,.78*fade,7)
      }
      break
    }
    case 'bell':case 'sonar':case 'pack':case 'chime':case 'wave':{
      for(let i=0;i<3;i++){
        const k=t*1.38-i*.19
        if(k<=0||k>=1)continue
        const rad=(.28+out(k)*.65)*r
        const middle=lift(floor,.21+k*.58)
        hoop(b,middle,a,rad,rad,.053,ink,sine(k),.43+i*.5,0,TAU,15)
        hoop(g,middle,a,rad,rad,.018,edge,sine(k),.43+i*.5,0,TAU,15)
      }
      break
    }
    case 'reef':case 'bloom':case 'bud':case 'decay':case 'urchin':case 'ice':
      blossom(b,g,floor,a,t,r,ink,edge,skill?7:4,['urchin','decay','ice'].includes(shape))
      break
    case 'jelly':case 'spore':case 'egg':case 'nerve':{
      for(let i=0;i<4;i++){
        const q=offset(floor,a+TAU*i/4+.78*t,r*(.29+.57*t),0,.27+sine(t)*(.52+.39*cos(i*7)**2))
        const radius=r*(.07+.103*sine(t))
        hoop(b,q,a+i*.67,radius,radius*1.17,.038,ink,fade)
        g.gem(lift(q,.026),radius*.48,radius*.84,edge,fade)
      }
      break
    }
    case 'ward':case 'mirrorGuard':case 'prize':case 'mirror':case 'soul':{
      const count=shape==='prize'?5:3
      for(let i=0;i<count;i++){
        const angle=TAU*i/count+spin*t*2.51
        const center=offset(floor,angle,r*.72,0,.23+.71*t+.14*sin(angle))
        if(shape==='prize'){
          hoop(b,center,angle,.17,.17,.066,ink,fade,.3,0,TAU,8)
          g.gem(center,.088,.119,edge,fade)
        }else{
          const apex=lift(center,r*.46),base=lift(center,-r*.37)
          const left=offset(center,angle,0,-.23*r),right=offset(center,angle,0,.23*r)
          b.tri(left,base,apex,ink,.89*fade,.1*fade,.75*fade)
          b.tri(apex,base,right,inkBlack,.89*fade,.2*fade,.75*fade)
          g.line(apex,right,.026,edge,fade,.008)
        }
      }
      break
    }
    case 'fire':case 'solar':case 'shell':case 'bombard':case 'verdict':{
      for(let i=0;i<7;i++){
        const angle=i*TAU/7
        const base=offset(floor,angle,r*(.17+.39*t))
        const tip=offset(base,angle,.1+.32*t,0,r*(.44+.73*cos(i*7)**2)*sine(t))
        point(b,base,tip,.14*fade,ink,edge,fade)
        g.line(base,mix(base,tip,.74),.047,edge,fade,0)
      }
      break
    }
    case 'core':case 'arc':case 'ray':case 'crossray':case 'hex':case 'twin':{
      const n=shape==='twin'?2:shape==='crossray'?4:3
      for(let i=0;i<n;i++){
        const az=a+TAU*i/n
        const k=t*spin+(shape==='crossray'?0:az)
        const q=offset(p,az,r*(.21+.71*out(t*1.7)),0,.27*sin(k*3))
        const mid=offset(mix(p,q,.54),az,0,.167*cos(k*6),.16*sin(k*7))
        g.line(p,mid,.043*fade,edge,fade,.019)
        b.line(mid,q,.037,ink,fade,.021)
        point(b,lift(q,-.11),lift(q,.14),.087,ink,edge,fade)
      }
      break
    }
  }
}
