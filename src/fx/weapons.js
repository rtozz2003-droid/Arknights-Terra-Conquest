import {aim,offset,lift,mix,out,saturate,sine,TAU,pearl,inkBlack,point,hoop,ribbon} from './geometry.js'

const {sin,cos}=Math
const arrows=new Set(['bolt','aim','pierce','volley'])
const firearms=new Set(['shot','shell','bombard','ray','crossray'])
const melee=new Set(['blade','pike','charge','hammer','fang','claw','fist','piston','clamp','drill','maw','shatter','wing'])
const sea=new Set(['bud','vine','spore','wave','sonar','urchin','reef','jelly','egg','nerve','quill'])
const radiant=new Set(['bell','chime','sonar','wave','dread','pack'])
const magic=new Set(['hex','twin','ice','eclipse','iris','soul','solar','verdict','core','bloom','decay'])
const strokes=new Set(['blade','pike','charge','hammer','fist','piston'])

// Small, local material cues from the supplied bow, light, spark and
// exhaust regions. Keep them separate from the faction's large-area ink.
const boltMetal={ursus_03:0xa7acab,kazimierz_02:0xc8b29b,kazimierz_03:0xb699ba}
function fittings(e,b,g,p,a,u,fade){
  const {id,from,mode,skill}=e
  if(id==='ursus_06'||id==='ursus_13'||id==='kazimierz_07'){
    const sponsor=id==='kazimierz_07'
    for(let i=-1;i<=1;i++){
      const lamp=offset(p,a,-.03,.29*i,-.17+.057*Math.abs(i))
      const flash=fade*(.56+.44*cos(u*9+i*1.7))
      point(b,lift(lamp,-.082),lift(lamp,.082),.079,inkBlack,sponsor?0xa80944:0xb62c03,fade,.5)
      g.gem(lamp,.086,.076,sponsor?0xff3179:0xff4b09,flash)
      g.line(lamp,offset(lamp,a,.21*u),.034,sponsor?0xff7caa:0xff9029,flash,0)
    }
  }else if(id==='kazdel_06'){
    // Sparks precede the steel streak even though the game also resolves a drain.
    for(let j=0;j<5;j++){
      const k=(u*.83+j*.187)%1
      const q=offset(p,a,.37*k,.17*sin(j*8),-.52+.39*sine(k))
      g.line(q,offset(q,a,.12,.043,.083),.024,j%2?0xdbb422:0xff9736,fade*sine(k),0)
    }
  }else if(id==='kazdel_09'){
    hoop(g,p,a,.32,.32,.046,0xf5d160,fade,-.55,u*2,TAU,4)
    g.gem(p,.074,.17,0xffe398,fade)
  }else if(id==='columbia_06'){
    for(const sign of [-1,1]){
      const nozzle=offset(from,a,-.25,.31*sign,.71)
      const trail=offset(nozzle,a,-.39*u,.08*sign,-.18)
      point(b,nozzle,trail,.085,0x88351d,0xd59086,fade)
      g.line(nozzle,trail,.036,0xffb783,fade,0)
    }
  }else if(id==='columbia_11'||id==='columbia_12'){
    const red=skill?0xff5127:0xe4e8ef
    for(const s of [-1,1])hoop(g,offset(p,a,0,.22*s,-.13),a,.112,.112,.025,red,fade,.64,0,TAU,7)
  }else if(id==='columbia_15'&&(mode==='link'||mode==='breakout')){
    for(const s of [-1,1]){
      const q=offset(p,a,0,.25*s)
      point(g,q,offset(q,a,.28*u,.19*s,.33*s),.051,0xa83424,0xff5133,fade)
    }
  }else if(id==='columbia_14'||id==='kazdel_15'){
    const center=lift(from,1.44)
    const red=id==='kazdel_15'
    hoop(g,center,a,.38,.36,.028,red?0xff4555:0xd2e3f8,fade,red?-.48:1.4,u*1.5,TAU*.87,12)
  }else if(id==='kazdel_03'||id==='seaborn_base'){
    for(const s of [-1,1]){
      const q=offset(p,a,0,.27*s,.18)
      point(g,lift(q,-.103),lift(q,.138),.043,0xbcbcbc,pearl,fade)
    }
  }
}

