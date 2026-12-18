import * as T from 'three'
import {signature,actionPhase,strikePhase} from './fx/signatures.js'
import {gather,weaponFlight} from './fx/weapons.js'
import {contact,falling,paintMarker} from './fx/contacts.js'
import {finisher} from './fx/finishers.js'

// Each entry assigns a contact pattern, an ability and its two inks. The
// labels in the armory use the same table as the battlefield renderer.
const patterns={
  snap:'交错犬齿',trackBite:'追猎牙痕',shaft:'落锤',breach:'碎甲断面',tusk:'角突',furrow:'掘进脊线',
  barb:'蜂刺',stinger:'赤刺突阵',hatch:'孵化投射',brood:'星囊抛投',sting:'注亡棘针',budLink:'分枝抽取',reflux:'养分回流',
  shards:'碎镜',split:'群像映射',vein:'猩红丝线',throne:'血雾王冠',
  night:'影蚀',blackout:'黑雾裂隙',chime:'寒钟',gale:'暴雪击退',
  redArc:'赤月',blades:'凝血剑阵',silver:'银羽贯刺',wing:'翼列冲锋',
  jaw:'咬合',clamp:'蓄能连击',latch:'电锁',cage:'双重禁闭',link:'断镣',breakout:'破枷连斩',
  frond:'摇曳触须',roots:'寄生繁殖',bite:'深海颚',feast:'吞噬进化',wake:'鱼尾浪',current:'洋流汇聚',
  barrier:'晶障拔地',lift:'掩体升起',repel:'震退',recall:'回召',borrow:'借时',
  freeze:'冰封矿脉',retarget:'预告改道',shatter:'碎石',forbid:'禁赛',exchange:'换位',
  pull:'牵引',reset:'重载',dive:'潜行',shoal:'浅滩',invert:'护盾反转',dispel:'驱散',
  cut:'弧刃',cross:'交叉斩',pierce:'贯刺',maul:'震地',claw:'裂爪',crush:'重拳',
  arrow:'贯穿矢',bolt:'术弹',spark:'电弧',beam:'脉冲束',shell:'弧线炮击',
  leech:'汲血丝',spray:'孢子群',fang:'獠牙',swell:'涌浪',trident:'三棱刺',
  bell:'钟鸣音环',dash:'冲阵锋线',duet:'双声共振',eclipse:'黯蚀星环',bind:'荆棘囚笼',
  blood:'回流血契',cleave:'焰刃连斩',gate:'开门唤灵',energy:'充能晶体',
  web:'连锁电网',blight:'枯土棘刺',bloom:'愈合花阵',twin:'分光连矢',
  mark:'延时标定',storm:'陨落冲击',flock:'呼唤兽群',drop:'空降落点',
  spear:'弧光长矛',frost:'寒晶棱柱',wave:'霜潮扇面',fury:'怒焰爆裂',
  fog:'黑雾扩散',guard:'护盾屏障',salute:'旌旗鼓舞',pounce:'夹击钳痕',
  aim:'聚焦狙击',break:'破甲重矢',judge:'降光裁决',prize:'金色补给',
  veil:'隐匿烟幕',shock:'震荡波',cuff:'赤链缠身',prism:'棱镜护甲',coil:'电荷注入',
  sweep:'多向脉冲',combo:'多段铁拳',rush:'提速气流',surge:'热压释放',free:'断链解放',
  short:'短路冲击',nerve:'神经电刺',coral:'溟痕生长',glow:'尾光追击',echo:'回声波纹',
  hunt:'回旋猎食',shriek:'裂礁声波',spine:'寻踪骨刺',tide:'溟潮冲刷',spores:'孢子裂变',
  bud:'芽体孵化',deep:'深海涡流',evolve:'捕食蜕变',halo:'同化修复',cleanse:'净化流光'
}
const book=Object.create(null)
function map(side,entries,tactics){
  for(const [i,[attack,skill,main,edge]] of entries.entries()){
    const suffix=i<entries.length-2?String(i+1).padStart(2,'0'):i===entries.length-2?'base':'spawn'
    book[side+'_'+suffix]={attack,skill,main,edge,step:i+1}
  }
  for(const [i,[skill,main,edge]] of tactics.entries())
    book[side+'_t'+(i+1)]={skill,main,edge,step:20+i}
}
map('kazdel',[
  ['bell','bell',0xf34344,0xffd985],
  ['pierce','dash',0xff6334,0xffef94],
  ['bolt','duet',0xba3d8f,0xff92e2],
  ['cut','eclipse',0x77204e,0xf5577e],
  ['trident','bind',0x9a27bc,0xff60c8],
  ['leech','blood',0xd70d3e,0xff7352],
  ['bolt','eclipse',0x6837bc,0xdd8aff],
  ['cross','cleave',0xff322c,0xffae35],
  ['pierce','gate',0x9538f0,0x69f3ff],
  ['bolt','energy',0xf64973,0xffe174],
  ['spark','web',0xbb3ec4,0xff79fa],
  ['maul','blight',0x72349d,0xf07c93],
  ['spray','bloom',0x13d394,0xffd96e],
  ['shards','split',0x00987a,0xffef6a],
  ['vein','throne',0xc60637,0xffb56b],
  ['shell','bell',0xc12432,0xffb258],
  ['claw','guard',0xbd3bdf,0xff8dee]
],[
  ['recall',0xfd513e,0xffce6c],['dispel',0xb35de8,0xff638d],['blood',0xea123b,0xff9070],
  ['barrier',0xac287e,0xfdba93],['gate',0xe56ecf,0x9b87ff],['energy',0xe0383e,0xfaa854],
  ['blight',0x6c243f,0xbc8dff],['borrow',0xf24729,0xffcf51]
])
map('ursus',[
  ['fang','flock',0x9cc9e3,0xffd06a],
  ['cut','dash',0x288eef,0x9bffff],
  ['arrow','drop',0x45b5ed,0xd6fcff],
  ['trident','spear',0xff7e28,0xffe393],
  ['bolt','blood',0x6fbaff,0xf0ffff],
  ['shell','mark',0xfd522d,0xffcc3e],
  ['cut','bind',0x188bbc,0xcaedff],
  ['bolt','frost',0x3287f5,0x73ebff],
  ['tusk','furrow',0xdb3328,0xffd5a3],
  ['snap','trackBite',0x97df31,0xf2ffa8],
  ['shaft','breach',0xf45c23,0xffedcc],
  ['night','blackout',0x321939,0xcba3ff],
  ['beam','mark',0xec2e2e,0xfff282],
  ['barb','stinger',0xce1822,0xff9671],
  ['chime','gale',0x4c556f,0xe7fbff],
  ['shell','mark',0xff4c2b,0xfcb943],
  ['fang','salute',0x8ac3e7,0xfaefba]
],[
  ['lift',0x46bfff,0x96f8ff],['repel',0xb7e9ee,0xff883d],['salute',0xff692f,0xffe798],
  ['mark',0xff6942,0xfddf9b],['fog',0x242236,0xc08dff],['flock',0x84d0ee,0xe5ffff],
  ['freeze',0x339bcd,0xffbf6e],['retarget',0xffab32,0x9be6ff]
])
map('kazimierz',[
  ['claw','pounce',0x9f7af3,0xffdd87],
  ['pierce','guard',0xd99e21,0xffef94],
  ['arrow','aim',0x5c49ce,0xe2acff],
  ['maul','fury',0xfc3e35,0xffab3f],
  ['arrow','break',0xab5acb,0xfcceff],
  ['pierce','judge',0xdcad40,0xffffc2],
  ['beam','prize',0xe8a713,0xfef19b],
  ['cross','veil',0x4a34ac,0xd672ff],
  ['bolt','mark',0xff9011,0xffdb53],
  ['trident','fog',0x643794,0xffce75],
  ['cut','cleave',0x7914c7,0xd493fa],
  ['maul','shock',0xa593d8,0xffd457],
  ['arrow','mark',0xb570f6,0xffed99],
  ['redArc','blades',0xd71932,0xffbd48],
  ['silver','wing',0x6e93ce,0xf8fdff],
  ['beam','salute',0xffa51e,0xfff281],
  ['pierce','bloom',0xff2646,0xffd06a]
],[
  ['prize',0xe4ab27,0xfff18e],['shatter',0x9d53d1,0xefbcff],['forbid',0xf5a227,0xffe796],
  ['gate',0xe73e50,0xf6c358],['exchange',0x513f8b,0xf87cee],['mark',0xea7d30,0xffed7e],
  ['repel',0x431685,0xdf98ff],['salute',0xef8838,0xffdc3b]
])
map('columbia',[
  ['spark','coil',0x16e4f5,0x93fbff],
  ['crush','guard',0x1296cc,0x82edff],
  ['beam','energy',0x08cedc,0xffaf2b],
  ['cut','prism',0x1ee3dd,0xc1faff],
  ['spark','sweep',0x30bff3,0xffd735],
  ['crush','combo',0xf39923,0xe0fcff],
  ['cut','rush',0x3ef4db,0xffd04a],
  ['maul','blood',0x3677c8,0x4dfafa],
  ['shell','surge',0xff621a,0xffe231],
  ['beam','web',0x2ebdff,0xfaf4a2],
  ['crush','combo',0xff591e,0xf7de74],
  ['cross','free',0x48cbda,0xff9d3c],
  ['pierce','dash',0x57e3e6,0xfcfdf2],
  ['jaw','clamp',0x1684fa,0xffd929],
  ['latch','cage',0xe88223,0xffedab],
  ['beam','coil',0x4db3ff,0x7bfdfa],
  ['spark','coil',0x16c1de,0xebfeff]
],[
  ['coil',0x20d8d7,0xabfaff],['pull',0xff903b,0x99f7ff],['invert',0x49c0e7,0xeefffe],
  ['blood',0x11b2bf,0xffb23e],['gate',0xff891b,0xaeeaff],['sweep',0x167ce8,0xfeff9b],
  ['cleanse',0x36d581,0xe6ffb8],['reset',0xfbaf21,0x93ffef]
])
map('seaborn',[
  ['fang','nerve',0x8d5dea,0x3affec],
  ['claw','coral',0x2da2ee,0x87ffff],
  ['bolt','glow',0x28dbc3,0xdc9bff],
  ['swell','echo',0x5053dc,0x62f4fb],
  ['claw','hunt',0x1570b4,0x5efde2],
  ['swell','shriek',0x5b50db,0xe17af3],
  ['trident','spine',0x36bad3,0xd0ff80],
  ['pierce','dash',0x09e4bd,0x9884fc],
  ['fang','shriek',0xa049de,0x6ffacf],
  ['maul','tide',0x3261b8,0x45e7eb],
  ['spray','spores',0xa03fea,0x26ffba],
  ['frond','roots',0x428ae6,0x78edc8],
  ['hatch','brood',0xff984e,0xffefcc],
  ['budLink','reflux',0xf52448,0x9cf7ff],
  ['bite','feast',0x9f54ff,0x5affd6],
  ['wake','current',0x376eda,0x71fffb],
  ['fang','veil',0x27b6e0,0x86ffd6]
],[
  ['coral',0x0867be,0xa85dfe],['pull',0x31a2d3,0x74ffff],['spores',0xa266e2,0x3de4ee],
  ['bud',0x26c5b5,0xca80ee],['cleanse',0x35cdba,0x83fff1],['dive',0x3f45bb,0x5bddd2],
  ['shoal',0x623ecf,0x5effef],['halo',0x4adbba,0xce86ff]
])
book.seaborn_injector={attack:'sting',skill:'bud',main:0xffb155,edge:0xffecbd,step:18}
book.seaborn_split={...book.seaborn_14,main:0xc64dff,edge:0xc2fcff}
book.mortar={attack:'storm',skill:'mark',main:0xff6526,edge:0xffea82,step:4}
book.turret={attack:'beam',main:0xff9726,edge:0xfff298,step:5}
book.roller={attack:'maul',main:0xff662a,edge:0xffde76,step:6}

