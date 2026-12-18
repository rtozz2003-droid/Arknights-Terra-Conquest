// The reference pose faces +X. All dimensions here are in sculpture space.
// Each independently animated piece bakes its own local joint with part().
import {pi,sides} from './mesh.js'
import {part,flow} from './ocean.js'

const shadow=0x0d1321,ink=0x1d2636,iron=0x404e63,steel=0x7c93ae,
  pearl=0xe7edf7,white=0xfffcf8,silver=0xb9c9dd,bronze=0x895327,
  gold=0xe8a74d,lightGold=0xffe596,ice='+#65efff',ember='+#ff4136'
const {sin,cos}=Math
const lr=(name,s)=>name+(s<0?'L':'R')
const triangle=(p,a,b,c,tint,r=.014)=>{
  p.rod(a,b,r,tint);p.rod(b,c,r,tint);p.rod(c,a,r,tint)
}

function boots(root,shell,trim){
  for(const s of sides)part(root,lr('leg',s),[-.046*s,.38,s*.127],p=>{
    const x=-.094*s,z=.137*s
    p.rod([x*.49,.385,z],[x,.133,z],.096,ink,.082)
    p.stack(x,.006,z,[[0,.247,.184,.033],[.042,.268,.193,.05],[.108,.251,.177,.034],
      [.135,.168,.163]],[shadow,shell,trim],.044)
    p.stack(x,.114,z,[[0,.164,.161],[.108,.191,.179,.018],[.149,.16,.164,.02]],
      [shell,iron],.049)
    p.gem(x+.095,.251,z,.124,.172,.179,[iron,shell,trim],6)
  })
}

function cloak(root,main,trim,fold,drop=.09){
  part(root,'banner',[-.13,.715,0],p=>{
    p.stack(-.13,0,0,[[drop,.059,.588,-.292],[drop+.047,.08,.643,-.257],
      [.369,.11,.544,-.11],[.711,.135,.41],[.775,.1,.343]],
    [trim,main,main,fold],.024)
    for(const s of sides){
      const a=(x,y,z,r,h)=>[x,y,z*s,r,h]
      flow(p,[a(-.168,.754,.119,.087,.068),a(-.284,.484,.247,.069,.047),
        a(-.41,.256,.295,.063,.04),a(-.553,drop-.02,.371,.009,.006)],[fold,main,trim])
      p.rod([-.218,.69,.067*s],[-.451,drop+.027,.154*s],.013,fold,.033,4)
    }
  })
}

// Silver plate, a black mantle, fanned two-part brow, punched face guard
// and a tall, broad cross finial taken from the supplied armour still.
function pegasus(root){
  boots(root,silver,pearl)
  cloak(root,ink,iron,shadow)
  part(root,'chest',[0,.565,0],p=>{
    p.round(0,0,0,[[.312,.175,.21],[.408,.155,.202],[.546,.174,.232],
      [.696,.21,.26],[.764,.146,.219]],[iron,ink,steel,silver],10)
    p.stack(.139,.46,0,[[0,.087,.21],[.074,.116,.317],[.164,.195,.404],
      [.231,.124,.376],[.27,.082,.29]],[steel,silver,pearl,silver],.052)
    p.box(.022,.414,0,.345,.053,.436,shadow,.072)
    p.gem(.207,.415,0,.073,.088,.093,[iron,pearl,steel],4)
    for(const s of sides){
      const z=.171*s
      p.stack(.084,0,z,[[.22,.124,.107,.006,.08*s],[.284,.211,.139,.018,.066*s],
        [.383,.197,.108,.018,.018*s],[.425,.143,.088]],
      [steel,silver,pearl],.039)
      p.rod([.217,.506,0],[.174,.56,z],.021,iron,.011,4)
      p.rod([.236,.548,0],[.18,.611,z],.02,steel,.006,4)
      triangle(p,[.212,.739,z],[.227,.654,.117*s],[.176,.653,.238*s],ink,.021)
      p.rod([.214,.68,z],[.215,.695,z],.017,white,.01,4)
      for(let j=0;j<3;j++)p.rod([.239,.621+j*.013,0],
        [.235,.645+j*.019,(.058-j*.013)*s],.009,iron,.004,4)
    }
    p.round(-.022,0,0,[[.692,.206,.249],[.73,.248,.255],[.78,.224,.233],[.83,.2,.218]],
      [iron,ink,shadow],10)
  })
  part(root,'head',[.006,.776,0],p=>{
    p.stack(-.025,.764,0,[[0,.29,.333],[.114,.429,.453],[.247,.471,.477],
      [.351,.38,.387,-.013],[.404,.21,.248,-.023]],[iron,steel,silver,pearl],.113)
    p.hull([[.07,.956,0,.44,.208],[.203,.948,0,.355,.183],[.265,.934,0,.12,.097]],shadow,.04)
    // Two angled cheek plates share a sharp centre seam.
    for(const s of sides){
      p.frame(.224,.895,.099*s,0,-.56*s,0,()=>{
        p.stack(0,0,0,[[-.123,.055,.06,.022,-.068*s],[-.071,.084,.171,.014,-.024*s],
          [.04,.081,.231],[.089,.073,.176,.012,.009*s]],[iron,steel,silver],.017)
        for(const q of sides)for(let j=0;j<3;j++){
          const h=.024-j*.038,k=(.041*q-j*.013)*s
          p.rod([.018,h,k],[.066,h,k],.012,shadow,.013,7)
        }
      })
      p.rod([-.05,.926,.21*s],[-.05,.926,.244*s],.075,iron,.063,8)
      p.gem(-.05,.93,.242*s,.092,.105,.047,silver,6)
      const blade=(x,y,z,r,h)=>[x,y,z*s,r,h]
      flow(p,[blade(.289,.981,0,.029,.035),blade(.218,1.031,.124,.043,.058),
        blade(.136,1.089,.206,.046,.084),blade(.058,1.19,.295,.031,.077),
        blade(-.011,1.317,.351,.002,.002)],[pearl,white,pearl,silver],5,[1,0,0])
      p.rod([.172,1.059,.206*s],[.02,1.263,.346*s],.014,steel,.002,4)
      p.rod([.183,1.017,.201*s],[.017,1.147,.356*s],.033,pearl,.003,4)
      p.rod([.268,1.028,.091*s],[.181,1.133,.202*s],.018,white,.001,5)
    }
    p.rod([.295,.949,0],[.283,.785,0],.022,pearl,.004,4)
  })
  for(const s of sides)part(root,s<0?'polearm':'armR',[.015,.65,.257*s],p=>{
    const x=s<0?.342:.215,z=.344*s,y=s<0?.594:.441
    p.rod([0,.688,s*.242],[.082,.481,z],.107,ink,.093,8)
    p.stack(-.015,.644,s*.285,[[-.119,.31,.214,.006,.052*s],[-.079,.333,.243,0,.041*s],
      [.053,.288,.214],[.105,.171,.135,-.029,-.029*s]],[steel,silver,pearl],.063)
    p.rod([.059,.486,z],[x,y,z],.095,steel,.078)
    p.rod([.113,.49,z],[x-.053,y,z],.111,silver,.087,8)
    p.gem(x,y,z,.169,.185,.176,iron,7)
    for(let j=0;j<4;j++)p.box(x+.039,y-.053+.036*j,z+.055*s,.093,.03,.055,silver,.009)
    if(s<0)p.frame(x,y,z,0,0,-.424,()=>{
      p.rod([0,-.536,0],[0,.548,0],.031,shadow,.028,8)
      for(const h of [-.517,-.114,.136,.401,.463])p.disc(0,h,0,.049,.032,steel)
      p.disc(0,.445,0,.064,.025,pearl)
      for(const side of sides){
        p.rod([0,.457,0],[.14*side,.435,0],.046,iron,.022,4)
        p.rod([.12*side,.438,0],[.221*side,.461,0],.043,silver,.001,4)
        p.rod([.096*side,.437,0],[.124*side,.351,0],.021,steel,.001,4)
      }
      p.round(0,.489,0,[[0,.031],[.07,.064,.047],[.116,.073,.049],[.322,.001,.001]],[iron,silver,pearl],4,0)
      p.rod([0,.555,.042],[0,.786,.006],.012,white,.001,4)
    })
  })
}