// Draw a mechanical sight facing down the attack ray, not a HUD decal.
function sight(b,g,p,a,r,ink,edge,alpha){
  for(let i=0;i<4;i++){
    const start=i*TAU/4+.24
    hoop(b,p,a,r,r,.036,ink,alpha,0,start,1.09,4)
    hoop(g,p,a,r-.018,r-.018,.013,edge,alpha,0,start,1.09,4)
    const s=i*TAU/4
    g.line(offset(p,a,0,r*cos(s),r*sin(s)),offset(p,a,0,.48*r*cos(s),.48*r*sin(s)),.018,edge,alpha,.009)
  }
}

export function gather(e,b,g,t){
  const {profile,from,to,ink,edge,skill,step}=e
  const {shape,force,hand,height,wind}=profile
  const a=aim(from,to),phase=t/e.hit
  const reach=Math.min(Math.hypot(to[0]-from[0],to[2]-from[2])*.31,.44)
  const u=saturate(phase/wind),fade=sine(phase/(reach<.01?1.08:wind+.42))
  if(fade<.01)return
  const p=offset(from,a,reach*(.7+.3*u),0,height)
  const r=(skill?.44:.29)*force,dir=e.team?-hand:hand
  const angle=step*.7+u*dir
  fittings(e,b,g,p,a,u,fade)
  if(arrows.has(shape)||firearms.has(shape)){
    const bead=offset(p,a,.25)
    const focus=arrows.has(shape)?lift(to,.66):bead
    if(shape==='aim'||shape==='pierce'||shape==='bombard'||shape==='volley'){
      const target=lift(to,.65)
      sight(b,g,target,a,.61-.32*out(u),ink,edge,fade)
      g.line(bead,target,.009,edge,.36*fade)
    }else if(shape==='crossray'){
      for(let i=0;i<4;i++){
        const end=offset(from,a+i*TAU/4,.55*u,0,height)
        g.line(lift(from,height),end,.034,edge,fade,.003)
      }
    }else{
      hoop(g,focus,a,.27-.13*u,.27-.13*u,.022,edge,fade,.16)
    }
    if(arrows.has(shape)){
      const nock=offset(p,a,-.19-.2*u)
      for(const s of [-1,1]){
        const tip=offset(p,a,.08,.31*s,.18*s)
        g.line(tip,nock,.012,edge,.86*fade)
        point(b,tip,offset(p,a,.19),.042,ink,edge,fade)
      }
    }else{
      const kick=sine((phase-wind+.09)/.38)
      if(kick>0)for(let i=0;i<5;i++){
        const f=i*TAU/5
        point(b,p,offset(bead,a,.14+kick*(i===0?.46:.13),.16*cos(f),.16*sin(f)),.068,ink,edge,kick)
      }
    }
    return
  }
  if(melee.has(shape)){
    // Rake short streaks toward the actual forward hand or jaw.
    const heavy=shape==='hammer'||shape==='piston'
    const center=offset(p,a,.12,.1*dir,heavy?.42*u:0)
    for(const s of [-1,1]){
      const side=s*r*(.96-.36*u)
      const tail=offset(center,a,-r*(heavy?1.25:1),side,heavy?.3*dir:.12*s)
      const mid=offset(center,a,-.08,side*.74,.06*s)
      b.tri(tail,mid,center,ink,0,.83*fade,.12*fade)
      g.line(tail,mid,.004,edge,.83*fade,.026)
    }
    if(heavy)hoop(b,center,a,r*.7,r*.7,.051,ink,fade,.82,angle,4.6,8)
    if(shape==='charge'||shape==='drill')for(let i=0;i<3;i++){
      const tail=offset(from,a,-(.38+i*.16),.31*(i-1),.14)
      g.line(tail,offset(tail,a,.5*u),.034,edge,fade,.012)
    }
    return
  }
  if(shape==='iris'||shape==='edict'||shape==='void'){
    const center=lift(p,.32)
    eye(b,g,center,a,r*(.68+.44*u),fade,ink,edge)
    return
  }
  if(shape==='mirror'||shape==='ward'||shape==='mirrorGuard'||shape==='prison'||shape==='shackle'){
    for(let i=0;i<4;i++){
      const f=angle+i*TAU/4
      const q=offset(p,a,.12,(.52-.24*u)*cos(f),(.52-.24*u)*sin(f))
      point(b,offset(q,a,-.14,-.086*sin(f),.086*cos(f)),offset(q,a,.19,.084*sin(f),-.084*cos(f)),
        r*.24,ink,edge,fade)
      g.line(q,p,.013,edge,.43*fade,.004)
    }
    return
  }
  if(radiant.has(shape)){
    for(let i=0;i<2;i++){
      const rad=r*(.95+.38*i-.43*u)
      hoop(i?b:g,lift(p,.04),a,rad,rad*.89,i?.049:.019,i?ink:edge,fade,.5+i*.54,angle,TAU,11)
    }
    return
  }
  const organic=sea.has(shape)
  const n=organic?4:skill?6:3
  const base=organic?lift(from,height*.45):p
  for(let i=0;i<n;i++){
    const az=(i*TAU/n)+angle
    const radius=r*(1.32-u*.84)
    const outer=offset(base,az,radius,0,(organic?.3:.18)*sin(az*2)+.18*u)
    if(organic){
      const end=lift(outer,.22+.08*cos(az))
      point(b,outer,end,.055,ink,edge,fade)
      g.line(outer,lift(base,-.15),.029,edge,fade*.7,.009)
    }else{
      const end=offset(base,az+.4,radius+.13,0,.21*cos(az))
      b.tri(base,outer,end,ink,.08*fade,.77*fade,.32*fade)
      g.line(outer,end,.028,edge,fade,.002)
    }
  }
  b.gem(p,r*.43*u,r*.7*u,ink,fade)
  g.gem(p,r*.29*u,r*.53*u,edge,fade)
}

