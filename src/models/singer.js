// The human Idle rig from the supplied enemy_2039_syskad has a half-disc
// veil, a three-pointed brow, a split wave train and an open crozier.
// Build it in the same +X forward, rigid-part space as the other figurines.
import {part,flow} from './ocean.js'
import {singerMotion} from './singer-motion.js'
import {singerHead} from './singer-head.js'
import {sides,pi} from './mesh.js'

const navy=0x142338,ink=0x0e1426,slate=0x3c516c,white=0xfff9ec
const shadow=0x8698b7,silk=0xc4cfe8,pearl=0xeff5ff,blush=0xffdcd1
const leather=0x764436,brass=0xbe7744,gold=0xe9b86a,light=0xffe4a2
const reef=0x155371,blue=0x1689a3,teal=0x20cecf,foam='+#61eee8'
const red=0xc90e36,glint='+#fe4850'
const {sin,cos}=Math

function staff(p){
  // The staff is parented to the hand at the grip.
  p.frame(.328,0,-.473,0,-.33,-.024,()=>{
    p.rod([0,.018,0],[0,1.3,0],.012,leather,.02,8)
    for(const y of [.06,.56,.788,1.06,1.19])p.disc(0,y,0,.026,.027,gold)
    p.gem(0,.054,0,.054,.101,.053,[light,brass,gold],5)
    for(let j=0;j<12;j++){
      const t=j*pi/5,q=t+pi/5
      p.rod([.042*sin(t),.8+.032*j,.048*cos(t)],[.042*sin(q),.832+.032*j,.048*cos(q)],.013,gold,.014,5)
    }
    for(const s of sides){
      const at=(a,r)=>[0,1.268+sin(a)*r,s*cos(a)*r]
      for(let i=0;i<9;i++){
        const t=i*.29-1.46
        p.rod(at(t,.158),at(t+.29,.158),.013,i<4?brass:gold,.014,5)
      }
      p.rod([0,1.225,0],[0,1.282,.176*s],.022,light,.001,4)
      p.rod([0,1.318,.051*s],[0,1.578,0],.018,gold,.001,5)
    }
    p.gem(0,1.263,0,.088,.286,.15,[brass,gold,light],5)
    p.gem(.041,1.27,0,.049,.162,.078,[reef,teal,foam],6)
  })
}
function skirt(p){
  // Three vertices per pleat, joined around a closed flared hem.
  const bands=[
    [.331,.192,.269],[.358,.204,.282],[.374,.214,.286],[.39,.207,.279],
    [.405,.21,.277],[.425,.204,.266],[.5,.154,.189],[.538,.132,.16]
  ]
  const rings=bands.map(([y,w,d],j)=>Array.from({length:36},(_,i)=>{
    const a=(i-1.5)*pi/18,fold=i%3===0?1-(7-j)*.016:1
    return [cos(a)*w*fold,y+.018*cos(a)+(i%3===0?.004:0),sin(a)*d*fold]
  }))
  p.loft(rings,[navy,slate,gold,navy,pearl,silk,pearl])
  for(const s of sides){
    p.rod([.154,.514,.049*s],[.195,.402,.108*s],.009,brass,.008,4)
    p.gem(.191,.43,.095*s,.023,.052,.037,[brass,light,gold],4)
  }
}

