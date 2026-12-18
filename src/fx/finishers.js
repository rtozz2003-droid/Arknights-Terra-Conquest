import {aim,offset,lift,mix,out,saturate,sine,TAU,pearl,inkBlack,point,hoop,ribbon} from './geometry.js'
import {eye} from './weapons.js'
const {sin,cos}=Math

// Each finisher is local to the primary tile. Keep satellite strikes small
// so a three-way chain never covers the neighbouring health plates.
export function finisher(e,b,g,dest,t){
  const {ink,edge,mode}=e
  const a=aim(e.from,dest),floor=lift(dest,.13)
  const at=lift(dest,.61),bright=1-t*t
  const rise=out(t*4.8),arc=sine(t),spin=e.team?-1:1
  const outer=.32+out(t)*(.63+.7*e.radius)
  switch(mode){
    case 'split':{
      // A fractured jade pool sprouts slanted mirror faces, then loses
      // cohesion. Splinters turn independently of the central cluster.
      b.wash(floor,outer,0x082c32,.94*bright,0,10)
      for(let i=0;i<5;i++){
        const f=i*TAU/5+spin*t,side=i%2?1:-1
        const root=offset(floor,f,.37+.38*arc,.13,.09)
        const peak=offset(root,f,.22,.21*side,rise*(i%2?1.04:1.34))
        const knee=offset(root,f,-.17,-.23,.53*rise)
        const rim=offset(root,f,.11,.29,.67*rise)
        b.tri(root,knee,peak,0x072a31,bright)
        b.tri(root,peak,rim,ink,bright,.88*bright,.37*bright)
        g.line(knee,peak,.026,0x7dffdf,bright,.009)
        g.line(rim,root,.032,edge,bright,.004)
        const chip=offset(peak,f,.16,.13*side,.16*t)
        point(b,lift(chip,-.23),chip,.061,ink,edge,bright)
        b.ring(floor,.62+.34*arc,.093,ink,bright,5,f+.24,.71,.15*arc)
      }
      return true
    }
    case 'throne':{
      b.wash(floor,outer,0x8c052e,.94*bright,0,18)
      // Sickle-shaped ribbons rise through a dark lunar disc.
      const moon=lift(dest,1.27+.1*arc)
      for(let i=0;i<16;i++){
        const f=i*TAU/16
        const pt=k=>offset(moon,Math.PI*.5,0,.54*cos(k),.54*sin(k))
        b.tri(moon,pt(f),pt(f+TAU/16),i%3?0x4c031d:0x820827,bright*.9)
      }
      hoop(g,moon,Math.PI*.5,.58,.58,.04,0xff465a,bright,0,t,5.54,18)
      eye(b,g,offset(moon,Math.PI*.5,.06),Math.PI*.5,.49,rise*bright,0xfa143d,edge)
      for(let i=0;i<6;i++){
        const f=i*TAU/6+.47*spin*t
        const p=offset(floor,f,.79)
        const q=offset(p,f,.17,.22,rise*(.62+.58*(i%2)))
        point(b,p,q,.156,0x650321,ink,bright,.2)
        g.line(mix(p,q,.44),q,.039,0xff5c44,bright,.002)
        b.gem(lift(q,.11),.07,.118,ink,bright)
        g.gem(lift(q,.135),.033,.067,edge,bright)
        b.ring(floor,.94,.13,ink,.8*bright,5,f,.84,.21*arc)
      }
      return true
    }
    case 'blackout':{
      const r=.33+out(t*2.9)*1.02
      b.wash(floor,outer,0x0a0912,.99*bright,.02,24)
      for(let i=0;i<9;i++){
        const f=i*TAU/9+spin*t*.75
        const root=offset(floor,f,r*.91)
        const top=offset(root,f,-.27,.26,(.33+.73*cos(i*6.91)**2)*arc)
        b.tri(offset(root,f,0,.41),offset(root,f,0,-.39),top,0x0e0b17,.87*bright,.74*bright,.13*bright)
        b.tri(offset(root,f,0,-.39),floor,top,0x25182b,.82*bright,.98*bright,.38*bright)
        if(i%2===0)g.line(root,top,.035,0xba113a,.72*bright,.004)
      }
      const center=lift(at,.09)
      for(const s of [-1,1]){
        const end=offset(center,a,s*r*.83,0,.66*s*arc)
        const mid=offset(mix(center,end,.52),a,-.09*s,.11*s,.08*s)
        point(b,center,end,.12,0x8b0a20,0xee143a,bright,.25)
        g.line(center,mid,.047,0xf42e42,bright,.024)
        g.line(mid,end,.029,0xff996b,bright,0)
      }
      return true
    }
    case 'gale':{
      // Splitting cocoon, followed by forward-facing pressure fronts.
      for(let j=0;j<3;j++){
        const k=t*1.5-j*.2
        if(k<=0||k>=1)continue
        const p=offset(at,a,k*1.36,0,.24*k)
        const r=.41+.66*k
        const tilt=-.51+j*.31
        hoop(b,p,a,r,r*.76,.105,0x233145,sine(k),tilt,0,TAU,12)
        hoop(g,p,a,r,r*.76,.038,edge,sine(k),tilt,0,TAU,12)
      }
      for(let i=0;i<8;i++){
        const f=i*TAU/8+.13*t
        const foot=offset(floor,f,.47+.43*rise)
        const tip=offset(foot,f,-.42+.72*rise,.07,(.78+.38*cos(f*3))*arc)
        const mid=offset(mix(foot,tip,.46),f,.15)
        const left=offset(mid,f,0,-.16),right=offset(mid,f,0,.16)
        b.tri(foot,left,tip,0x191c2d,bright)
        b.tri(foot,tip,right,0x535875,bright)
        g.line(left,tip,.025,edge,bright,.004)
        point(b,lift(tip,-.14),lift(tip,.092),.078,0x720724,0xff3042,bright)
      }
      return true
    }
    case 'blades':{
      // Blades track back toward the caster on the last beat.
      for(let i=0;i<4;i++){
        const f=i*TAU/4+spin*t*2.41+.48
        const foot=offset(floor,f,.82+.13*arc,0,.12+.18*arc)
        const base=mix(foot,lift(e.from,.59),.55*saturate((t-.69)/.31))
        const tip=offset(base,f,-.31,.11,1.24*rise)
        const hilt=mix(base,tip,.27)
        point(b,hilt,tip,.136,0x920d2d,0xff3541,bright,.24)
        g.line(hilt,tip,.032,0xffcc7c,bright,.003)
        point(b,offset(hilt,f,0,-.24),offset(hilt,f,0,.24),.067,ink,edge,bright,.5)
        point(b,base,hilt,.057,inkBlack,edge,bright)
        b.gem(base,.062,.108,edge,bright)
        const path=u=>offset(floor,f-spin*(1-u)*1.41,.82,0,.17+.54*u)
        ribbon(b,g,path,f,.097,1.24,ink,0xff6260,bright,9)
      }
      return true
    }
    case 'wing':{
      const p=offset(at,a,.19,0,.12+.35*arc)
      for(const side of [-1,1]){
        for(let j=0;j<5;j++){
          const root=offset(p,a,-.18*j,side*(.13+.053*j))
          const tip=offset(root,a,-.31-.11*j,side*(1.13-.13*j)*rise,(.56-.064*j+.23*side)*arc)
          point(b,root,tip,.116,0x6680a9,0xebf5ff,bright,.27)
          g.line(root,tip,.035,edge,bright,.001)
        }
      }
      point(b,lift(e.from,e.height),offset(p,a,.84),.092,ink,edge,bright,.82)
      g.line(lift(e.from,e.height),offset(p,a,.84),.037,pearl,bright,.009)
      return true
    }

    case 'clamp':{
      const count=e.strikeStarts?1:e.strikes??3
      // Every closing stroke belongs to a resolved strike. No third flash
      // on a target that fell during the first punch.
      for(let i=0;i<count;i++){
        const k=(t-i*.25)*2.83
        if(k<0||k>=1)continue
        const snap=1-saturate(k)
        const f=a+spin*i*.89
        for(const side of [-1,1]){
          const corner=offset(at,f,-.19,side*(.28+.58*k),.18*side)
          const joint=offset(corner,f,.39,-.029*side)
          const tip=offset(joint,f,.143,-.27*side,-.126*side)
          point(b,corner,joint,.184,0x153663,ink,snap,.4)
          point(b,joint,tip,.109,0xab6909,edge,snap)
          g.line(tip,at,.037,pearl,snap,.009)
          g.line(joint,lift(corner,.12),.044,edge,snap,.017)
        }
        g.gem(at,.19*snap,.45*snap,pearl,snap)
      }
      for(let i=0;i<4;i++){
        const f=i*TAU/4+t*3,r=.68+.24*sin(i*5+t)
        const elbow=offset(at,f,.38,.17,.32*sin(i*3+t*43))
        const tip=offset(at,f,r,0,.16*cos(i*5))
        b.line(at,elbow,.066,ink,bright,.041)
        g.line(elbow,tip,.031,edge,bright,.002)
        g.line(at,elbow,.025,edge,bright)
      }
      return true
    }
    case 'cage':case 'breakout':{
      const freed=mode==='breakout'
      const open=freed?out(t*2.46):1-rise
      const r=.54+.41*open
      for(let i=0;i<6;i++){
        const f=i*TAU/6+spin*.36*t
        const root=offset(floor,f,r,0,freed?.34*arc:0)
        const top=offset(root,f,-.22+.78*open,0,(1.45-.41*(i%2))*(freed?1-t:rise))
        point(b,root,top,.13,freed?0x342937:0x3c3442,ink,bright,.32)
        g.line(offset(root,f,.078),top,.022,edge,bright,.003)
        const p=offset(root,f,.08,.12*sin(8*t),.27+arc)
        b.gem(p,.087,.14,i%2?ink:inkBlack,bright,.12,f)
      }
      for(let j=0;j<2;j++){
        const h=freed?.62:.32+.54*j
        const center=lift(floor,h+.13*arc)
        const start=freed?j*Math.PI+open:.17+j*.46
        b.ring(center,r+.13,.12,ink,bright,freed?7:12,start,freed?2.39:TAU,.108)
        g.ring(lift(center,.108),r+.05,.033,edge,bright,freed?7:12,start,freed?2.39:TAU)
      }
      if(freed)for(let i=0;i<(e.strikes??2);i++){
        const k=(t-i*.25)*1.92
        if(k<=0||k>=1)continue
        const sign=i?-1:1
        const path=u=>offset(at,a,sin(u*Math.PI)*.48-.21,1.8*(u-.5),sign*(u-.5)*1.21)
        ribbon(b,g,path,a,.166,sign*1.8,ink,edge,sine(k),12)
      }
      return true
    }
    case 'roots':{
      for(let j=0;j<6;j++){
        const angle=j*TAU/6+spin*t*.37
        const h=(.97+.34*cos(j*6.97))*rise
        const path=u=>offset(floor,angle,.32+.25*sin(4*u+t*3)+u*.29,.24*sin(u*4+t*3),h*u)
        ribbon(b,g,path,angle,.119,0,ink,edge,bright,11)
        const tip=path(1)
        b.gem(tip,.178,.21,0x463c9b,bright,.04,angle)
        g.gem(lift(tip,.055),.123,.161,edge,bright)
        for(const s of [-1,1]){
          const leaf=offset(tip,angle,.08,.23*s*arc,.04+.24*arc)
          point(b,path(.78),leaf,.081,ink,0x78e9fa,bright)
        }
      }
      return true
    }
    case 'feast':{
      const r=.91-.56*out((t-.24)/.7)
      b.wash(floor,r+.31,inkBlack,bright,0,12)
      for(let i=0;i<12;i++){
        const f=i*TAU/12-t*spin
        const root=offset(floor,f,r,0,.027)
        const mid=offset(root,f,.16,.09,(i%2?.52:.77)*rise)
        const tip=offset(mid,f,-(.094+.4*out(t*1.45)),.08,(i%2?.22:.41)*rise)
        const left=offset(floor,f-.25,r,0,.12),right=offset(floor,f+.25,r,0,.12)
        b.tri(left,mid,right,i%2?ink:0x49237b,bright)
        point(b,mid,tip,.108,0x9fc7ef,edge,bright,.22)
        g.line(root,mid,.028,edge,bright,.011)
      }
      for(let i=0;i<3;i++){
        const end=lift(e.from,e.height)
        const path=u=>{
          const k=saturate(1.46*t-.12*i-.51*(1-u))
          return offset(mix(at,end,k),a,0,(i-1)*.48*sine(k),(.31+.22*i)*sine(k))
        }
        ribbon(b,g,path,a,.081,i*.55,ink,edge,bright)
      }
      return true
    }
    case 'current':{
      b.wash(floor,outer,0x146da9,bright*.69,.03,14)
      for(let j=0;j<3;j++){
        const f=j*TAU/3+spin*t*2.37
        const path=u=>offset(floor,f+u*1.93,.46+.41*arc+.22*u,0,.14+.52*u*arc)
        ribbon(b,g,path,f,.224,1.25,ink,edge,bright,13)
        const tip=path(1)
        for(let i=0;i<3;i++){
          const spray=offset(tip,f,-.1*i,.14*i,.24*arc+i*.083)
          point(b,tip,spray,.054,0x9be7ff,pearl,bright)
        }
      }
      return true
    }
    default:return false
  }
}