export function eye(b,g,p,a,r,open,ink,edge){
  const k=r*.4*open
  if(k<.002)return
  for(const s of [-1,1]){
    let last=offset(p,a,0,-r)
    for(let i=1;i<=8;i++){
      const u=i/8
      const q=offset(p,a,.04*sine(u),r*(2*u-1),s*k*sine(u))
      b.tri(last,q,p,inkBlack,open*.95)
      g.line(last,q,.019,edge,open,.024)
      last=q
    }
  }
  const pupil=offset(p,a,.085)
  b.gem(pupil,k*.76,k*1.12,ink,open)
  g.gem(offset(pupil,a,.035),k*.28,k*.96,edge,open)
}

function bolt(b,g,start,end,a,v,ink,edge,width,arc,side,metal){
  const path=k=>offset(mix(start,end,k),a,0,side*sine(k),arc*sine(k))
  const u=saturate(v),alpha=1-saturate((v-.98)*4.6)
  if(u<=0||alpha<.008)return
  const head=path(u),back=path(Math.max(0,u-.31))
  const neck=mix(head,back,.42)
  point(b,neck,head,width,metal??ink,pearl,alpha)
  g.line(back,neck,.019,edge,alpha,.033)
  for(const s of [-1,1])b.tri(back,offset(back,a,-.09,.09*s,.045*s),mix(back,head,.44),ink,.9*alpha)
  ribbon(b,g,k=>path(Math.max(0,u-(1-k)*.54)),a,width*.38,.32,ink,edge,.76*alpha,7)
}