const releasedModes={attack:'link',skill:'breakout'}
export function effectLabel(spec,type,released=!!spec?.releasedSkill&&spec.skill===spec.releasedSkill){
  const pair=released&&spec?.id==='columbia_15'?releasedModes:book[spec?.id]
  if(!released&&type==='attack'&&!spec?.leader&&spec?.kind!=='base')
    return signature(spec?.id,type)?.name||patterns[pair?.[type]]||''
  return patterns[pair?.[type]]||''
}
const TAU=Math.PI*2
const {sin,cos}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const band=(x,lo,hi)=>clamp((x-lo)/(hi-lo))
const ease=x=>1-(1-clamp(x))**3
const hump=x=>sin(Math.PI*clamp(x))
const move=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
const up=(p,y)=>[p[0],p[1]+y,p[2]]
const radial=(p,r,a,y=0)=>move(p,r*cos(a),y,r*sin(a))
const between=(a,b,u,h=0)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u+h,a[2]+(b[2]-a[2])*u]
const white=0xfffdeb
const dark=0x211c35

// Two dynamic batches shared by every simultaneous cast. World-space ribbons
// and facets instead of sprites keep the spell readable from either seat.
export class Paint {
  constructor(parent,additive,limit=32768){
    const geo=new T.BufferGeometry()
    this.pos=new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage)
    this.rgb=new T.BufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position',this.pos)
    geo.setAttribute('color',this.rgb)
    geo.setDrawRange(0,0)
    const mat=new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,depthTest:true,
      blending:additive?T.AdditiveBlending:T.NormalBlending,side:T.DoubleSide,
      toneMapped:false,fog:false
    })
    mat.forceSinglePass=true
    const m=this.mesh=new T.Mesh(geo,mat)
    m.name=additive?'Spell glints':'Spell strokes'
    m.frustumCulled=false
    m.visible=false
    m.renderOrder=additive?22:21
    parent.add(m)
    this.colors=new Map()
    this.count=0
  }
  // Avoid dropping a late-queued spell (or an entire unit's status) on
  // crowded maps. WebGL buffer lengths are immutable once uploaded.
  grow(){
    const geo=new T.BufferGeometry()
    for(const [key,attr] of [['pos','position'],['rgb','color']]){
      const old=this[key],array=new Float32Array(old.array.length*2)
      array.set(old.array)
      this[key]=new T.BufferAttribute(array,old.itemSize).setUsage(T.DynamicDrawUsage)
      geo.setAttribute(attr,this[key])
    }
    this.mesh.geometry.dispose()
    this.mesh.geometry=geo
  }
  tri(a,b,c,col,alpha=1,alphaB=alpha,alphaC=alpha){
    if(alpha<.008&&alphaB<.008&&alphaC<.008)return
    if(this.count+3>this.pos.count)this.grow()
    let ink=this.colors.get(col)
    if(!ink){ink=new T.Color(col);this.colors.set(col,ink)}
    const i=this.count
    this.pos.setXYZ(i,...a)
    this.pos.setXYZ(i+1,...b)
    this.pos.setXYZ(i+2,...c)
    this.rgb.setXYZW(i,ink.r,ink.g,ink.b,clamp(alpha))
    this.rgb.setXYZW(i+1,ink.r,ink.g,ink.b,clamp(alphaB))
    this.rgb.setXYZW(i+2,ink.r,ink.g,ink.b,clamp(alphaC))
    this.count+=3
  }
  wash(p,r,col,center,edge=0,n=6){
    let a=radial(p,r,0)
    for(let i=1;i<=n;i++){
      const b=radial(p,r,i*TAU/n)
      this.tri(p,a,b,col,center,edge,edge)
      a=b
    }
  }
  quad(a,b,c,d,col,alpha){
    this.tri(a,b,c,col,alpha)
    this.tri(c,d,a,col,alpha)
  }
  line(a,b,width,col,alpha=1,tip=width){
    if(alpha<.008)return
    const dx=b[0]-a[0],dz=b[2]-a[2]
    const distance=Math.hypot(dx,dz)
    const x=distance>.00001?-dz/distance:1
    const z=distance>.00001?dx/distance:0
    this.quad(move(a,x*width,0,z*width),move(b,x*tip,0,z*tip),
      move(b,-x*tip,0,-z*tip),move(a,-x*width,0,-z*width),col,alpha)
  }
  ring(p,r,w,col,alpha=1,n=24,theta=0,span=TAU,lift=0){
    if(alpha<.008||r<.005||w<=0)return
    const inner=Math.max(.001,r-w)
    let a=radial(p,r,theta),b=radial(p,inner,theta,lift)
    for(let i=1;i<=n;i++){
      const t=theta+span*i/n
      const c=radial(p,r,t),d=radial(p,inner,t,lift)
      this.quad(a,b,d,c,col,alpha)
      a=c;b=d
    }
  }
  gem(p,r,h,col,alpha=1,lean=0,angle=0){
    if(alpha<.008||r<.001)return
    const top=radial(p,lean,angle,h),base=up(p,-h*.64)
    for(let i=0;i<4;i++){
      const a=radial(p,r,i*TAU/4+angle),b=radial(p,r,(i+1)*TAU/4+angle)
      this.tri(top,a,b,col,alpha*(i%2?.7:1))
      this.tri(base,b,a,col,alpha*(i%2?.98:.58))
    }
  }
  flush(){
    this.mesh.visible=this.count>0
    this.mesh.geometry.setDrawRange(0,this.count)
    if(!this.count)return
    for(const a of [this.pos,this.rgb]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,this.count*a.itemSize)
      a.needsUpdate=true
    }
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