// Hard planes at the cheeks and tapered locks make the face readable even
// when the camera sees more of the top of the head than the chin.
const skin=0xf6d7bf,pale=0xffead6,charcoal=0x22202e,rust=0xb1252c
function face(p,iris,beard=false){
  p.stack(.047,.774,0,[[0,.204,.181,.048],[.062,.324,.315,.033],[.194,.39,.4],
    [.322,.343,.376,-.018],[.375,.218,.237,-.037]],[beard?iron:skin,skin,pale,pale],.081)
  for(const s of sides){
    p.gem(.031,.904,.189*s,.067,.108,.062,skin)
    p.frame(.243,.93,.1*s,0,-.21*s,0,()=>{
      p.gem(.004,0,0,.037,.086,.068,shadow,8)
      p.gem(.017,-.004,0,.023,.067,.046,iris,7)
      p.gem(.027,.013,.009,.014,.019,.012,white,5)
      p.rod([.013,.027,-.032*s],[.014,.048,.051*s],.012,shadow,.009,4)
    })
    if(beard)for(let i=0;i<3;i++)p.rod([.212,.82,.038*i*s],[.19,.768-i*.004,.041*i*s],.016,iron,.005,4)
  }
  p.rod([.245,.855,-.037],[.244,.859,.039],.007,0x7a423f,.004,4)
}
function locks(p,dark,mid,tips,bob){
  p.stack(-.04,.909,0,[[0,.305,.408],[.118,.523,.485],[.239,.377,.443,-.008],[.303,.202,.271,-.026]],
    [dark,mid,tips],.107)
  for(const s of sides)for(let j=0;j<4;j++){
    const x=.171-.097*j,z=(.192+.018*sin(j))*s
    const h=.755-.044*sin(j*2)
    flow(p,[[x-.018,1.135,z*.7,.07,.067],[x,1.057,z,.074,.092],
      [x-.021,.923,z+.014*s,.057,.084],[x-.063,.797,z-.01*s,.046,.061],
      [x+(bob?.049:-.127),h,z+.052*s,.01,.005]],[tips,mid,mid,dark],6)
  }
  // Hair swept over one eye, with a clean opposite temple.
  for(let j=0;j<3;j++){
    const z=.012-.074*j
    flow(p,[[.017,1.19,.053+j*.028,.072,.051],[.146,1.142,z,.088,.064],
      [.221,1.046,z-.027,.074,.056],[.267,.969,z-.046,.045,.032],
      [.281,.862+j*.013,z-.097,.005,.006]],[tips,mid,mid,dark])
  }
  flow(p,[[.017,1.181,.071,.078],[.17,1.133,.127,.08],[.201,1.031,.171,.055],
    [.219,.946,.199,.01]],[tips,mid,dark],6)
}
function sleeve(p,s,x,y,z,cloth,edge,hand){
  p.rod([.011,.691,.226*s],[.071,.466,z],.107,cloth,.098,7)
  p.rod([.069,.47,z],[x,y,z],.101,cloth,.071,7)
  p.rod([x-.069,y-.042,z],[x,y,z],.097,edge,.084,8)
  p.gem(x+.036,y+.018,z,.117,.124,.132,hand,6)
}

