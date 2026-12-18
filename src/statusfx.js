import {SPECS} from './roster.js'

const {PI,cos,sin}=Math
const TAU=2*PI
const off=(p,x,y,z=0)=>[p[0]+x,p[1]+y,p[2]+z]
const lift=(p,h)=>[p[0],p[1]+h,p[2]]
const rim=(p,r,a,h=0)=>off(p,r*cos(a),h,r*sin(a))
const wave=x=>.5+.5*sin(x)
const ice=0x77e7ff,white=0xfffee3,red=0xff2e46,violet=0xb270ff,yellow=0xffcf43
const navy=0x191633,abyss=0x2d3092

// Snapshots prevent a network packet or a queued attack from changing the
// displayed debuffs until that hit actually reaches the model.
export function readStatus(p){
  const out={...p.status}
  if(p.released)out.released=1
  for(const key of ['cold','remains','fed','stride'])if(p[key]>0)out[key]=p[key]
  const def=SPECS[p.spec]
  switch(def?.passive?.code){
    case 'crusher': case 'third': if(p.hits%3===2)out.precision=1; break
    case 'cap': if(p.energy===def.maxEnergy)out.overload=1; break
    case 'servo': if(p.energy>=3)out.overload=1; break
    case 'panic': if(p.startled)out.startled=1; break
    case 'anger': if(p.hp<def.hp*.5)out.enrage=1; break
    case 'freed': case 'liberate': if(p.unbound)out.unbound=1; break
  }
  return out
}

function star(b,g,q,k,color,power){
  const l=off(q,-k,0),r=off(q,k,0),u=lift(q,k*1.48),d=lift(q,-k*1.48)
  b.quad(l,u,r,d,color,power)
  g.quad(off(q,-k*.43,0),u,off(q,k*.43,0),d,white,power)
}