function swing(e,b,g,origin,target,a,v,alpha,mirror){
  const {profile,ink,edge,skill}=e
  const {shape,force}=profile
  const u=saturate(v),power=(skill?1.13:.93)*force
  const hand=mirror*profile.hand
  if(shape==='pike'||shape==='charge'){
    const tip=mix(origin,target,u),rear=mix(origin,tip,.28)
    const base=mix(tip,rear,.38)
    const span=.117*power
    point(b,base,tip,span,ink,edge,alpha)
    point(g,mix(tip,base,.74),tip,span*.47,edge,pearl,alpha)
    for(const s of [-1,1]){
      const fin=offset(base,a,-.16,s*span*1.75,.09*s)
      b.tri(fin,mix(base,tip,.66),rear,ink,alpha,alpha*.7,0)
      g.line(fin,tip,.013,edge,alpha,.004)
      if(shape==='charge')g.line(offset(origin,a,0,s*.33,-.29),offset(tip,a,0,s*.18,-.18),.038,edge,alpha*.7,0)
    }
    g.line(origin,base,.043,edge,alpha*.74,.018)
    return
  }
  if(shape==='hammer'||shape==='fist'||shape==='piston'){
    const isHammer=shape==='hammer'
    const arc=isHammer?.85:.14
    const path=k=>offset(mix(origin,target,k),a,0,.08*hand*sine(k),arc*sine(k))
    const head=path(u),r=.21*power
    const tail=path(Math.max(0,u-.29))
    ribbon(b,g,x=>path(Math.max(0,u-.55*(1-x))),a,r,isHammer?.14:.65,ink,edge,.94*alpha)
    if(isHammer){
      point(b,offset(head,a,0,-r,-.07),offset(head,a,0,r,.06),r,inkBlack,ink,alpha,.53)
      for(let i=0;i<4;i++){
        const q=path(Math.max(0,u-(i+1)*.083))
        hoop(b,q,a,.082,.075,.031,i%2?edge:ink,alpha,i%2?.63:-.63,0,TAU,6)
      }
    }else{
      point(b,tail,head,r,ink,edge,alpha,.74)
      for(let i=0;i<2;i++){
        const p=mix(head,tail,.23+i*.6)
        hoop(i?b:g,p,a,r*1.23,r*1.23,.032,i?ink:edge,alpha,0,0,TAU,6)
      }
    }
    return
  }
  const double=e.mode==='cross'||e.mode==='cleave'||e.mode==='breakout'
  for(let i=0;i<(double?2:1);i++){
    const shift=v-i*.17
    if(shift<=0)continue
    const spin=i?-hand:hand
    const tilt=spin*(.53+.17*sin(e.step))
    const path=k=>{
      const t=(k-.82)*1.67+shift,angle=(t-1)*1.78
      const dist=Math.hypot(target[0]-origin[0],target[2]-origin[2])
      const span=Math.min(1.03,dist*.63)
      const p=mix(origin,target,1-(1-cos(angle))*span/Math.max(.01,dist))
      return offset(p,a,0,sin(angle)*span*spin,.09+tilt*sin(angle)*span)
    }
    ribbon(b,g,path,a,.17*power,tilt+Math.PI/2,i?edge:ink,i?pearl:edge,alpha*out(shift*2.8),16)
  }
}