// enemy_1572_folchr · metal veil, hanging red bead net, winter mantle
// and long, thorned forearms. The coin chains follow the flared skirt.
function pilgrim(root){
  const grey=0x92939f,cream=0xe3e3df,ash=0x62616a,red=0xe32e24
  const medallion=(p,x,y,z,r)=>{
    for(let i=0;i<4;i++)p.rod([x+.006*i,y,z],[x+.006*i+.012,y,z],
      r*(1-.237*i),[iron,white,grey,pearl][i],r*(1-.237*i),11)
  }
  part(root,'chest',[0,.525,0],p=>{
    p.round(0,0,0,[[.039,.283,.378],[.073,.281,.377],[.143,.283,.369],
      [.437,.226,.261],[.539,.182,.235],[.719,.194,.268]],
    [0x541625,iron,grey,cream,ash],11)
    for(let i=-2;i<=2;i++){
      p.frame(0,0,0,0,i*.632,0,()=>{
        const x=.279+.068*Math.abs(sin(i*.632))
        flow(p,[[.198,.467,0,.024,.029],[x-.036,.237,0,.067,.047],
          [x,.079,0,.104,.039],[x+.024,i%2?.063:.014,0,.108,.011]],
        [cream,grey,ash],5)
        p.rod([x+.035,.061,0],[.252,.468,0],.026,ash,.013,4)
        for(let j=0;j<5;j++){
          const a=x+.038+(.202-x)*j/4
          p.rod([a,.099+j*.075,0],[a+.029,.099+j*.075,0],.034,pearl,.029,8)
        }
      })
    }
    p.stack(.127,.412,0,[[0,.181,.387],[.116,.137,.366],[.17,.18,.253]],
      [pearl,grey],.056)
    p.rod([.229,.611,.109],[.256,.428,-.186],.085,white,.064,4)
    for(const s of sides){
      p.rod([.196,.502,0],[.145,.709,.175*s],.04,iron,.047,5)
      for(let i=0;i<5;i++){
        const x=.178-i*.095
        p.gem(x,.694-i*.018,(.222+.023*i)*s,.189,.238,.187,[grey,cream,white],6)
        p.rod([x,.679,.227*s],[x-.129,.51,(.329+i*.019)*s],.082,white,.003,5)
      }
      medallion(p,.15,.659,.248*s,.083)
      if(s<0)p.rod([.181,.668,.248*s],[.219,.41,.283*s],.024,red,.021,4)
    }
    medallion(p,.21,.714,0,.107)
  })
  for(const s of sides){
    part(root,lr('mantle',s),[-.143,.703,.189*s],p=>{
      p.stack(-.119,.068,.158*s,[[0,.133,.146,-.232,.213*s],[.114,.235,.211,-.162,.163*s],
        [.434,.32,.223,-.04,.143*s],[.625,.304,.186],[.736,.091,.115]],[ash,grey,pearl,white],.051)
      for(let i=0;i<3;i++)p.rod([-.139-i*.077,.51,.414*s],
        [-.152-i*.109,.091+i*.024,(.391-.011*i)*s],.062,i%2?cream:silver,.005,5)
    })
    part(root,lr('arm',s),[.011,.674,.235*s],p=>{
      const y=s>0?.451:.332
      p.rod([.036,.653,.253*s],[.141,y,.343*s],.113,white,.122)
      p.rod([.097,y+.062,.32*s],[.152,y,.366*s],.118,grey,.136)
      flow(p,[[.138,y,.344*s,.062],[.271,y+.038,.277*s,.048],
        [.368,y+.122,.101*s,.036],[.426,y+.102,-.002*s,.029]],[shadow,ink,shadow])
      for(let j=0;j<3;j++){
        const x=.233+.064*j,u=y+.044*j
        p.rod([x,u,.212*s],[x-.024,u+.131,.242*s],.023,ink,.002,5)
        p.rod([x,u,.237*s],[x+.04,u-.094,.249*s],.02,shadow,.001,5)
        p.rod([.421,y+.084+j*.018,0],[.484+j*.031,y+.044+j*.047,-.031*s],.019,shadow,.002,5)
      }
    })
  }
  part(root,'head',[0,.774,0],p=>{
    p.stack(-.067,.757,0,[[0,.381,.415],[.172,.49,.534],[.31,.501,.538],
      [.394,.342,.382,-.04],[.461,.116,.126,-.047]],[grey,silver,white,cream],.098)
    p.gem(.136,.847,0,.232,.267,.266,white)
    p.rod([.248,.847,-.039],[.248,.845,.039],.012,shadow,.007,5)
    p.hull([[.01,1.001,0,.47,.347],[.164,1.001,0,.492,.317],[.286,1.017,0,.289,.237]],
      [ash,iron,shadow],.101)
    for(const s of sides){
      flow(p,[[.121,1.121,.153*s,.066],[.232,1.038,.151*s,.073],
        [.249,.934,.115*s,.049],[.203,.784,.086*s,.006]],[iron,ink,shadow],6)
      p.rod([.123,1.139,.096*s],[.044,.893,.249*s],.046,cream,.034,5)
      flow(p,[[-.102,1.162,.119*s,.063],[.05,1.124,.189*s,.067],
        [.077,.952,.236*s,.027],[.146,.878,.215*s,.007]],[white,pearl,cream],6)
      for(let j=0;j<3;j++)p.gem(.17,.872+.033*j,.19*s,.041,.04,.049,silver,6)
      flow(p,[[.005,1.045,.202*s,.083],[-.023,.874,.249*s,.079],
        [.067,.732,.272*s,.067],[.036,.639,.301*s,.008]],[ink,shadow,iron],7)
    }
    // Beads cross along the face of the veil and descend in five drops.
    for(let i=-2;i<=2;i++){
      const z=i*.061,end=1.012-.048*(2-Math.abs(i)),x=.314-.012*Math.abs(i)
      p.rod([x-.014,1.144,z*.73],[x,end,z],.008,red,.005,4)
      for(let j=0;j<4;j++)p.gem(x-.012+j*.005,1.135+(end-1.135)*j/3,z*(.73+.09*j),
        .033,j===3?.054:.034,.028,j%2?red:ember,5)
      if(i<2)for(const d of sides)p.rod([x,1.092+.042*d,z],
        [.314-.012*Math.abs(i+1),1.092-.042*d,z+.061],.006,red,.005,5)
    }
  })
}