// Head, torso and boots have separate channels. Stun stays legible even on
// a shielded figure with several simultaneous buffs and elemental stacks.
function control(b,g,p,t,s,height){
  if(s.corrosion)star(b,g,rim(p,.55,t,.42),.12,0xff9549,1)
  if(s.corroded)for(let i=0;i<s.corroded;i++)
    b.ring(p,.64,.049,0xff712c,.91,10,2*i+t*.3,.99,.08)
  if(s.broken)for(const d of [-1,1])b.line(off(p,.17*d,height+.14+.031*sin(t*3)),off(p,-.17*d,height+.34),.046,red)
  if(s.surfaced)g.ring(p,.61,.052,yellow,.86,15,t,5,.08)
  if(s.sealHeal){
    // A cut through a mint cross, hanging below the silence marks.
    const q=off(p,0,height*.42+.045*sin(t*4),.61)
    b.line(lift(q,-.17),lift(q,.17),.094,0x6be5ab,.88)
    b.line(off(q,-.16,0),off(q,.16,0),.094,0x6be5ab,.88)
    const a=off(q,-.19,-.19,.02),z=off(q,.19,.19,.02)
    b.line(a,z,.08,navy)
    g.line(a,z,.042,red)
  }
  if(s.ambushReady){
    for(let i=0;i<3;i++){
      const a=i*TAU/3
      const r=.69+.067*wave(4*t)
      const tip=rim(p,r-.21,a,.09)
      for(const sign of [-1,1]){
        const tail=rim(p,r,a+sign*.19,.27)
        b.line(tail,tip,.084,navy,.97,.016)
        g.line(tail,tip,.037,yellow,.96,.013)
      }
    }
  }
  if(s.grounded){
    const at=lift(p,.06+.038*sin(t*5))
    for(let i=0;i<8;i++){
      const a=i*PI/4
      b.ring(at,.84,.12,i%2?navy:red,.96,3,a,PI/4,.18)
      g.ring(lift(at,.18),.84,.026,red,.8,3,a,.72)
    }
  }
  if(s.illuminated){
    const q=lift(p,height+.12+.068*sin(t*4))
    for(const sign of [-1,1]){
      const tip=off(q,.29*sign,0)
      for(const j of [-1,1])g.line(tip,lift(q,.16*j),.038,yellow,.97)
    }
    b.gem(q,.09,.14,navy,.95)
    g.gem(q,.05,.095,white,.95)
  }
  if(s.upkeep){
    for(let i=0;i<3;i++){
      const a=i*TAU/3+t*.56
      b.ring(p,.74,.083,0x33c997,.89,7,a,1.71,.12)
      star(b,g,rim(p,.73,a,.21),.1,0x5afbd2,.92)
    }
  }
  if(s.stun){
    const orbit=lift(p,height+.01)
    b.ring(orbit,.47,.04,0x5b2d35,.8,16)
    g.ring(orbit,.465,.028,yellow,.94,16)
    for(let i=0;i<3;i++){
      const a=t*2.65+i*TAU/3
      star(b,g,rim(orbit,.46,a,.06*sin(2*a)),.109,yellow,1)
    }
  }
  if(s.silence){
    // Crossed seals placed on the flanks, clear of the eyes.
    for(const sign of [-1,1]){
      const q=off(p,.6*sign,height*.52+.05*sin(t*3))
      b.quad(off(q,-.16,0),lift(q,.22),off(q,.16,0),lift(q,-.22),navy,.92)
      for(const j of [-1,1])b.line(off(q,-.08,-j*.105),off(q,.08,j*.105),.038,0xff8870)
    }
  }
  if(s.root){
    for(let i=0;i<2;i++){
      const a=PI*i+.13*sin(t*2)
      let prev=rim(p,.61,a)
      for(let j=1;j<=14;j++){
        const k=j/14,theta=a+k*TAU
        const q=rim(p,.61-.12*k,theta,k*.48)
        b.line(prev,q,.051,0x66204f,.94)
        g.line(prev,q,.018,0xff6b9c,.81)
        if(j%3===0)b.gem(q,.074,.095,0xff4580,.96,.11,theta)
        prev=q
      }
    }
  }
  if(s.bounty||s.exposed){
    const ink=s.bounty?0xff8428:red
    const span=.74-.12*wave(t*4)
    for(let i=0;i<4;i++){
      const a=i*PI/2+PI/4
      const tip=rim(p,span-.18,a,.26)
      const l=rim(p,span+.06,a-.21,.26),r=rim(p,span+.06,a+.21,.26)
      b.tri(l,tip,r,ink,.98)
      if(s.exposed)b.line(l,r,.052,red,.94)
      g.line(l,r,.025,white,.81)
    }
    if(s.bounty){
      const n=Math.min(s.bounty,5)
      for(let j=0;j<n;j++)star(b,g,off(p,(j-(n-1)/2)*.16,height*.71,.51),.071,0xff871f,.95)
    }
  }
}