function flash(b,g,p,r,ink,opacity=1){
  b.gem(p,.205*r,.36*r,ink,opacity)
  g.gem(p,.14*r,.28*r,white,.94*opacity)
  for(let j=0;j<6;j++){
    const a=j*TAU/6+.21
    g.line(p,radial(p,(j%2?.36:.65)*r,a),r*.086,ink,.86*opacity,0)
  }
}
function spray(b,g,p,u,ink,accent,n=9,reach=1,twist=0){
  if(u<0||u>=1)return
  const alpha=1-u*u
  for(let j=0;j<n;j++){
    const a=j*2.39996+twist
    const r=(.55+.49*sin(j*7.1)**2)*reach
    const h=.46+.42*cos(j*2.32)**2
    const point=q=>radial(p,r*(.1+q),a,h*4*q*(1-q)-.32*q)
    const q=point(u)
    b.line(point(Math.max(0,u-.22)),q,.026*reach,j%3?ink:accent,alpha,.005)
    g.gem(q,.046*alpha,.09*alpha,accent,alpha,.09*alpha,a)
  }
}
function lightning(b,g,a,z,width,col,edge,tick,volatility=.18){
  let prev=a
  for(let i=1;i<=9;i++){
    const u=i/9
    const s=volatility*hump(u)
    const next=move(between(a,z,u),s*cos(i*7.43+tick),s*sin(i*8.148+tick),s*cos(i*3.271-tick))
    b.line(prev,next,width,col,.94)
    g.line(prev,next,width*.46,edge)
    prev=next
  }
}
// A comet has a moving tapered head and curved ribbon; alpha decays toward
// the tail. Side offset is perpendicular to its flight, even over a cliff.
function comet(b,g,origin,goal,u,angle,ink,accent,width,loft=0,bend=0,trail=.46){
  if(u<0||u>1.35)return
  const sample=t=>radial(between(origin,goal,t,hump(t)*loft),bend*hump(t),angle+Math.PI/2)
  const alpha=1-band(u,1,1.35)
  let last=sample(clamp(u))
  g.gem(last,width*1.38,width*1.65,accent,alpha)
  b.gem(last,width*1.88,width*1.83,ink,.72*alpha)
  for(let i=1;i<=8;i++){
    const t=u-i*trail/8,s=1-i/8
    const pt=sample(clamp(t))
    b.line(last,pt,width*(s+.19),ink,alpha*(s+.22),width*s)
    g.line(last,pt,width*.43*(s+.1),accent,alpha,width*.45*s)
    if(t<=0)break
    last=pt
  }
}
function crescent(b,g,p,angle,r,tilt,progress,ink,edge,thickness=.24){
  if(progress<=0||progress>=1)return
  const alpha=hump(progress)**.66
  const length=2.82*alpha
  const start=angle-1.48+3*progress-length*.5
  let last,inner
  for(let j=0;j<=20;j++){
    const u=j/20,a=start+u*length
    const w=thickness*hump(u)
    const point=radial(p,r,a,tilt*sin(a-angle))
    const lower=radial(p,r-w,a,tilt*sin(a-angle)-w*.33)
    if(j){
      b.quad(last,point,lower,inner,ink,.97*alpha)
      g.line(last,point,.038*hump(u),edge,alpha)
    }
    last=point;inner=lower
  }
}
function runes(b,g,p,t,inks,kind,count,size,alpha){
  const [ink,edge]=inks
  const rotation=t*1.75
  b.ring(p,size,.043,ink,alpha,kind==='web'?8:30,rotation)
  b.ring(p,size*.82,.035,edge,alpha*.68,count,-rotation)
  for(let i=0;i<count;i++){
    const a=i*TAU/count+rotation
    const node=radial(p,size,a)
    g.ring(p,size+.01,.026,white,alpha*.9,4,a+.06,TAU/count*.33)
    b.line(radial(node,.105,a),radial(node,.17,a+Math.PI),.066,edge,alpha,0)
    g.gem(node,.051,.078,edge,alpha)
  }
}
function crest(b,g,p,t,ink,accent,alpha,mode){
  const sign=mode==='guard'?1:-1
  for(let i=0;i<6;i++){
    const a=i*TAU/6+sign*t*.7
    const h=.72+sin(i*2+t*7)*.13
    const x=radial(p,.76,a-.41,.14),y=radial(p,.76,a+.41,.14)
    const u=up(x,h),v=up(y,h)
    b.quad(x,y,v,u,ink,.34*alpha)
    b.line(u,v,.039,accent,alpha)
    b.line(x,u,.019,accent,.8*alpha)
    g.gem(radial(p,.71,a,h*.5+.14),.064,.174,accent,alpha)
  }
}
const closeRange=new Set(['cut','cross','pierce','maul','claw','crush','fang','dash','cleave','pounce','combo','hunt','cuff'])
const quiet=new Set(['bell','gate','energy','bloom','mark','flock','guard','salute','prize','veil','prism','coil','rush','free','bud','halo','cleanse','roots','barrier','lift','exchange','dive','shoal','reset','borrow','recall','retarget','invert','dispel'])
const branching=new Set(['duet','twin','blood','web','sweep','spores','mark','spray','leech','spark','arrow','bolt','wing','cage','current','split'])
const earth=new Set(['coral','frost','blight','tide','shock','surge','fury'])
const radiating=new Set(['swell','wave','echo','shriek','tide','deep','shoal','chime','gale','repel'])