// Special modes already have a unique trail in effects.js. Return false to
// keep that path while replacing the anticipation and contact on either end.
export function weaponFlight(e,b,g,origin,target,a,v,index){
  const {profile,ink,edge,mode,skill}=e
  const {shape,force}=profile
  if(['mark','storm','shaft','breach','tusk','furrow','snap','trackBite','barb','stinger','hatch','brood','sting','reflux','budLink','link','breakout','night','silver','wing','jaw','clamp','cage','latch','roots','frond','vein','throne','current','wake','shards','split','redArc','bite'].includes(mode))return false
  const alpha=1-saturate((v-1)*4.3)
  const u=saturate(v),h=sine(v)
  const thickness=(skill?.12:.085)*force*(index?.76:1)
  if(arrows.has(shape)){
    if(v>0)bolt(b,g,origin,target,a,shape==='aim'?v*v:v,ink,edge,thickness,.08,0,boltMetal[e.id])
    return true
  }
  if(e.id==='kazdel_06'&&v>.16&&alpha>0){
    const progress=saturate((v-.16)/.84)
    const path=k=>{
      const u=progress*(.09+.91*k)
      return offset(mix(origin,target,u),a,0,-.21*sine(u),.43*(1-u))
    }
    ribbon(b,g,path,a,.113*force,.86,0x535568,0xe7ebf1,alpha,10)
    if(!skill)return true
  }
  if(strokes.has(shape)&&mode!=='surge'){
    if(v>0&&alpha>0)swing(e,b,g,origin,target,a,v,alpha,e.team?-1:1)
    return true
  }
  if(shape==='shot'||shape==='shell'||shape==='quill'){
    if(v<=0||alpha<=0)return true
    const shell=shape==='shell',quill=shape==='quill'
    const n=quill?(skill?5:3):1
    const w=thickness*(shell?1.64:quill?.74:.89)
    for(let j=0;j<n;j++){
      const side=j-(n-1)/2
      const path=k=>offset(mix(origin,target,k),a,0,side*.4*sine(k),sine(k)*(shell?.98:quill?.18+.07*j:.029))
      const head=path(u),tail=path(Math.max(0,u-(shell?.16:.32)))
      point(b,tail,head,w,shell?inkBlack:ink,edge,alpha,shell?.53:.19)
      if(shell){
        hoop(g,mix(head,tail,.44),a,w,w,.035,edge,alpha,.4-u*.8,0,TAU,8)
        for(let i=0;i<5;i++){
          const k=Math.max(0,u-.075*i-.15)
          const q=lift(path(k),.15*i*k)
          b.gem(q,.07+.024*i,.09+.018*i,inkBlack,alpha*(.62-i*.095))
        }
      }
      ribbon(b,g,k=>path(Math.max(0,u-(1-k)*.42)),a,w*.73,.37,ink,edge,.85*alpha,8)
    }
    return true
  }
  if(shape==='ray'||shape==='crossray'){
    if(v<=0||alpha<=0)return true
    const end=mix(origin,target,saturate(v*1.4))
    b.line(origin,end,thickness*1.2,ink,alpha)
    g.line(origin,end,thickness*.43,pearl,alpha)
    for(let i=0;i<3;i++){
      const p=mix(origin,end,(u*1.8+i/3)%1)
      hoop(g,p,a,.14,.14,.034,edge,.73*alpha,0,u*3,TAU,4)
    }
    if(shape==='crossray'&&!index&&!e.targets.length){
      // Show the emitter's four ports, without suggesting hits on empty tiles.
      for(let i=1;i<4;i++){
        const end=offset(origin,a+i*TAU/4,.61*out(u))
        b.line(origin,end,.07,ink,alpha,.023)
        g.line(origin,end,.033,edge,alpha,.008)
      }
    }
    return true
  }
  if(radiant.has(shape)){
    for(let i=0;i<3;i++){
      const k=v-i*.19
      if(k<=0||k>=1)continue
      const p=mix(origin,target,k),r=(.12+.46*k)*force
      hoop(b,p,a,r,r*.86,.067,ink,sine(k),.14,0,TAU,12)
      hoop(g,p,a,r,r*.86,.02,edge,sine(k),.14,0,TAU,12)
    }
    return true
  }
  if(magic.has(shape)){
    if(v<=0||alpha<=0)return true
    const twin=shape==='twin'
    for(let j=0;j<(twin?2:1);j++){
      const side=(j?-1:1)*(twin?.56:.18)
      const path=k=>offset(mix(origin,target,k),a,0,side*sine(k),(.39-j*.3)*sine(k))
      const p=path(u),r=thickness*(1.35+.45*h)
      ribbon(b,g,k=>path(Math.max(0,u-(1-k)*.63)),a,thickness*.84,j?-1:1,ink,edge,alpha)
      if(shape==='iris')eye(b,g,p,a,r*2.1,alpha,ink,edge)
      else{
        b.gem(p,r,r*1.7,ink,alpha,.06,a+u*6)
        g.gem(p,r*.54,r,edge,alpha,.03,a+u*6)
        const spin=u*TAU+e.step
        for(let i=0;i<3;i++)hoop(g,p,a,r*1.46,r*1.49,.026,edge,alpha,.57,spin+i*TAU/3,1.41,4)
      }
    }
    return true
  }
  return false
}