function wards(b,g,p,t,s,shield,height){
  if(shield>0||s.armor||s.veil){
    // Segmented beveled plates turn slowly instead of covering the face
    // with a solid bubble. A single-use barrier has mirrored violet tips.
    const ink=s.veil?0x967aff:shield?0x21cdea:0x3b7be6
    const hi=s.veil?0xffbaff:shield?0xb7ffff:0xffd693
    const count=s.armor?6:4
    const h=(s.veil?.55:shield?.45:.29)*height
    for(let i=0;i<count;i++){
      const theta=t*(s.veil?-.7:.42)+i*TAU/count
      const l=rim(p,.72,theta-.35,.04),r=rim(p,.72,theta+.35,.04)
      const m=rim(p,.71,theta,h+.09+.06*sin(i+t*3)),x=lift(l,h*.78),y=lift(r,h*.78)
      b.quad(l,x,m,r,ink,.21)
      b.tri(m,y,r,ink,.34)
      b.line(x,m,.03,ink,.89)
      b.line(y,m,.03,ink,.89)
      g.line(x,m,.018,hi,.68)
      g.line(y,m,.018,hi,.68)
      if(s.armor)star(b,g,lift(m,-.115),.063,0xffc763,.82)
      if(s.veil)b.gem(m,.08,.15,hi,.92,.06,theta)
    }
  }
  if(s.shell||s.cold){
    for(const key of ['shell','cold']){
      const n=s[key]
      if(!n)continue
      for(let j=0;j<n;j++){
        const cold=key==='cold'
        const a=cold?-t*.7+j*TAU/n:t*1.12+j*TAU/n
        const q=rim(p,.69,a,cold?.14:.52+.09*sin(t*4+j))
        b.gem(q,.117,cold?.28:.19,cold?0x249cec:0x14bdce,.9,.09,a)
        g.gem(lift(q,.065),.061,.15,cold?ice:0xbbffec,.85,.07,a)
      }
    }
  }
  if(s.vow){
    const a=wave(t*2.45),r=.62+.05*a,h=.25+.06*a
    for(let i=0;i<2;i++){
      const q=off(p,(i?1:-1)*r,h)
      b.line(lift(q,-.17),lift(q,.17),.046,0x23f5a6,.96)
      b.line(off(q,-.12,0),off(q,.12,0),.066,0x23f5a6,.96)
      g.gem(q,.066,.13,white,.79)
    }
    b.ring(p,.62,.042,0x2fde9c,.78,6,t*.32)
  }
}

function afflictions(b,g,p,t,s){
  if(s.trace){
    b.ring(p,.7,.48,abyss,.54,12)
    for(let i=0;i<3;i++){
      const a=i*TAU/3+t*1.32
      const r=.64+.052*sin(i+3*t)
      b.ring(p,r,.105,0x2071cb,.86,5,a,1.52,.12)
      g.ring(p,r,.033,0x31efe5,.9,5,a,1.49)
      g.gem(rim(p,r,a,.127),.045,.12,0x7cfff1,.81,-.06,a)
    }
  }
  if(s.nerve){
    for(let j=0;j<s.nerve;j++){
      const a=t*2.28+PI*j
      let p0=rim(p,.65,a,.32)
      for(let i=1;i<=5;i++){
        const q=rim(p,.68+.059*sin(19*t+i),a+i*.21,(i%2?.43:.26)+.07*cos(14*t))
        b.line(p0,q,.046,0x621eaf,.98)
        g.line(p0,q,.025,0xe6b6ff,.92)
        p0=q
      }
      star(b,g,p0,.083,0xe264ff,.96)
    }
  }
  if(s.dread||s.stealth){
    const stealth=s.stealth
    const ink=stealth?0x193e5a:0x231125
    b.wash(p,.69,ink,.82,.39,12)
    for(let i=0;i<6;i++){
      const a=i*PI/3-t*.93
      const q=rim(p,.55+.06*sin(t*4+i),a,.15+.16*wave(3*t+i))
      b.gem(q,.16,.3,ink,.49,.12,a+1.7)
      if(stealth)g.line(q,rim(p,.52,a+.65,q[1]-p[1]+.08),.028,0x83caff,.64,.002)
      if(s.dread)b.gem(lift(q,.24),.055,.14,violet,.71,.1,a)
    }
  }
  if(s.blight||s.wither){
    b.wash(p,.69,0x400834,.79,.41,8)
    for(let i=0;i<6;i++){
      const decay=s.wither&&(!s.blight||i%2)
      const ink=decay?0xc3164d:0x9017a7
      const a=i*PI/3+.08*sin(t*3),h=.16+.23*wave(4*t+i*4)
      const q=rim(p,.57,a,.12)
      b.gem(q,.109,h,ink,.94,.08,a)
      g.line(lift(q,.16),lift(q,h+.17),.045,decay?0xff5239:0xef7aff,.85,0)
    }
  }
}