// Tapered segments retain a silhouette even when the camera is reversed.
function tendril(b,g,root,tip,dir,t,ink,edge,alpha,width){
  let last=root
  for(let i=1;i<=10;i++){
    const k=i*.1
    const p=radial(between(root,tip,k,.3*hump(k)),.17*hump(k)*sin(k*8-t*12),dir+1.57)
    b.line(last,p,width*(1.1-k),ink,alpha,width*(1-k))
    g.line(last,p,.022,edge,alpha*.82,.016)
    if(i%3===0)b.gem(p,.055,.094,edge,alpha,.065,dir)
    last=p
  }
}

// A swept wing reads as vanes on the shaft. Animation opens both sides as
// the tip passes through the target, independent of the ground elevation.
function wings(b,g,tip,dir,span,ink,edge,alpha){
  for(const sign of [-1,1])for(let i=0;i<4;i++){
    const stem=radial(tip,-span*(.14+i*.17),dir,.03*i)
    const point=radial(stem,span*(.96-.14*i),dir+sign*(1.98+.1*i),span*(.38-.052*i))
    const tail=radial(stem,-.25*span,dir,-.04)
    b.tri(stem,point,tail,ink,alpha,.17*alpha,.74*alpha)
    g.line(stem,point,.047*span,edge,alpha,.005)
  }
}