// enemy_2039_syskad · the C_Head plates, broken gold rings, strip fins
// and luminous zigzag jaw are from the supplied second-form atlas.
function tide(root){
  const slate=0x657082,bone=0xeeeade,fin=0xd7d4bf,ochre=0xcf9431,sky='+#0cffff'
  part(root,'chest',[0,.636,0],p=>{
    flow(p,[[-.697,.509,0,.147,.133],[-.424,.51,0,.227,.201],[-.188,.556,0,.269,.244],
      [.084,.696,0,.292,.285],[.262,.781,0,.245,.261],[.472,.872,0,.206,.204]],
    [slate,steel,silver,fin,bone],9)
    for(const s of sides)for(let j=0;j<6;j++){
      const x=.326-j*.164,y=.855-j*.073+.024*Math.max(0,j-2),z=(.248-.013*Math.abs(j-2))*s
      flow(p,[[x+.155,y+.155,.058*s,.086,.058],[x+.04,y+.051,z*.83,.103,.085],
        [x-.03,y-.136,z,.111,.108],[x-.148,y-.24,z*.714,.031,.009]],
      [white,j%2?bone:fin,slate],6,[1,0,0])
    }
    for(let j=0;j<5;j++){
      const x=.308-.175*j,y=1.021-.07*j
      flow(p,[[x,y-.12,0,.089],[x-.087,y+.08,0,.052,.068],
        [x-.274,y+.122+.019*j,0,.004]],[bone,j%2?lightGold:white],5)
    }
  })
  part(root,'head',[.313,.836,0],p=>{
    const a=[[.187,.91,0,.448,.353],[.402,.94,0,.64,.541],[.67,.873,0,.552,.446],
      [.857,.762,0,.371,.363],[.989,.678,0,.14,.181],[1.016,.625,0,.035,.042]]
    p.hull(a,[slate,bone,white,bone,fin],.139)
    p.hull([[.332,.789,0,.546,.248],[.606,.759,0,.592,.269],[.813,.654,0,.396,.232],
      [.959,.555,0,.236,.196],[1.012,.424,0,.035,.039]],[slate,steel,silver,fin],.076)
    for(const s of sides){
      const edge=[[.361,.914,.295*s],[.486,.828,.326*s],[.546,.893,.311*s],
        [.649,.777,.311*s],[.691,.824,.302*s],[.838,.696,.214*s],[.881,.735,.175*s],
        [.972,.637,.102*s],[1.016,.622,.018*s]]
      for(let j=1;j<edge.length;j++){
        p.rod(edge[j-1],edge[j],.045,shadow,.046,6)
        const lift=v=>[v[0]+.009,v[1]+.004,v[2]+.027*s]
        p.rod(lift(edge[j-1]),lift(edge[j]),.036,sky,.032,6)
      }
      flow(p,[[.147,.957,.174*s,.057],[.351,1.128,.236*s,.071],
        [.621,1.028,.205*s,.075],[.849,.892,.132*s,.045],[.996,.696,.021*s,.007]],
      [silver,bone,white,pearl])
      p.frame(.605,1.061,.191*s,.24*s,-.2*s,-.272,()=>{
        p.gem(0,0,0,.241,.079,.127,bronze,4)
        p.gem(.004,.019,.012*s,.196,.063,.09,lightGold,4)
      })
      p.gem(.818,.94,.132*s,.149,.059,.085,gold,4)
      flow(p,[[.312,1.044,.162*s,.048],[.259,1.193,.157*s,.057],
        [.057,1.298,.164*s,.003]],[ochre,lightGold],5)
      flow(p,[[.51,.752,.274*s,.041],[.398,.78,.317*s,.038],
        [.271,.916,.331*s,.039],[.033,.944,.429*s,.003]],[ochre,gold,lightGold],5)
    }
    p.gem(.576,1.127,0,.263,.091,.118,[ochre,gold,lightGold],4)
  })
  // The second-form skeleton curls its tail over its back. A narrow, broken
  // hoop frames the head while two pairs of ribbon fins trail below it.
  part(root,'halo',[.434,.87,0],p=>{
    for(const s of sides){
      const arc=[]
      for(let i=0;i<=13;i++){
        const a=i*.232+(s===1?0:pi),k=sin(i*pi/13)
        const r=.656+(i%4===0?.047:0)
        arc.push([.434+cos(a)*r*.838,.87+sin(a)*r,-cos(a)*r*.55,.009+.012*k,.008+.018*k])
      }
      flow(p,arc,[gold,ochre,lightGold,ochre,gold,lightGold,lightGold,gold,ochre,lightGold,gold,ochre,gold],5)
    }
  })
  const jade=0x82b86b
  for(const s of sides){
    part(root,lr('fin',s),[-.144,.626,.236*s],p=>{
      flow(p,[[-.032,.713,.16*s,.046],[-.131,.655,.294*s,.061,.041],
        [-.285,.456,.383*s,.088,.072],[-.357,.218,.476*s,.081,.055],
        [-.51,.126,.575*s,.049,.039],[-.739,.178,.592*s,.027,.027],
        [-.951,.369,.541*s,.004]],
      [ochre,gold,lightGold,gold,lightGold,jade],6)
      flow(p,[[-.461,.449,.14*s,.025],[-.652,.387,.261*s,.057],
        [-.756,.292,.277*s,.031],[-.878,.25,.316*s,.003]],[bronze,gold,lightGold],5)
    })
    part(root,lr('tendril',s),[-.068,.55,.164*s],p=>{
      flow(p,[[-.124,.576,.17*s,.068],[-.008,.359,.229*s,.059],
        [.108,.16,.244*s,.069],[.26,.107,.258*s,.052],[.493,.186,.281*s,.042],
        [.82,.338,.312*s,.003]],[slate,silver,bone,fin,white],6)
      flow(p,[[.152,.132,.217*s,.029],[.362,.218,.338*s,.061],
        [.445,.35,.349*s,.059],[.658,.46,.375*s,.003]],[ochre,gold,lightGold],5)
      flow(p,[[.401,.323,.355*s,.047],[.192,.279,.429*s,.042],
        [.074,.194,.431*s,.029],[-.014,.257,.461*s,.003]],[ochre,gold,jade],5)
    })
  }
  part(root,'tail',[-.526,.517,0],p=>{
    flow(p,[[-.406,.538,0,.203,.176],[-.674,.509,0,.186,.18],[-.854,.657,.033,.161,.154],
      [-.876,.877,.054,.133,.128],[-.812,1.017,.028,.113,.105],[-.683,1.069,-.039,.097,.102],
      [-.555,.998,-.118,.083,.088],[-.501,.862,-.176,.061,.055],[-.603,.789,-.226,.003]],
    [steel,slate,silver,fin,bone,pearl,silver,gold],8)
    for(const s of sides){
      flow(p,[[-.862,.878,.071*s,.047],[-.822,1.124,.086*s,.064],
        [-.729,1.312,.1*s,.037],[-.698,1.47-.076*s,.126*s,.003]],
      [bronze,gold,lightGold],5)
      flow(p,[[-.786,.574,.091*s,.051],[-.959,.711,.144*s,.071],
        [-1.095,.952,.217*s,.003]],[ochre,lightGold],5)
    }
  })
}