function dress(p){
  p.stack(0,0,0,[[.471,.242,.316],[.554,.242,.304],[.646,.288,.356],
    [.748,.282,.398],[.781,.228,.342],[.86,.155,.173]],[navy,slate,navy,ink,pearl],.068)
  skirt(p)
  p.stack(0,0,0,[[.506,.302,.379],[.522,.306,.381],[.554,.291,.362],[.568,.289,.356]],
    [brass,leather,light],.071)
  p.gem(.163,.54,0,.061,.101,.094,[brass,light,gold],4)
  p.gem(.187,.541,0,.034,.059,.054,[reef,blue,foam],4)
  for(const s of sides){
    p.rod([.151,.561,.077*s],[.154,.716,-.101*s],.012,pearl,.015,5)
    // Folded sailor collar and a layered white bow under the ruby clasp.
    p.rod([.036,.807,.187*s],[.15,.733,0],.061,white,.046,6)
    p.rod([.105,.782,.202*s],[.175,.726,.016*s],.011,gold,.013,5)
    p.stack(0,0,0,[[.684,.046,.082,.191,.073*s],[.711,.064,.113,.194,.07*s],
      [.754,.048,.078,.182,.083*s]],[silk,pearl],.013)
    p.stack(0,0,0,[[.605,.017,.067,.177,.074*s],[.623,.024,.076,.184,.066*s],
      [.703,.031,.055,.201,.029*s]],[silk,white],.005)
  }
  p.gem(.214,.728,0,.072,.092,.102,[brass,gold,light],5)
  p.gem(.239,.73,0,.043,.064,.077,[0x830e29,red,glint],5)
}
function train(p){
  p.stack(-.243,0,0,[[.219,.122,.25,-.124],[.297,.222,.403,-.083],[.493,.257,.503,-.047],
    [.736,.277,.544],[.958,.285,.551,.055],[1.121,.233,.431,.061]],
  [shadow,silk,shadow,silk,pearl],.071)
  for(const s of sides){
    // Thick, separated sections of silver hair over a dark tie at the nape.
    for(let i=0;i<3;i++){
      const z=.058+i*.091,k=.048*i
      p.stack(0,0,0,[[.175+k,.081,.071,-.487+k,(z+.051)*s],
        [.255+k,.134,.121,-.426+k,(z+.023)*s],[.443,.148,.126,-.364+k,z*s],
        [.686,.162,.129,-.319+k,z*s],[.901,.153,.136,-.261+k,z*s],[1.11,.119,.12,-.193+k,z*s]],
      [shadow,silk,pearl,silk,shadow],.025)
    }
    p.stack(0,0,0,[[.418,.047,.033,-.184,.286*s],[.493,.123,.089,-.12,.295*s],
      [.736,.141,.118,-.092,.273*s],[1.061,.15,.133,-.115,.241*s]],
    [shadow,silk,pearl],.02)
    p.stack(0,0,0,[[.69,.042,.052,-.405,.264*s],[.765,.071,.078,-.39,.244*s],
      [.94,.122,.116,-.304,.182*s],[1.157,.136,.153,-.239,.151*s],
      [1.327,.098,.114,-.205,.127*s]],[shadow,silk,pearl,silk],.021)
    // Bow loops and trailing ribbon sit on top of the bound lower locks.
    p.frame(-.444,.467,.112*s,s*.24,0,-.18,()=>{
      p.box(0,0,0,.065,.105,.18,navy,.017)
      p.box(-.014,0,0,.054,.054,.164,slate,.013)
      p.box(-.023,0,.072*s,.052,.1,.013,gold,.005)
    })
    p.stack(0,0,0,[[.265,.029,.075,-.53,.175*s],[.301,.035,.096,-.515,.147*s],
      [.432,.043,.089,-.47,.057*s],[.456,.048,.072,-.441,.047*s]],[blue,navy,slate],.008)
    p.rod([-.422,.426,.155*s],[-.305,.425,.25*s],.024,navy,.022,5)
  }
  p.gem(-.475,.446,0,.083,.149,.126,[brass,gold,light],4)
  p.gem(-.503,.448,0,.051,.084,.081,[reef,teal,foam],4)
}
// Split at the boot rim and the ankle. The two feet can trail the body
// independently without stretching a boot or changing the standing sculpt.
function leg(root,s,half){
  const x=s*.039,z=.097*s
  const thigh=part(root,half('leg'),[0,.43,z],p=>{
    p.rod([0,.43,z],[x,.255,z],.075,blush,.066,8)
    p.rod([0,.386,z],[x,.261,z],.08,pearl,.075,8)
    p.rod([x*.33,.33,z],[x*.54,.302,z],.081,leather,.078,8)
  })
  const shin=part(root,half('shin'),[x,.259,z],p=>{
    p.stack(x,0,z,[[.05,.151,.15],[.122,.14,.146],[.213,.167,.167],[.226,.183,.175],
      [.254,.181,.173],[.273,.169,.167]],[navy,leather,brass,leather,light],.032)
    for(const j of [-1,1]){
      p.rod([x+.081,.198,z-.052*j],[x+.073,.121,z+.052*j],.009,light,.008,5)
    }
    p.gem(x+.089,.236,z,.042,.077,.076,[brass,gold,light],4)
  })
  const boot=part(root,half('boot'),[x,.079,z],p=>{
    p.stack(x,.002,z,[[0,.239,.171,.042],[.024,.244,.174,.042],[.037,.242,.177,.042],
      [.079,.223,.173,.04],[.112,.148,.149,.003]],[ink,navy,leather,brass],.034)
  })
  shin.attach(boot)
  thigh.attach(shin)
  return {thigh,shin,boot}
}
function arm(root,s,half){
  const grip=s<0?[.344,.677,-.473]:[.176,.432,.34]
  const elbow=s<0?[.077,.553,-.304]:[.036,.561,.285]
  const band=k=>elbow.map((v,i)=>v+k*(grip[i]-v))
  const shoulder=[0,.755,s*.181]
  const upper=k=>shoulder.map((v,i)=>v+k*(elbow[i]-v))
  const sleeve=part(root,half('arm'),shoulder,p=>{
    p.rod(shoulder,elbow,.078,blush,.058,8)
    p.rod(upper(.23),upper(.35),.095,gold,.097,8)
    p.rod(upper(.33),upper(.69),.095,pearl,.12,8)
    p.rod(upper(.69),upper(.94),.12,silk,.079,8)
    p.rod(upper(.86),elbow,.093,navy,.085,8)
    p.gem(...elbow,.139,.143,.138,navy,8)
  })
  const forearm=part(root,half('forearm'),elbow,p=>{
    p.rod(elbow,grip,.072,leather,.049,8)
    p.rod(band(.11),band(.21),.081,brass,.081,8)
    p.rod(band(.48),band(.71),.071,brass,.067,8)
    p.rod(band(.71),band(.81),.073,light,.067,8)
    p.rod(band(.81),grip,.061,navy,.056,8)
  })
  const hand=part(root,half('hand'),grip,p=>{
    p.frame(...grip,0,s<0?-.33:.18,s<0?0:.13,()=>{
      p.box(0,0,0,s<0?.112:.091,.114,.109,navy,.02)
      if(s<0)for(let i=-1;i<=1;i++)p.box(.041,i*.032,0,.055,.03,.101,slate,.013)
      p.box(.019,.038,-s*.051,.067,.055,.048,navy,.013)
    })
  })
  if(s<0)hand.attach(part(root,'staff',grip,staff))
  else{
    // Four fingers fan out from one knuckle pivot as the free palm opens.
    const fingers=part(hand,'fingers',[0,0,0],p=>{
      for(let i=0;i<4;i++){
        const length=[.064,.087,.094,.076][i]
        p.frame(0,(i-1.5)*.024,0,(1.5-i)*.133,0,0,()=>{
          p.box(0,0,length*.5,.035,.024,length,slate,.008)
        })
      }
    })
    fingers.position.set(.033,0,.034)
    fingers.rotation.y=2.96
  }
  return {sleeve,forearm,hand}
}