// The leading edge of each strike reaches its mark at exactly the combat
// clock's contact fraction. Secondary targets can then echo the first hit.
function travel(e,b,g,from,dest,t,delay=0,index=0){
  const {ink,edge,hit,mode,skill,step}=e
  const origin=up(from,from===e.from?e.height:.61)
  const target=up(dest,.59)
  const scalar=actionPhase((t-delay)/hit,e.profile,skill)
  const v=(scalar-(skill?.42:.3))/(skill?.58:.7)
  if(scalar<0||scalar>1.32)return
  const x=dest[0]-from[0],z=dest[2]-from[2]
  const a=Math.atan2(z,x)
  const reach=Math.hypot(x,z)
  const width=skill?.13:.078
  const wind=hump(band(scalar,.05,.95))
  const twist=step*.47
  const mirror=e.team?-1:1
  // Animate along the actual ray, including when viewed from the other bank.
  // Keep the launch and impact phases tied to the actor's contact frame.
  if(mode==='furrow'||mode==='tusk'){
    const u=mode==='furrow'?band(scalar,.435,1):clamp(v)
    for(let j=0;j<6;j++){
      const k=u-j*.075
      if(k<0)continue
      const p=between(from,dest,k,.111),f=1-j/6
      b.gem(p,.183*f,.381*f,ink,f,-.24,a)
      for(const s of [-1,1]){
        const q=radial(p,.165+.072*j,a+1.57*s,.13*hump(k))
        b.gem(q,.091*f,.16*f,0x936452,f,.115,a+s)
        g.line(q,radial(q,-.27,a),.034,edge,f,.002)
      }
    }
    return
  }
  if(mode==='barb'||mode==='stinger'){
    const u=skill?band(scalar,.435,1):clamp(v)
    const tip=between(origin,target,u)
    for(const s of [-1,1]){
      const p=radial(tip,.33*s,a+1.57)
      b.line(radial(p,-.76,a,.14),tip,.012,ink,wind,.092)
      g.line(radial(origin,s*.32,a+1.57),p,.003,edge,wind,.042)
    }
    for(let i=1;i<=4;i++){
      const z=radial(tip,-.177*i,a)
      b.line(z,radial(z,.24,a),.04+i*.033,ink,1,.007)
      g.line(z,radial(z,.221,a),.034,edge,.81,.011)
    }
    return
  }
  if(mode==='shaft'||mode==='breach'){
    const tip=between(up(origin,.83),up(dest,.182),clamp(v),.54*hump(v))
    b.line(up(tip,.69),tip,.058,ink,wind,.184)
    for(const s of [-1,1]){
      const flank=radial(tip,.22*s,a+1.57)
      g.line(up(flank,.8),flank,.008,edge,wind,.052)
      b.gem(flank,.093,.207,0xaeb7c4,wind)
    }
    if(skill)for(let i=0;i<4;i++)b.ring(up(dest,.07),.72,.065,ink,wind,8,i*1.57+.18,1.23)
    return
  }
  if(mode==='snap'||mode==='trackBite'){
    const k=clamp(v),p=between(origin,target,k)
    for(const s of [-1,1]){
      const lip=radial(p,s*(.085+.33*hump(k)),a+1.57,.14*s)
      g.line(radial(origin,.19*s,a+1.57),lip,.016,edge,wind,.067)
      for(let i=0;i<4;i++){
        const fang=radial(lip,.21-i*.164,a)
        b.line(fang,radial(fang,-.214*s,a+1.57,-.19*s),.071,white,wind,.001)
      }
    }
    return
  }
  if(mode==='brood'||mode==='hatch'){
    const k=clamp(v),loft=skill?1.26:.78
    if(v<0)return
    const start=up(from,.96),p=between(start,target,k,hump(k)*loft)
    comet(b,g,start,target,v,a,ink,edge,.08,loft,0,.29)
    const alpha=1-band(v,.95,1.17)
    for(let i=0;i<8;i++){
      const spin=i*TAU/8+k*4
      b.line(p,radial(p,.279,spin,.18*sin(spin*2)),.068,edge,alpha,.004)
    }
    b.gem(p,.173,.256,ink,alpha)
    g.gem(p,.129,.18,white,alpha)
    return
  }
  if(mode==='sting'){
    for(const s of [-1,0,1]){
      const point=between(radial(origin,.18*s,a+1.57,.13*s),target,clamp(v))
      b.line(origin,point,.068,ink,wind,.008)
      g.line(origin,point,.023,edge,wind,.004)
    }
    return
  }
  if(mode==='budLink'||mode==='reflux'){
    for(const s of [-1,1]){
      const tip=between(origin,target,clamp(v),.143*s)
      const root=radial(origin,s*.288,a+1.57,.145*s)
      tendril(b,g,root,tip,a+s*.58,t,ink,edge,wind,.114)
    }
    return
  }
  if(mode==='storm'){
    if(e.profile)return falling(e,b,g,dest,v)
    if(v>=0){
      const high=move(dest,-1.3*mirror,4.1,-.51)
      comet(b,g,high,up(dest,.27),v,a,ink,edge,.24,0,0,.8)
      b.ring(up(dest,.1),.9-.54*clamp(v),.054,ink,.94,16)
    }
    return
  }
  if(mode==='mark'){
    const r=1.03-.4*ease(scalar)
    b.ring(up(dest,.16),r,.047,ink,.95,24)
    for(let j=0;j<4;j++){
      const dir=j*TAU/4+1.2*scalar
      b.line(radial(dest,r+.34,dir,.14),radial(dest,r*.55,dir,.14),.077,ink,1,.026)
      g.line(radial(dest,r+.34,dir,.16),radial(dest,r*.55,dir,.16),.025,edge)
    }
    g.line(origin,up(dest,.17),.025,edge,wind)
    comet(b,g,origin,up(dest,.14),v,a,ink,edge,.053)
    return
  }
  if(reach<.03)return
  if(e.profile&&weaponFlight(e,b,g,origin,target,a,v,index))return
  if(mode==='silver'||mode==='wing'){
    if(v<0)return
    const head=between(origin,target,clamp(v),.16*hump(v))
    const span=skill&&!index?1.05:.57
    comet(b,g,origin,target,v,a,ink,white,.094,.16,0,.94)
    wings(b,g,head,a,span*ease(v*1.7),ink,edge,1-band(v,.92,1.28))
    return
  }
  if(mode==='night'||mode==='redArc'||mode==='link'||mode==='breakout'){
    const progress=band(scalar,.46,1.28)
    const pivot=between(origin,target,.62)
    const r=Math.min(1.28,reach*.54+.12)
    crescent(b,g,pivot,a,r,.49*mirror,progress,ink,edge,.34)
    if(mode==='night'){
      b.wash(up(dest,.1),.76,dark,wind*.92)
      crescent(b,g,pivot,a,r*.82,.6*mirror,progress-.06,dark,ink,.29)
    }else if(mode==='redArc'){
      crescent(b,g,pivot,a,r*.91,-.4*mirror,1-progress,ink,edge,.18)
      comet(b,g,origin,target,v,a,ink,edge,.089,.57,-.32)
    }else{
      const head=between(origin,target,clamp(v))
      for(let j=1;j<=6;j++)b.ring(between(origin,head,j/6,.35*hump(j/6)),.103,.028,edge,wind,7,a,TAU,.05)
      if(skill)crescent(b,g,pivot,a,r+.04,-.65*mirror,1-band(scalar,.65,1.29),edge,white)
    }
    return
  }
  if(mode==='bite'||mode==='jaw'||mode==='clamp'){
    const arc=band(scalar,.52,1.3)
    for(const sign of [-1,1]){
      const pivot=radial(target,.68*sign*(1-ease(v)),a+1.57)
      crescent(b,g,pivot,a,.65,.62*sign,sign===1?arc:1-arc,ink,edge,.25)
      if(mode==='bite')tendril(b,g,origin,pivot,a+sign,t,ink,edge,hump(arc),.128)
      else if(v>0)lightning(b,g,origin,between(origin,pivot,clamp(v)),.036,ink,edge,Math.floor(30*t),.096)
    }
    return
  }
  if(mode==='latch'||mode==='cage'){
    if(v<0)return
    const head=between(origin,target,clamp(v),.32*hump(v))
    comet(b,g,origin,target,v,a,ink,edge,.091,.32)
    for(let j=0;j<2;j++)b.ring(head,.2+j*.11,.035,edge,wind,4,twist+t*4+j*.8,TAU,.07)
    return
  }
  if(mode==='frond'||mode==='roots'||mode==='vein'||mode==='throne'){
    if(v<0)return
    for(const sign of [-1,1]){
      const head=radial(between(origin,target,clamp(v),.23*sign*hump(v)),.34*sign*hump(v),a+1.57)
      tendril(b,g,origin,head,a+sign,t,ink,edge,1-band(v,.93,1.32),width)
    }
    return
  }
  if(mode==='wake'||mode==='current'||mode==='shards'||mode==='split'){
    if(v<0)return
    const sea=mode==='wake'||mode==='current'
    for(let j=-1;j<=1;j++){
      const bend=j*(skill?.82:.42),h=sea?.18:.5-j*.31
      comet(b,g,origin,target,v,a,ink,edge,.07,h,bend)
      const p=radial(between(origin,target,clamp(v),h*hump(v)),bend*hump(v),a+1.57)
      if(sea)b.ring(p,.43,.096,edge,wind,9,a-.94,1.88,.18)
      else b.gem(p,.16,.07,edge,wind,.38,a)
    }
    return
  }
  if(mode==='exchange'||mode==='pull'||mode==='recall'||mode==='dive'){
    comet(b,g,target,origin,v,a+Math.PI,ink,edge,.11,.35,.47)
    if(mode==='exchange'||mode==='dive')comet(b,g,origin,target,v,a,edge,white,.082,.35,.47)
    return
  }
  if(closeRange.has(mode)){
    const arc=band(scalar,.57,1.32)
    const pivot=between(origin,target,.5,-.13)
    const radius=Math.min(1.19,reach*.55)
    switch(mode){
      case 'cut':case 'cross':case 'cleave': {
        const tilt=.43*mirror*(step%2?1:-1)
        crescent(b,g,pivot,a,radius,tilt,arc,ink,edge)
        if(mode!=='cut')crescent(b,g,pivot,a,radius+.085,-tilt,1-band(scalar,.72,1.31),mode==='cleave'?edge:ink,white)
        break
      }
      case 'claw':case 'fang':case 'pounce':case 'hunt': {
        const teeth=mode==='claw'?3:2
        for(let j=0;j<teeth;j++){
          const sign=j-(teeth-1)*.5
          crescent(b,g,up(pivot,.28*sign),a,radius,.5*(teeth===3?1:sign*2),
            j===0&&teeth===2?1-arc:arc,ink,edge,.145)
        }
        if(mode==='hunt')comet(b,g,origin,target,v,a,ink,edge,.14,.19,1.15)
        break
      }
      case 'maul':case 'crush':case 'combo': {
        const r=mode==='maul'?.93:.5
        comet(b,g,origin,target,v,a,ink,edge,.137,r)
        if(v>0&&v<1){
          b.ring(up(dest,.128),.84-.53*v,.064,ink,.7,6,twist)
        }
        break
      }
      default: {
        const n=mode==='dash'?3:1
        for(let i=0;i<n;i++){
          const offset=i===0?0:i===1?-.24:.24
          comet(b,g,radial(origin,offset,a+Math.PI/2),radial(target,offset,a+Math.PI/2),
            v,a,i===0?ink:edge,white,i===0?.13:.045,.09,0,.89)
        }
      }
    }
    return
  }
  if(mode==='aim'||mode==='break'){
    b.line(origin,target,.026,ink,wind)
    g.ring(target,.35+.31*(1-clamp(scalar)),.034,edge,wind,8,twist+scalar)
    comet(b,g,origin,target,2*v-1,a,ink,edge,.108,0,0,.78)
    return
  }
  if(mode==='spark'||mode==='web'||mode==='short'||mode==='coil'||mode==='nerve'){
    if(v<0)return
    const tick=Math.floor(t*27)+step
    const end=between(origin,target,clamp(v*1.15))
    lightning(b,g,origin,end,mode==='spark'?.047:.07,ink,edge,tick,mode==='nerve'?.29:.18)
    if(mode==='web'||mode==='short'||mode==='coil')lightning(b,g,origin,end,.035,edge,white,tick+1,.34)
    return
  }
  if(radiating.has(mode)){
    for(let j=0;j<3;j++){
      const p=v-.14*j
      if(p<0||p>1)continue
      const q=between(origin,target,p,-.26)
      const radius=.24+.47*p
      b.ring(q,radius,.11,ink,.74,8,a-1.05,2.1,.19)
      g.ring(q,radius,.042,edge,.91,10,a-1.05,2.1)
    }
    return
  }
  if(mode==='beam'||mode==='sweep'){
    if(v>.04){
      const p=between(origin,target,clamp(v*1.08))
      b.line(origin,p,width,ink,.86)
      g.line(origin,p,width*.49,white,.97)
      if(mode==='sweep')for(const sign of [-1,1]){
        const offset=sign*.21*hump(v)
        g.line(radial(origin,offset,a+1.57),p,.029,edge)
      }
      g.gem(p,width*2,width*2.7,edge)
    }
    return
  }
  if(mode==='spray'||mode==='spores'||mode==='glow'){
    for(let j=0;j<3;j++){
      comet(b,g,origin,target,v-.05*j,a,j%2?edge:ink,j%2?white:edge,
        width*(j===1?.87:.64),.2+.2*j,(j-1)*.43,.51)
    }
    return
  }
  if(mode==='trident'||mode==='spear'||mode==='spine'){
    const n=mode==='spear'?1:3
    for(let j=0;j<n;j++){
      const d=n===1?0:(j-1)*.42
      comet(b,g,origin,target,v,a,ink,edge,n===1?.124:.054,.38,d,.83)
      if(v>=0&&v<1){
        const p=radial(between(origin,target,v,.38*hump(v)),d*hump(v),a+1.57)
        b.gem(p,.089,.03,white,.99,.36,a)
      }
    }
    return
  }
  if(mode==='shell'||mode==='surge'||mode==='drop'){
    const h=mode==='drop'?2.34:mode==='surge'?1.57:1.1
    comet(b,g,origin,target,v,a,ink,edge,width*1.4,h,.13,.44)
    return
  }
  const bend=(index%2?1:-1)*(mode==='duet'||mode==='twin'?.7:mode==='arrow'?0:.24)
  comet(b,g,origin,target,v,a,ink,edge,width,mode==='arrow'?.06:.35,bend,.56)
  if(mode==='duet'||mode==='twin')comet(b,g,origin,target,v,a,edge,white,.065,.06,-bend,.56)
}