// enemy_1516_jakill · A raised glass and dark uniform in C1_Idle. On
// release the armour splits open, a chain comes loose and both arms grow
// jagged black-and-red blades. The uniforms share the same leg joints.
function warden(root){
  const leather=0x483734,dull=0x755643,uniform=0x29273a,red=0xe92b2d,obsidian=0x27182f
  boots(root,uniform,iron)
  for(const released of [false,true]){
    function dress(name,joint,build){
      const mesh=part(root,name,joint,build)
      mesh.userData.released=released
    }
    dress('chest',[0,.558,0],p=>{
      p.stack(0,0,0,[[.232,.254,.472,-.073],[.415,.331,.405],[.616,.391,.486],
        [.76,.332,.44]],[uniform,shadow,uniform],.071)
      p.box(.026,.405,0,.357,.062,.444,shadow,.047)
      p.box(.207,.402,0,.047,.06,.094,steel,.011)
      p.box(.227,.402,0,.012,.034,.054,ink,.005)
      p.round(0,.748,0,[[-.064,.194,.249],[.003,.211,.226],[.061,.163,.187]],
        [shadow,ink],8)
      p.box(.177,.569,0,.127,.252,.424,shadow,.028)
      p.box(.247,.701,0,.021,.034,.408,red)
      for(let i=-2;i<=2;i++){
        p.frame(.245,.586,.076*i,0,0,.098,()=>{
          p.box(0,0,0,.032,.182,.069,uniform,.014)
          p.box(.014,.016,0,.017,.091,.026,iron,.006)
          if(released)p.box(.021,-.039,0,.047,.083,.073,i===2?rust:red,.018)
        })
      }
      for(const s of sides){
        if(!released)for(const d of sides)p.rod([.273,.518,.18*s],[.274,.519+.042*d,.024*s],.008,pearl)
        p.box(-.022,.437,.23*s,.13,.167,.069,ink,.009)
        p.box(-.025,.474,.268*s,.066,.033,.015,steel)
        p.rod([.091,.264,.23*s],[.106,.336,.049*s],.015,shadow)
      }
      if(!released){
        p.stack(.11,.212,0,[[0,.101,.247,.011],[.181,.099,.321,.019]],shadow,.025)
        p.rod([.038,.461,.24],[-.139,.151,.303],.022,shadow,.027,7)
      }else{
        // Broken, alternating links attached to the left pauldron.
        for(let i=0;i<6;i++){
          const x=-.045-.024*i,y=.657+.064*i,z=-.25-.058*i
          p.frame(x,y,z,-.732,i%2?.72:-.72,.243,()=>{
            for(const s of sides){
              p.rod([0,.048,.027*s],[0,-.048,.027*s],.013,ink,.014,5)
              p.rod([0,.048*s,.027],[0,.048*s,-.027],.014,iron,.012,5)
            }
          })
        }
        for(const s of sides){
          const y=s>0?1.304:.838
          flow(p,[[-.08,.606,.162*s,.071],[-.208,.768,.326*s,.087],
            [-.267,.869,.419*s,.068],[-.427,y,.523*s,.006]],[shadow,leather,dull],5)
          if(s>0)p.rod([-.416,.913,.323],[-.164,1.089,.569],.037,leather,.008,4)
        }
      }
    })
    dress('head',[.013,.794,0],p=>{
      face(p,0xb7231c,true)
      for(const s of sides){
        p.rod([.241,.811,.006*s],[.225,.832,.121*s],.028,iron,.034,5)
        p.rod([.225,.828,.124*s],[.146,.888,.191*s],.035,iron,.006,5)
      }
      if(!released){
        p.stack(-.072,.794,0,[[0,.201,.291],[.166,.394,.456],[.277,.352,.408]],charcoal,.091)
        for(const s of sides){
          for(let j=0;j<3;j++)p.rod([.116-j*.101,1.021,.193*s],
            [.174-j*.131,.807+.036*j,.206*s],.046,charcoal,.007,5)
          p.rod([.211,1.061,.081*s],[.259,.901,.051*s],.027,iron,.002,5)
        }
        p.round(-.019,1.035,0,[[-.029,.248,.263],[.002,.254,.273],[.034,.262,.283],
          [.106,.316,.308,.045],[.144,.258,.258,.042]],[shadow,iron,uniform,ink],11)
        p.hull([[.096,1.023,0,.465,.046],[.236,1.012,0,.464,.039],[.37,.989,0,.357,.023]],
          [iron,shadow],.039)
        p.gem(.307,1.117,0,.067,.122,.127,[bronze,gold,lightGold],5)
        p.gem(.337,1.117,0,.023,.068,.066,ink,5)
      }else{
        p.stack(-.046,.877,0,[[0,.207,.398],[.13,.479,.457],[.217,.478,.444]],
          [charcoal,iron],.092)
        for(let j=-3;j<=3;j++){
          const z=j*.067
          flow(p,[[.193,1.027,z,.056,.068],[.122,1.13,z,.079,.075],[-.076,1.192,z*.97,.062,.075],
            [-.169,1.225,z*.89,.044,.043],[-.245,1.307-.079*Math.abs(j),z*1.19,.006,.002]],
          [iron,0x948884,0xcbbab0,0xac9392],6)
        }
        flow(p,[[.161,1.144,.107,.061],[.231,1.054,.168,.047],[.252,.89,.201,.005]],
          [0xcbbab0,0xa99b9a],5)
        flow(p,[[.213,.829,-.108,.019],[.28,.947,-.115,.078],[.302,1.026,-.151,.052],
          [.32,1.161,-.311,.003]],[obsidian,shadow,obsidian],5)
        p.gem(.352,.953,-.126,.031,.039,.034,'+#ff9944',6)
        p.rod([.295,.949,-.117],[.311,1.009,-.01],.044,obsidian,.003,5)
      }
    })
    for(const s of sides){
      dress(lr('tendril',s),[-.131,.664,.221*s],p=>{
        for(let i=0;i<(released?3:1);i++){
          const r=released?.076:.045
          p.frame(-.228-.104*i,.901-.168*i,(.32+.116*i)*s,0,.32*s,.697,()=>{
            p.gem(0,0,0,r,r*2.04,r,[leather,dull,bronze],4)
          })
        }
      })
      dress(lr('arm',s),[.018,.66,.238*s],p=>{
        const z=(released?.372:.328)*s,x=released?.179:s>0?.343:.191,y=released?.491:s>0?.638:.458
        sleeve(p,s,x,y,z,skin,released?obsidian:shadow,released?obsidian:skin)
        if(!released){
          p.rod([.008,.682,.244*s],[.067,.481,z],.128,uniform,.123)
          p.rod([.046,.519,z],[.07,.476,z],.125,ink,.137)
          p.box(-.021,.627,.386*s,.157,.133,.071,shadow,.017)
          p.box(-.021,.64,.426*s,.082,.046,.013,steel)
          if(s>0){
            p.rod([x+.049,y-.089,z],[x+.049,y+.162,z],.011,steel,.013,8)
            p.disc(x+.049,y-.08,z,.056,.014,iron)
            p.round(x+.049,y+.075,z,[[0,.021],[.047,.061],[.117,.083],[.196,.091],
              [.204,.096]],[rust,red,iron,silver],8)
            p.rod([x+.106,y+.125,z+.015],[x+.13,y+.261,z+.024],.007,white,.006,5)
          }
        }else{
          p.rod([.012,.668,.238*s],[.038,.595,z],.124,shadow,.082,6)
          p.rod([.047,.563,z],[.008,.811,.394*s],.058,leather,.005,5)
          p.rod([.058,.467,z],[.09,.615,.512*s],.061,obsidian,.009,5)
          flow(p,[[x-.072,y+.058,z,.054],[x+.04,y+.017,z,.079],[x+.132,y-.131,z+.089*s,.086],
            [x+.275,y-.286,z+.162*s,.064],[x+.426,y-.402,z+.262*s,.003]],
          [obsidian,leather,rust,red],5)
          p.rod([x+.012,y,z],[x+.093,y+.174,z+.132*s],.072,obsidian,.002,5)
          p.rod([x+.032,y-.018,z],[x-.052,y-.134,z+.164*s],.06,obsidian,.003,5)
        }
      })
    }
  }
}