// Positive stacks orbit at ankle height. Their actual number controls the
// count of crystals, sparks or notes; temporary effects use a paired glyph.
const motes={
  blood:[0xce1634,0xff6a31],fed:[0xb62268,0xff6590],remains:[0x5d39af,0xa3f7ff],
  molt:[0x334cc1,0x5affd4],echo:[0x5836cd,0xe175ff],trance:[0x7c4eb3,0xe481ef],
  capacitor:[0x188ade,0x66ffe5],stride:[0xd67428,0xfee571],overload:[0x2668eb,0x7effff],
  unbound:[0x00b2b3,0xd3ff62],enrage:[0xda262b,0xff9b3f],
  startled:[0x7d1bd8,0x74fff3],precision:[0xf59915,0xfff57b]
}
function enhancements(b,g,p,t,s){
  let slot=0
  for(const key in motes){
    if(!s[key])continue
    const [ink,edge]=motes[key]
    const n=Math.min(6,s[key]), high=key==='capacitor'||key==='overload'
    const spin=(high?-1:1)*t*(1.3+n*.14)+slot++*1.2
    for(let i=0;i<n;i++){
      const a=spin+i*TAU/n
      const q=rim(p,.68,a,(high?.53:.19)+.1*sin(t*4+i))
      const tail=rim(p,.66,a+(high?.69:-.59),q[1]-p[1]-.1)
      b.line(q,tail,.056,ink,.94,.004)
      b.gem(q,.101,.133,ink,.98,.06,a)
      g.gem(lift(q,.038),.061,.12,edge,.9,.045,a)
      if(high)g.line(q,lift(q,.21),.029,edge,.79,.004)
    }
  }
  let angle=0
  for(const key of ['weak','slow','haste','alarm','hope','quick']){
    if(!s[key])continue
    const negative=key==='weak'||key==='slow'
    const ink=({weak:red,slow:0x3469cb,haste:0x24f5a1,alarm:0xff5628,hope:yellow,quick:0x47ebff})[key]
    const sign=negative?-1:1
    for(let i=0;i<2;i++){
      const a=angle+PI*i+.2*sin(2*t)
      const k=(t*.94+i*.5)%1
      const h=.41+sign*(k-.5)*.64
      const q=rim(p,.63,a,h)
      const alpha=.45+.54*sin(k*PI)
      for(let j=0;j<(key==='quick'||key==='slow'?2:1);j++){
        const head=lift(q,-.16*j)
        for(const s of [-1,1]){
          const foot=off(head,.12*s,-sign*.17)
          b.line(foot,head,.047,ink,alpha,.06)
          g.line(foot,head,.016,white,.71*alpha,.018)
        }
      }
    }
    angle+=1.34
  }
}

export function drawStatus(b,g,p,t,s,shield,height){
  if(s.badBlood){
    // A suspended drop for each remaining round. They rise together on the
    // beat, unlike the positive blood stacks circling at the unit's feet.
    const count=Math.min(3,s.badBlood)
    for(let i=0;i<count;i++){
      const a=i*TAU/count-t*1.85,y=.68+.08*sin(t*7+i)
      const point=rim(p,.64,a,y)
      b.gem(point,.106,.26,0xa50034,.94,.13,a+.86)
      g.gem(lift(point,-.02),.055,.11,0xff4653,.93)
    }
  }
  if(s.released){
    for(const sign of [-1,1]){
      const q=off(p,sign*.61,.33+.09*sin(t*4))
      b.ring(q,.19,.059,0xff7a30,.81,7,sign*t,PI*1.5,.055)
      g.gem(lift(q,.1),.043,.128,yellow,.85)
    }
  }
  afflictions(b,g,p,t,s)
  wards(b,g,p,t,s,shield,height)
  enhancements(b,g,p,t,s)
  control(b,g,p,t,s,height)
}