function arrival(e,b,g,dest,q,index){
  if(q<0||q>=1)return
  const {ink,edge,mode,step,skill}=e
  const at=up(dest,.58),floor=up(dest,.134)
  const alpha=1-q*q
  const pop=1-ease(q*1.9)
  const size=index?.64:skill?1:.74
  const radius=.15+ease(q)*(.77+e.radius*1.22)
  const turn=q*TAU+step*.27
  if(mode==='mark'){
    if(e.profile)return paintMarker(e,b,g,floor,q)
    runes(b,g,floor,q,[ink,edge],mode,4,.64,alpha)
    b.line(up(dest,2.65),floor,.045,ink,alpha,.11)
    g.line(up(dest,2.65),floor,.02,edge,alpha,.03)
    return
  }
  if(e.profile){
    const featured=e.skill&&!index&&finisher(e,b,g,dest,q)
    contact(e,b,g,dest,q,index,featured)
    if(e.impact||featured)return
  }else if(!quiet.has(mode)){
    flash(b,g,at,(.58+pop)*size,edge,pop)
    spray(b,g,at,q,ink,edge,index?5:skill?11:7,size,step)
  }else{
    flash(b,g,up(dest,.97),.91*size,edge,pop)
  }
  if(mode==='tusk'||mode==='furrow'){
    for(let i=0;i<8;i++){
      const p=radial(floor,.26+.34*q,i*TAU/8)
      b.gem(p,.104,.377*hump(q),i%2?0x846159:ink,alpha,.17,i*TAU/8)
    }
    g.ring(floor,radius,.073,edge,alpha,12)
    return
  }
  if(mode==='shaft'||mode==='breach'){
    for(let i=0;i<6;i++){
      const a=i*TAU/6,r=.315+ease(q)*.625
      // Split the struck plate apart, leaving six jagged fault lines.
      const p=radial(floor,r,a),joint=radial(floor,r*.56,a+.16)
      b.line(floor,joint,.062,0x382d38,alpha,.039)
      g.line(joint,p,.035,ink,alpha,.008)
      if(skill)b.gem(up(p,.776*hump(q)),.094,.21,0xb7d8ee,alpha,.185,a)
    }
    b.ring(floor,radius,.104,edge,alpha,6)
    return
  }
  if(mode==='reflux'||mode==='budLink'){
    const end=up(e.from,.713),a=Math.atan2(end[2]-at[2],end[0]-at[0])
    for(const s of [-1,1])comet(b,g,at,end,q*1.28,a,ink,edge,.069,.32,.24*s,.34)
    return
  }
  if(mode==='sting'||mode==='brood'||mode==='hatch'){
    for(let i=0;i<7;i++){
      const theta=i*TAU/7,r=.563-.21*q
      b.gem(radial(floor,r,theta),.08,(skill?.79:.37)*hump(q),edge,alpha,-.159,theta)
      g.gem(radial(floor,r,theta,q+.1),.059,.117,ink,alpha)
    }
    return
  }
  if(mode==='snap'||mode==='trackBite'||mode==='barb'||mode==='stinger'){
    const a=Math.atan2(dest[2]-e.from[2],dest[0]-e.from[0])
    for(const s of [-1,1]){
      if(mode==='snap'||mode==='trackBite')crescent(b,g,at,a+s*1.57,.62,s*.68,q,ink,edge,.155)
      else g.line(at,radial(at,radius*1.15,a+s*.322,.321*s),.096*(1-q),edge,alpha,.001)
    }
    return
  }
  // Secondary cells only need small versions of the actual restraints.
  if(mode==='cage'||mode==='latch'){
    const r=(skill?.57:.37)+pop*.35
    for(let i=0;i<(skill?6:4);i++){
      const a=i*TAU/(skill?6:4)+.24*q
      const p=radial(floor,r,a)
      const top=up(p,(skill?1.4:.82)*ease((1-q)*2))
      b.line(p,top,.064,ink,alpha,.024)
      g.line(p,top,.023,edge,alpha)
      b.line(top,up(at,skill?1.04:.6),.032,edge,alpha)
    }
    g.ring(up(floor,.28+q*.55),r,.042,edge,alpha,6,.24*q)
  }
  if(mode==='clamp'||mode==='jaw'){
    const pulse=skill?Math.max(0,sin(q*4*Math.PI)):hump(q)
    for(const sign of [-1,1]){
      const a=sign*1.57,r=.44+.23*(1-pulse)
      b.ring(at,r,.147,ink,alpha,5,a-.96,1.92,.15)
      g.ring(at,r,.05,edge,alpha,5,a-.96,1.92)
      for(let k=-1;k<=1;k++)b.gem(radial(at,r,a+k*.54),.1,.1,edge,alpha,-.24,a+k*.54)
    }
  }
  if(mode==='leech'||mode==='blood'||mode==='evolve'||mode==='feast'||mode==='vein'){
    const dest2=up(e.from,e.height)
    const dir=Math.atan2(dest2[2]-at[2],dest2[0]-at[0])
    for(let i=0;i<3;i++){
      comet(b,g,at,dest2,q*1.37-i*.12,dir,ink,edge,.071,.77-.24*i,.48*(i-1))
    }
    if(q>.56)g.ring(up(e.from,.3+q*.54),.47,.06,edge,hump((q-.56)/.44),16)
  }
  if(index&&mode!=='web'&&mode!=='coil'&&mode!=='combo'){
    b.ring(floor,.15+.55*ease(q),.065,edge,alpha,10,turn*.21)
    return
  }
  if(mode==='shards'){
    const n=3
    for(let j=0;j<n;j++){
      const a=j*TAU/n+turn*.38,r=.35+.65*hump(q)
      const left=radial(floor,r,a-.25,.31),right=radial(floor,r,a+.25,.31)
      const tip=radial(floor,r+.18,a,.5+(skill?.94:.52)*hump(q))
      b.tri(left,tip,right,j%2?ink:dark,alpha)
      b.tri(left,radial(floor,r,a),right,ink,alpha)
      g.line(left,tip,.034,edge,alpha,.01)
      g.gem(between(left,right,.5),.057,.135,white,alpha)
    }
  }
  if(mode==='frond'){
    const n=3
    for(let i=0;i<n;i++){
      const a=i*TAU/n+.24*turn
      const tip=radial(floor,.6+.37*sin(4*q+i),a,(skill?1.35:.73)*hump(q))
      tendril(b,g,radial(floor,.37,a-.43),tip,a,q,ink,edge,alpha,.112)
      b.gem(tip,.13,.19,ink,alpha)
      g.gem(tip,.086,.135,edge,alpha)
    }
  }
  if(mode==='bite'){
    for(let i=0;i<9;i++){
      const a=i*TAU/9+q
      const tooth=radial(floor,.39+.55*(1-ease(q*1.7)),a,.18)
      b.gem(tooth,.173,.68*alpha,ink,alpha,-.33,a)
      g.gem(up(tooth,.39*alpha),.055,.34*alpha,edge,alpha,-.25,a)
    }
  }
  if(mode==='wake'||mode==='shoal'){
    b.wash(floor,radius,ink,.66*alpha,.06*alpha,16)
    for(let i=0;i<7;i++){
      const a=i*2.4+turn*.61,dist=.24+radius*(i%3+1)*.24
      const p=radial(floor,dist,a,.45*hump(q))
      b.ring(up(floor,.29*hump(q)),dist,.17,ink,alpha,8,a-.9,.9,.24)
      g.gem(p,.069,.12,edge,alpha,.15,a+1.57)
    }
  }
  if(mode==='chime'){
    const upstroke=hump(q)
    for(let i=0;i<3;i++){
      const a=i*TAU/3+.21*turn
      const bell=radial(at,radius*.64,a,upstroke*.58)
      b.gem(bell,.095,.24,0x981630,alpha,.15,a)
      g.gem(bell,.042,.14,0xff512d,alpha)
      b.ring(up(bell,-.19),.17+.07*upstroke,.027,edge,alpha,8,a)
    }
  }
  if(mode==='repel'||mode==='pull'){
    const dir=Math.atan2(dest[2]-e.from[2],dest[0]-e.from[0])+(mode==='pull'?Math.PI:0)
    for(let j=0;j<3;j++){
      const head=radial(at,.12+ease(q)*1.49-j*.41,dir)
      for(const sign of [-1,1]){
        const foot=radial(head,.56,dir+sign*2.3)
        b.line(foot,head,.056,ink,alpha,.095)
        g.line(foot,head,.021,edge,alpha,.038)
      }
    }
  }
  if(mode==='freeze'||mode==='barrier'||mode==='lift'||mode==='shatter'){
    const fall=mode==='shatter'
    const h=fall?(1-q):ease(q*2.8)
    for(let j=0;j<6;j++){
      const a=j*TAU/6
      const p=radial(floor,fall?.22+q:.67,a,fall?hump(q)*.54:0)
      const tip=up(p,h*(mode==='lift'?.55:1.3))
      if(mode==='lift'){
        const next=radial(floor,.67,a+TAU/6)
        b.quad(p,next,up(next,h*.55),tip,ink,.64*alpha)
        g.line(tip,up(next,h*.55),.032,edge,alpha)
      }else{
        b.gem(between(p,tip,.4),.213,h*.79,ink,alpha,fall?.33:-.15,a)
        g.line(p,tip,.046,edge,alpha,.006)
      }
    }
  }
  if(['recall','exchange','retarget','dive','borrow','reset','dispel','invert','forbid'].includes(mode)){
    const dir=mode==='reset'||mode==='borrow'?-1:1
    const hub=up(at,(mode==='forbid'?.81:0)+q*.51)
    for(const sign of [-1,1]){
      const angle=sign*1.57+dir*turn
      b.ring(hub,.67,.12,ink,alpha,15,angle,2.51,.06)
      g.ring(hub,.67,.041,edge,alpha,15,angle,2.51)
      const arrow=radial(hub,.61,angle)
      b.gem(arrow,.137,.055,edge,alpha,.29,angle-1.57)
    }
    if(mode==='forbid')b.line(radial(hub,.62,.8),radial(hub,-.62,.8),.115,edge,alpha)
    if(mode==='dispel')spray(b,g,hub,q,edge,white,12,1.25)
  }
  if(mode==='eclipse'||mode==='fog'||mode==='veil'){
    const sink=mode==='veil'
    const r=sink?1.18-.86*q:radius
    for(let i=0;i<9;i++){
      const point=radial(floor,r*.7,turn*.32+i*TAU/9,.24+.48*q)
      b.gem(point,.29*size,.46*size,i%3?dark:ink,alpha*.68,.18,turn+i)
    }
    b.ring(floor,r,.175,ink,alpha,16,turn,TAU,.52*alpha)
    g.ring(up(floor,.51*alpha),Math.max(.05,r-.175),.035,edge,alpha,16,turn)
  }
  if(mode==='bind'||mode==='cuff'){
    for(let i=0;i<2;i++){
      let prev=radial(floor,.57,turn+i*Math.PI)
      for(let j=1;j<=23;j++){
        const t=j/23
        const cur=radial(floor,.54+q*.08,turn+i*Math.PI+t*TAU*1.53,1.19*t*ease(q*4))
        b.line(prev,cur,.057,ink,alpha)
        if(j%3===0)g.gem(cur,.057,.129,edge,alpha,.067,turn)
        prev=cur
      }
    }
  }
  if(earth.has(mode)){
    const n=mode==='coral'?9:mode==='shock'?12:7
    for(let i=0;i<n;i++){
      const a=i*TAU/n+step*.47
      const h=(mode==='frost'?.94:mode==='blight'?.65:.35)*(.44+hump(q*1.13))*(.8+.24*cos(i*7.8))
      const p=radial(floor,radius*.85,a,h*.34)
      b.gem(p,.18,h,ink,alpha,.26,a)
      g.gem(radial(p,.12,a,h*.54),.082,.51*h,edge,alpha,.13,a)
    }
    b.ring(floor,radius,.11,ink,alpha,24,0,TAU,.21*alpha)
  }
  if(mode==='guard'||mode==='prism'||mode==='prize'||mode==='invert'){
    crest(b,g,dest,q,ink,edge,alpha,mode)
    if(mode==='prism')for(let i=0;i<3;i++){
      const a=turn+i*TAU/3
      b.gem(radial(dest,.65,a,1.25-.46*q),.15,.28,edge,alpha,.07,a)
    }
  }
  if(['guard','bell','bloom','energy','salute','rush','free','coil','halo','prize','cleanse'].includes(mode)){
    const heal=mode==='bloom'||mode==='halo'||mode==='cleanse'
    const count=mode==='salute'?5:mode==='energy'?4:6
    for(let i=0;i<count;i++){
      const a=i*TAU/count+turn*(heal?.32:.12)
      const p=radial(floor,.46+.18*sin(i*6.2+q*6),a,q*(1.46+.38*cos(i*8.5)))
      if(heal&&i%2===0){
        b.line(move(p,-.14,0,0),move(p,.14,0,0),.053,edge,alpha)
        b.line(up(p,-.2),up(p,.2),.041,edge,alpha)
      }else{
        b.gem(p,.092,.16,i%2?ink:edge,alpha)
        g.line(p,up(p,.26),.034,edge,alpha,0)
      }
    }
    if(mode==='coil'||mode==='energy')lightning(b,g,floor,up(dest,1.43),.036,ink,white,Math.floor(q*14),.28)
    if(mode==='rush'||mode==='free'||mode==='salute')for(let j=0;j<3;j++){
      const arrow=up(dest,.72+q+j*.24)
      for(const s of [-1,1])b.line(move(arrow,.23*s,-.16,0),arrow,.058,edge,alpha,.04)
    }
    b.ring(floor,radius,.06,ink,alpha,24)
    g.ring(up(floor,q*.91),.77,.042,edge,alpha,20)
  }
  if(['gate','flock','bud','drop'].includes(mode)){
    runes(b,g,floor,q,[ink,edge],mode,5,.85,alpha)
    for(let j=0;j<5;j++){
      const a=turn*.25+j*TAU/5
      const p=radial(floor,.62,a)
      const z=mode==='drop'?2.8:.42+1.18*hump(q)
      b.line(p,up(p,z),.09,ink,.79*alpha,.005)
      g.line(p,up(p,z),.043,edge,alpha,.005)
      if(mode==='bud')b.gem(up(p,z*.57),.134,.52,edge,alpha,-.22,a)
      if(mode==='flock')crescent(b,g,up(p,.17),a,.32,.38,q,ink,edge,.14)
    }
  }
  if(['nerve','web','short','evolve','spine','break','clamp'].includes(mode)){
    for(let j=0;j<4;j++){
      const a=turn*.4+j*TAU*.25
      const p=radial(at,.68,a,.36*cos(a))
      lightning(b,g,at,p,.035,ink,edge,Math.floor(q*23)+j,.14*alpha)
      b.gem(p,.071,.17,edge,alpha,.15,a)
    }
  }
  if(radiating.has(mode)||['bell','storm','maul','deep','hunt','duet','evolve','feast','current','wake'].includes(mode)){
    const spiral=mode==='deep'||mode==='hunt'||mode==='evolve'||mode==='feast'||mode==='current'
    for(let i=0;i<3;i++){
      const a=i*TAU/3+turn
      const r=spiral?(.3+radius*(1-q)):.23+radius*(1-i*.18)
      const center=up(floor,i*.19+q*.31)
      b.ring(center,r,.089,ink,alpha,18,a,spiral?1.74:TAU,.083)
      g.ring(center,r,.032,edge,alpha,18,a,spiral?1.74:TAU)
      if(spiral)b.gem(radial(center,r,a),.104,.21,edge,alpha)
    }
  }
  if(mode==='storm'||mode==='judge'||mode==='surge'){
    const h=3.7*(1-q)
    b.ring(floor,radius,.29,ink,alpha,14,turn,TAU,.25)
    g.ring(floor,.24,.21,edge,alpha,10,turn,TAU,h)
    for(let i=0;i<6;i++)b.gem(radial(floor,.51,i*TAU/6),.125,.55*h,ink,alpha,.29,i*TAU/6)
  }
  if(mode==='link'){
    // A pair of split shackles opens away from the target between the cuts.
    const dir=Math.atan2(dest[2]-e.from[2],dest[0]-e.from[0])
    for(const side of [-1,1]){
      const angle=dir+side*1.57
      const pivot=radial(at,.53*ease(q),angle,hump(q)*.18)
      b.ring(pivot,.49,.138,ink,alpha,11,angle-1.35,2.7,.17)
      g.ring(up(pivot,.17),.49,.033,edge,alpha,11,angle-1.35,2.7)
      b.gem(radial(pivot,.49,angle-1.35,.082),.12,.16,edge,alpha,.15,angle)
    }
  }
  if(mode==='combo'||mode==='cleave'||mode==='clamp'||mode==='breakout'||mode==='link'){
    const repetitions=e.strikes??(e.id==='columbia_11'||mode==='cleave'||mode==='breakout'||mode==='link'?2:3)
    for(let i=1;i<repetitions;i++){
      const k=(q-i*.25)*2
      if(k<=0||k>=1)continue
      const p=move(at,(i%2?1:-1)*.16,.07*i,0)
      flash(b,g,p,1.16,edge,1-k)
      crescent(b,g,p,turn,.62,i%2?.72:-.72,k,ink,edge)
    }
  }
}
function draw(e,b,g,t){
  const {ink,edge,step,mode,from,to,hit,skill,team}=e
  const origin=up(from,e.height)
  const wind=hump(band(t,.01,hit+.045))
  if(e.profile){
    if(!e.impact&&t<hit)gather(e,b,g,t)
  }else if(wind>.001){
    if(skill){
      const size=.23+.46*ease(t/hit)
      runes(b,g,up(from,.12),t,[ink,edge],mode,4+step%4,size,wind)
      const sign=team?-1:1
      for(let i=0;i<4;i++){
        const a=i*TAU/4+sign*t*7
        const p=radial(origin,.51*(1-clamp(t/hit))+.09,a,wind*.43)
        g.gem(p,.067,.13,edge,wind)
      }
    }else{
      b.gem(origin,.139*wind,.194*wind,ink,wind)
      g.gem(origin,.08*wind,.113*wind,edge,wind)
    }
  }
  if(e.strikeStarts){
    // Follow the resolved target of each shot, including lethal transitions.
    // All shots share one wind-up and a single fixed-length impact window.
    travel(e,b,g,from,to,t)
    const phase=(t-hit)/(1-hit)
    if(phase<0)return
    const step=strikePhase(1,e.strikes)
    let group=0,dest=to
    for(let i=0;i<e.strikes;i++){
      const elapsed=phase-i*step
      if(elapsed<0)break
      if(e.strikeStarts[group+1]===i){
        const next=e.targets[group++]
        if(next)dest=next
      }
      const local=elapsed/(step*1.65)
      if(local<1)arrival(e,b,g,dest,local,0)
    }
    return
  }
  travel(e,b,g,from,to,t)
  arrival(e,b,g,to,(t-hit)/(1-hit),0)
  let previous=to
  for(let i=0;i<e.targets.length;i++){
    const dest=e.targets[i]
    const delay=Math.min(.16,(i+1)*.045)
    const chain=mode==='web'||mode==='duet'||mode==='spark'
    if(branching.has(mode)){
      travel(e,b,g,chain?previous:from,dest,t,delay,i+1)
    }else if(t>hit*.85&&t<hit+delay+.06){
      comet(b,g,up(to,.26),up(dest,.59),band(t,hit*.85,hit+delay),0,ink,edge,.066,.23)
    }
    arrival(e,b,g,dest,(t-hit-delay)/(1-hit-delay),i+1)
    previous=dest
  }
}