// enemy_1542_wdslm · pale green curls, asymmetric cloak, gold inner sleeve,
// blue hourglass and a pair of liquid-metal extensions for the split.
function swarm(root){
  const moss=0x454335,silk=0xf8da23,teal=0x179d8d,acid='+#00e8c5'
  for(const s of sides)part(root,lr('leg',s),[-.035*s,.421,.097*s],p=>{
    const x=-.072*s,z=.119*s
    p.rod([x*.5,.414,z],[x,.195,z],.095,moss,.081,7)
    p.rod([x,.226,z],[x,.101,z],.086,moss,.068)
    p.rod([x+.059,.281,z+.023*s],[x+.083,.238,z-.048*s],.016,teal,.009)
    p.rod([x,.14,z],[x,.044,z],.054,skin,.062)
    p.gem(x+.045,.052,z,.188,.091,.117,pale,6)
    p.rod([x-.042,.12,z+.025*s],[x+.094,.065,z+.043*s],.016,teal,.007,5)
  })
  part(root,'banner',[-.114,.735,0],p=>{
    p.stack(-.113,0,0,[[.127,.051,.614,-.25],[.215,.112,.581,-.207],
      [.473,.112,.489,-.094],[.786,.162,.422]],
    [teal,moss,shadow],.024)
    for(const s of sides){
      p.rod([-.139,.749,.187*s],[-.389,.102,.337*s],.013,teal,.024,4)
      p.rod([-.128,.682,.216*s],[-.363,.186,.321*s],.024,ink,.063,4)
    }
  })
  part(root,'chest',[0,.575,0],p=>{
    p.round(0,0,0,[[.326,.151,.193],[.426,.141,.198],[.495,.146,.165],[.571,.159,.177],
      [.658,.172,.191],[.778,.106,.128]],[shadow,bronze,white,moss,ink],9)
    p.rod([.131,.422,.14],[.143,.492,-.14],.024,shadow)
    p.box(.148,.437,.127,.085,.094,.178,shadow,.019)
    p.round(.206,.343,.16,[[-.118,.077],[-.014,.019],[.004,.018],[.091,.066]],[ice,teal,acid],4)
    for(const s of sides)for(let j=0;j<4;j++)
      p.rod([.164-j*.017,.734,j*.033*s],[.179-j*.017,.662+j*.015,j*.039*s],.01,gold,.006,4)
  })
  part(root,'head',[.011,.764,0],p=>{
    p.stack(-.111,.744,0,[[0,.396,.518],[.234,.472,.544],[.359,.405,.469],
      [.46,.336,.291,-.038],[.536,.066,.05,-.059]],[ink,moss,shadow,moss],.123)
    face(p,0x91bc45)
    locks(p,0x829461,0xc2dc88,0xeef6b9,true)
    for(const s of sides){
      flow(p,[[-.132,1.252,0,.048],[-.034,1.207,.176*s,.047],[.024,1.061,.262*s,.037],
        [-.038,.779,.26*s,.018]],[moss,ink,bronze])
      for(let j=0;j<3;j++)p.gem(.171-j*.02,.931+.05*j,.165*s,.035,.042,.034,teal,5)
    }
  })
  for(const s of sides){
    part(root,lr('arm',s),[0,.68,.19*s],p=>{
      const z=.269*s
      sleeve(p,s,.328,.546,z,s>0?silk:skin,s>0?shadow:teal,s>0?shadow:skin)
      p.stack(-.035,.621,z,[[-.112,.246,.18,-.032],[.021,.199,.182],[.083,.151,.131]],
        [moss,ink],.04)
      if(s<0)p.stack(.103,.48,z,[[-.233,.199,.094,-.025],[-.067,.241,.141],
        [.059,.194,.194]],[bronze,moss],.026)
      else for(let i=0;i<2;i++)flow(p,[[.028,.633,z,.068],[-.102,.407,z+.051,.086,.112],
        [-.327,.333+i*.102,z+.054,.127,.075],[-.531,.14+i*.179,z+.076,.083,.065],
        [-.566,.121+i*.178,z+.075,.079,.063]],[gold,silk,0xffef61,teal])
    })
    part(root,lr('echo',s),[-.128,.732,.189*s],p=>{
      flow(p,[[-.066,.809,.211*s,.019],[-.141,.682,.327*s,.026],[-.298,.548,.361*s,.014],
        [-.401,.521,.413*s,.019],[-.566,.313,.369*s,.004]],[teal,acid,teal,acid])
      flow(p,[[-.073,.734,.227*s,.056],[-.229,.789,.35*s,.059],
        [-.416,.824,.438*s,.087],[-.502,.707,.485*s,.071]],[ink,iron,shadow],5)
      for(let j=0;j<3;j++){
        const x=-.438-.069*j,z=(.423+.066*j)*s
        flow(p,[[x,.752,z,.054],[x-.034,.582,z+.045*s,.048],
          [x+.02,.436,z+.044*s,.036],[x+.071,.376+.028*j,z,.006]],[shadow,ink,teal],5)
      }
    })
    part(root,lr('drop',s),[.004,.1,.384*s],p=>{
      const x=s>0?-.032:.135,z=.39*s
      p.round(x,0,z,[[.025,.155],[.037,.166],[.049,.117],[.105,.111],
        [.173,.077],[.206,.023]],[teal,acid,silver,pearl,teal],8)
      p.rod([x+.048,.187,z+.051*s],[x+.106,.056,z+.055*s],.039,teal,.003,5)
      p.rod([x-.067,.169,z+.021*s],[x-.099,.072,z+.035*s],.039,teal,.003,5)
    })
  }
}