export function singer(root){
  const {head,express}=singerHead(root)
  const chest=part(root,'chest',[0,.43,0],dress)
  const tail=part(root,'tail',[-.135,.967,0],train)
  chest.attach(head)
  chest.attach(tail)
  const limbs=[]
  for(const s of sides){
    const half=name=>name+(s<0?'L':'R')
    const at=(x,y,z,r,d)=>[x,y,z*s,r,d]
    const armParts=arm(root,s,half)
    for(const mesh of Object.values(armParts))chest.attach(mesh)
    const limb={s,...armParts,...leg(root,s,half)}
    limbs.push(limb)
    // Two long folded trains and a shorter pair of floating shoulder ribbons.
    limb.mantle=part(root,half('mantle'),[-.04,.55,.14*s],p=>{
      flow(p,[at(-.035,.537,.137,.076,.037),at(.002,.438,.251,.087,.027),
        at(-.108,.329,.218,.073,.031),at(-.127,.179,.39,.063,.021),
        at(-.216,.051,.521,.051,.018),at(-.39,.112,.634,.039,.012),
        at(-.472,.088,.72,.003,.003)],[white,pearl,silk,0x79c8d7,blue,reef],5,[1,0,0])
      p.rod([-.224,.06,s*.52],[-.337,.037,s*.677],.034,reef,.002,4)
    })
    limb.echo=part(root,half('echo'),[-.094,.784,s*.16],p=>{
      flow(p,[at(.021,.716,.205,.061,.021),at(-.131,.72,.354,.046,.026),
        at(-.282,.784,.465,.067,.022),at(-.36,.88,.525,.067,.027),
        at(-.329,.971,.478,.055,.019),at(-.116,1.063,.371,.029,.011),
        at(-.082,1.062,.19,.032,.014)],
      [foam,teal,blue,reef,navy,navy],5,[0,1,0])
    })
    chest.attach(limb.echo)
    chest.attach(limb.mantle)
  }
  return singerMotion({root,chest,tail,head,express,limbs})
}