function vector(v){
  return [v.x,v.y,v.z]
}

// Previews use a representative formation. The live board always supplies
// the actual targets, including a shortened chain after a lethal first hit.
export function previewTargets(id,skill,from,to){
  const count=skill?.fx?.chain||1
  if(id==='columbia_05'&&skill?.fx.enemies){
    return Array.from({length:6},(_,i)=>from.clone().add(new T.Vector3(
      1.52*cos(i*TAU/6),0,1.52*sin(i*TAU/6))))
  }
  return Array.from({length:count-1},(_,i)=>to.clone().add(new T.Vector3(
    i===2?.72:-.18,0,i===2?0:(i?-.93:.93))))
}

export class BattleFX {
  constructor(parent){
    this.parent=parent
    this.events=[]
  }
  burst({spec,type,from,to=from,targets=[],start=performance.now(),duration,team=0,impact=false,strikes,strikeStarts,released=false}){
    const style=book[spec?.id]||book.turret
    const skill=type==='skill'
    const freed=released&&spec?.id==='columbia_15'
    const mode=impact?'storm':freed?releasedModes[type]:style[type]||(skill?'energy':'bolt')
    const dest=vector(to),src=vector(from)
    const extra=[]
    for(const p of targets||[]){
      if(!p)continue
      if(p.x===to.x&&p.z===to.z||extra.some(v=>v[0]===p.x&&v[2]===p.z))continue
      extra.push(vector(p))
    }
    const profile=signature(spec?.id,type,released,impact)
    const height=profile?.height??(spec?.kind==='summon'?.42:spec?.kind==='base'?1:.69)
    const radius=skill?Math.min(1.5,spec?.skill?.radius||0):0
    if(skill&&spec?.skill?.fx.energyVolley){
      strikes??=spec.maxEnergy
      strikeStarts??=[0]
    }
    this.events.push({
      id:spec?.id,mode,from:src,to:dest,targets:extra,start,strikes,strikeStarts,duration:Math.max(1,duration||(skill?870:650)),
      team,skill,hit:skill?.58:.5,ink:freed?0xbc2024:style.main,edge:style.edge,step:style.step,height,radius,profile,impact
    })
  }
  frame(now=performance.now()){
    if(!this.events.length)return
    if(!this.body){
      this.body=new Paint(this.parent,false)
      this.glow=new Paint(this.parent,true)
    }
    this.body.count=this.glow.count=0
    let keep=0
    for(const e of this.events){
      const t=(now-e.start)/e.duration
      if(t>=1)continue
      this.events[keep++]=e
      if(t>=0)draw(e,this.body,this.glow,t)
    }
    this.events.length=keep
    this.body.flush()
    this.glow.flush()
  }
  clear(){
    this.events.length=0
    this.body?.dispose()
    this.glow?.dispose()
    this.body=this.glow=null
  }
  dispose(){this.clear()}
}