// enemy_1547_blord · silver side fringe, broken shadows over the white
// uniform, the high black lapel and a suspended stream on the outer arm.
function bloodlord(root){
  const red=0xaa1528,velvet=0x530920,garnet=0xf51f35,soft=0xcfcedd
  boots(root,shadow,iron)
  part(root,'banner',[-.098,.73,0],p=>{
    p.stack(-.137,.069,0,[[0,.059,.502,-.205],[.241,.083,.451,-.116],
      [.603,.127,.503],[.697,.102,.379]],[iron,shadow,charcoal],.028)
    for(const s of sides){
      p.rod([-.183,.726,.094*s],[-.373,.072,.181*s],.021,iron,.017,4)
      p.stack(-.053,.101,.201*s,[[0,.086,.039,-.201,.091*s],[.232,.157,.063,-.111,.053*s],
        [.626,.231,.091]],[charcoal,ink],.018)
      p.rod([-.019,.613,.222*s],[-.189,.149,.294*s],.014,s>0?red:silver,.012,5)
    }
  })
  part(root,'chest',[0,.59,0],p=>{
    p.stack(.027,.154,0,[[.129,.247,.326],[.291,.28,.351],[.506,.322,.413],
      [.61,.254,.294]],[white,pearl,soft],.053)
    p.stack(.048,.101,-.104,[[0,.265,.211,.003,-.05],[.333,.265,.171],[.517,.312,.213],
      [.627,.259,.223]],[charcoal,white,ink],.042)
    for(const s of sides){
      p.rod([.153,.723,.154*s],[.199,.489,-.041*s],.048,charcoal,.008,4)
      p.rod([.181,.727,.174*s],[.207,.521,-.044*s],.01,silver,.005,4)
      p.rod([.162,.375,.141*s],[.181,.477,-.155*s],.018,ink,.022,4)
      p.rod([.089,.757,.123*s],[-.147,.89,.223*s],.077,shadow,.009,5)
      p.rod([.094,.756,.141*s],[.202,.672,0],.01,red,.014,5)
      p.rod([.103,.721,.18*s],[.192,.652,.027*s],.013,white,.009,5)
    }
    p.gem(.204,.661,0,.041,.091,.041,garnet,4)
    p.rod([.182,.418,-.155],[.182,.149,-.207],.019,red,.012,5)
    p.box(.167,.456,.118,.051,.043,.057,silver,.009)
  })
  part(root,'head',[.009,.786,0],p=>{
    face(p,0x861625)
    locks(p,0x696477,0xc4c3d3,0xf6f5ff,false)
    flow(p,[[.009,1.173,.028,.052],[-.014,1.254,.023,.042],
      [.096,1.303,.018,.026],[.208,1.224,.014,.004]],[white,soft,silver],5)
    p.rod([.241,.856,.039],[.242,.864,.084],.006,0x742037,.001,5)
    for(const s of sides){
      p.rod([.006,.951,.226*s],[-.151,1.017,.349*s],.038,soft,.002,5)
      p.rod([.033,.966,.24*s],[-.071,.994,.297*s],.025,iron,.009,5)
      p.rod([-.045,.986,.28*s],[-.069,.905,.302*s],.009,steel,.009,4)
      p.gem(-.071,.882,.302*s,.034,.068,.039,red,4)
    }
  })
  for(const s of sides){
    part(root,lr('arm',s),[0,.677,.231*s],p=>{
      const z=.303*s,x=s>0?.321:.271,y=s>0?.673:.527
      if(s>0)sleeve(p,s,x,y,z,white,silver,shadow)
      else{
        p.rod([0,.691,-.231],[.133,.476,z],.111,white,.091,7)
        p.rod([.139,.476,z],[x,y,.076],.081,white,.071,7)
        p.rod([x-.027,y-.005,.05],[x+.012,y+.014,.127],.081,shadow,.069,8)
        p.gem(x+.032,y+.017,.149,.115,.115,.118,shadow,7)
      }
      p.stack(-.046,.657,.255*s,[[-.112,.28,.156],[.048,.266,.166],[.083,.171,.139]],
        [ink,charcoal],.037)
      p.rod([.071,.702,z],[.064,.602,z+.049*s],.014,silver,.008,4)
      triangle(p,[.071,.662,.344*s],[-.071,.676,.339*s],[-.011,.597,.367*s],steel,.011)
      if(s<0){
        p.rod([.069,.666,-.279],[-.282,.11,-.369],.016,iron,.009,5)
        p.gem(-.286,.108,-.371,.067,.095,.049,silver,4)
      }
    })
    part(root,lr('wing',s),[-.074,.641,.211*s],p=>{
      const wide=s>0
      for(let j=0;j<(wide?3:1);j++){
        const z=.328+j*.035,r=wide?.076:.024
        flow(p,[[.057,.689,.262*s,.033],[-.112,.763-j*.029,z*s,r,r*.55],
          [-.244,.627-j*.045,(z+.073)*s,r*.92,r],
          [-.149,.361+j*.057,(z+.014)*s,r*.71,r*1.12],
          [-.216-j*.067,.169+j*.054,(z+.052)*s,r*.66,r*.84],
          [-.416-j*.074,.092+j*.089,(z+.086)*s,r*.45,r*.87],
          [-.663+j*.039,.061+j*.147,(z+.054)*s,.006,.002]],
        [garnet,red,velvet,red,j===1?garnet:red,velvet])
      }
      if(wide)p.gem(-.272,.486,.571,.052,.126,.049,garnet,5)
    })
  }
}

export const leaders={seaborn_base:tide,kazimierz_15:pegasus,ursus_15:pilgrim,columbia_15:warden,kazdel_14:swarm,kazdel_15:bloodlord}
