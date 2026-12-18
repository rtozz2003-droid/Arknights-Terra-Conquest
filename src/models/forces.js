import {Part,sides,black,steel,bone,orange,pi} from './mesh.js'

// The two feet and upper body have independent pivots. Colours are arranged
// in wide bands so the same figurines read both on cards and on the grid.
function march(root,c,heavy,fur=false) {
  for (const s of sides) {
    const p=new Part(root)
    p.rod([0,0,0],[.029*s,-.22,0],heavy?.118:.093,c.dark,.094)
    p.stack(.051*s,-.36,0,[[0,.246,.166,.022],[.068,.254,.168,.024],[.151,.174,.159]], [black,c.shell],.032)
    p.box(.088+.056*s,-.202,0,.05,.092,.112,fur?bone:c.paint,.012)
    p.finish(s===1?'legR':'legL',.026*s,.366,.12*s)
  }
}

function valance(p,c,style,x,z,y,elite=false) {
  const {dark,paint,trim,light,flag,pearl}=c
  p.rod([x,y-.413,z],[x,y+.55,z],.022,dark,.015)
  p.rod([x,y+.533,z],[x,y+.701,z],.044,trim,.003)
  p.hull([[x-.486,y+.274,z+.06,.014,.223],[x-.306,y+.343,z+.074,.016,.211],
    [x-.151,y+.328,z+.016,.023,.223],[x,y+.39,z,.022,.21]],elite?dark:paint,0)
  p.hull([[x-.511,y+.127,z+.06,.014,.04],[x-.306,y+.205,z+.074,.016,.049],
    [x-.151,y+.191,z+.016,.018,.049],[x,y+.248,z,.022,.04]],flag,0)
  p.gem(x-.161,y+.337,z+.014,.139,.168,.066,elite?light:pearl,4)
}

function helm(p,c,style,job,variant) {
  const {shell,pearl,dark,trim,paint,light,flag}=c
  const magic=job==='caster'||job==='medic'
  const mantle=variant&&magic?pearl:shell
  if(magic) {
    // Angular hood, pendant, dark visor.
    p.stack(-.016,.671,0,[[0,.451,.533],[.191,.467,.51,-.03],[.35,.414,.467,-.024],
      [.451,.263,.311,-.074],[.502,.099,.126,-.161]], [dark,mantle,mantle,mantle],.114)
    p.gem(.143,.856,0,.256,.357,.422,[black,dark,black])
    for(const s of sides) {
      p.rod([.221,.906,.14*s],[.262,.876,.029*s],.018,light,.025)
      p.rod([.214,.741,.146*s],[.203,.995,.182*s],.027,paint,.038)
    }
    p.gem(.203,1.011,0,.093,.154,.135,trim,4)
    p.gem(.251,1.019,0,.028,.07,.046,light,4)
  } else {
    p.stack(0,.698,0,[[0,.279,.327],[.078,.43,.418],[.207,.446,.429],
      [.246,.49,.464],[.341,.421,.413,-.021],[.393,.239,.266,-.047]],
      [dark,black,paint,shell,shell],.093)
    p.box(.227,.862,0,.02,.051,.247,light,.01)
    p.box(.214,.761,0,.104,.096,.201,dark,.028)
    for(const s of sides) {
      p.box(.264,.759,.042*s,.023,.055,.023,steel)
      p.gem(-.046,.865,.201*s,.206,.225,.116,dark)
      p.gem(-.053,.865,.252*s,.097,.112,.031,flag)
      p.stack(.109,.729,.18*s,[[0,.147,.065],[.174,.094,.062,-.036,.024*s]],shell,.013)
    }
    p.box(.047,1.041,0,.279,.091,.094,trim)
  }
  switch(style) {
    case 'kazdel':
      for(const s of sides) {
        const y=magic?.938:.919
        const z=magic?.221:.182
        p.stack(-.027,y,z*s,[[0,.176,.121],[.105,.128,.109,-.031,.066*s],
          [.216,.076,.075,-.08,.099*s],[.301,.012,.009,-.216-(variant?.078:0),.092*s]],
          [paint,magic?trim:pearl,pearl])
        p.hull([[-.572,.606,.12*s,.012,.016],[-.423,.657,.184*s,.016,.103],
          [-.192,.721,.103*s,.056,.129]], paint,0)
      }
      break
    case 'ursus':
      if(!magic) {
        p.stack(-.034,.951,0,[[0,.481,.517],[.087,.463,.489],[.173,.367,.389,-.037]],
          [variant?dark:pearl,shell],.061)
        p.box(.218,1.001,0,.034,.09,.08,paint)
      }
      for(const s of sides) {
        p.rod([-.01,.94,.168*s],[-.03,1.116,.247*s],.093,dark,.058,7)
        p.gem(-.044,1.082,.218*s,.162,.157,.119,variant?trim:pearl)
      }
      break
    case 'kazimierz':
      p.hull([[-.452,1.073,0,.02,.036],[-.312,1.184,0,.105,.154],
        [-.141,1.217,0,.117,.125],[.043,1.086,0,.092,.131]],variant?trim:paint)
      p.stack(.112,1.017,0,[[0,.133,.121],[.071,.117,.129,-.031],
        [.213,.033,.043,-.212]],trim)
      for(const s of sides) {
        p.stack(.028,.878,.21*s,[[0,.148,.069],[.108,.136,.051,-.034,.036*s],
          [.242,.016,.012,-.244,.074*s]], [trim,pearl])
      }
      break
    case 'columbia':
      p.box(.135,.967,0,.379,.049,.41,variant?trim:pearl,.051)
      p.rod([-.06,.922,.232],[-.149,1.226,.263],.016,steel,.009)
      p.gem(-.149,1.226,.263,.039,.058,.044,light)
      p.box(.226,.861,.077,.091,.128,.142,dark,.026)
      p.gem(.274,.868,.079,.037,.087,.079,light)
      break
  }
}

function gear(p,c,style,job,variant) {
  const {shell,pearl,dark,trim,paint,light,flag}=c
  switch(job) {
    case 'lance':
      p.rod([-.314,.108,.316],[.581,.892,.316],.031,steel)
      p.rod([.388,.716,.316],[.536,.855,.316],.073,trim)
      p.rod([.503,.827,.316],[.872,1.181,.316],.096,pearl,.001,5)
      p.hull([[.155,.518,.34,.016,.021],[.253,.653,.35,.038,.111],
        [.471,.736,.334,.025,.149]],paint,0)
      break
    case 'guard':
      p.frame(.339,.534,.228,-.03,-.467,-.046,()=>{
        p.stack(0,-.412,0,[[0,.123,.33],[.153,.133,.529],[.758,.133,.529],
          [.832,.126,.359]],[dark,pearl,trim],.022)
        p.box(.071,.028,0,.067,.655,.424,shell,.029)
        p.box(.111,.201,0,.033,.134,.437,dark)
        p.box(.133,.213,0,.012,.057,.317,light)
        p.box(.111,-.045,0,.041,.32,.074,paint)
        p.box(.119,-.057,0,.043,.068,.27,paint)
        for(const s of sides) p.box(.118,-.066,.225*s,.04,.359,.034,trim)
      })
      break
    case 'caster':
    case 'medic':
      p.rod([.191,.092,.327],[.302,1.079,.343],.027,steel,.035)
      p.rod([.271,.765,.337],[.301,.989,.343],.067,paint,.042)
      if(job==='medic') {
        p.box(.312,1.043,.343,.269,.244,.113,variant?dark:pearl,.028)
        p.box(.312,1.043,.407,.048,.171,.026,variant?light:paint)
        p.box(.312,1.043,.408,.17,.051,.026,variant?light:paint)
        p.box(-.242,.523,0,.156,.316,.364,pearl,.046)
        p.box(-.241,.573,0,.162,.074,.369,paint,.041)
      } else if(variant) {
        p.round(.304,1.061,.343,[[-.167,.021],[-.058,.119],[.032,.119],[.217,.012]],
          [trim,flag,light],5)
        for(const s of sides) p.rod([.31,.897,.34],[.284+.182*s,1.16,.34],.044,trim,.006)
      } else {
        p.gem(.29,1.091,.343,.168,.179,.159,light)
        for(const s of sides) {
          p.rod([.303,.891,.337],[.303+.179*s,1.07,.336],.031,trim,.037,5)
          p.rod([.303+.179*s,1.07,.336],[.304,1.265,.339],.033,trim,.027,5)
        }
      }
      break
    case 'herald':
      valance(p,c,style,-.214,-.137,.746,variant)
      p.rod([.242,.462,.321],[.304,.7,.34],.027,steel)
      p.gem(.318,.721,.34,.118,.151,.127,[dark,flag,light])
      break
    case 'hunter':
      if(style==='kazdel') {
        for(let i=0;i<7;i++) p.gem(.263+i*.056,.583+.035*i*i*.18,.314,.083,.099,.092,i%2?steel:trim)
        p.gem(.698,.841,.313,.198,.265,.194,[dark,flag,light])
      } else {
        p.box(.283,.633,.307,.633,.147,.119,dark,.023)
        p.box(.532,.648,.303,.219,.157,.147,shell,.015)
        p.box(.312,.729,.301,.179,.072,.093,paint,.018)
        p.box(.339,.637,.381,.153,.028,.017,light)
        p.box(.641,.646,.303,.095,.067,.067,steel)
        p.box(.258,.47,.323,.102,.145,.082,black)
      }
      break
    case 'archer':
      p.rod([.145,.529,.334],[.577,.728,.334],.047,dark)
      for(const s of sides) {
        p.rod([.503,.682,.335],[.433,.659,.334+.228*s],.043,shell,.031)
        p.rod([.433,.659,.334+.228*s],[.267,.564,.334+.307*s],.036,trim,.019)
        p.rod([.267,.564,.334+.307*s],[.088,.494,.334],.008,light)
      }
      p.rod([.247,.621,.334],[.712,.807,.334],.016,light)
      p.rod([.657,.784,.334],[.804,.852,.334],.042,flag,.003)
      if(variant) {
        p.stack(-.198,.605,.088,[[0,.166,.145],[.287,.17,.135,-.155,.188],
          [.477,.02,.031,-.292,.275]], [paint,pearl])
      }
      break
    case 'bomber':
      p.rod([.042,.426,.328],[.569,.776,.331],.09,dark,.109,8)
      p.rod([.354,.633,.329],[.517,.738,.33],.131,trim,.137,8)
      p.rod([.57,.776,.331],[.593,.792,.331],.062,light)
      p.box(-.219,.617,0,.195,.47,.311,shell,.027)
      for(const s of sides) p.disc(-.249,.659,.154*s,.069,.473,trim)
      break
    case 'ram':
    case 'heavy':
      if(style==='columbia'&&variant) {
        for(const s of sides) {
          p.gem(s===1?.328:.189,s===1?.61:.537,.316*s,.266,.294,.3,[dark,trim,shell])
          p.box(s===1?.452:.314,s===1?.61:.537,.324*s,.054,.175,.166,paint)
        }
        break
      }
      p.rod([.167,.14,.337],[.371,.954,.349],.039,steel,.056)
      p.frame(.365,.941,.349,0,0,-.232,()=>{
        p.box(0,0,0,.406,.234,.205,dark,.034)
        for(const s of sides) p.box(.174*s,0,0,.106,.28,.24,shell,.027)
        p.box(0,0,.105,.101,.215,.015,trim)
        p.box(.23,0,0,.017,.174,.179,flag)
      })
      break
    default:
      p.frame(.271,.546,.341,0,0,-.708,()=>{
        p.disc(0,-.056,0,.034,.281,dark)
        p.box(0,.099,0,.256,.058,.071,trim)
        p.stack(0,.116,0,[[0,.117,.072],[.381,.146,.057],[.576,.012,.012,.064]],pearl,.029)
        p.box(0,.255,.033,.043,.236,.012,flag)
      })
  }
}

function soldier(root,c,style,job,variant,elite) {
  const p=new Part(root)
  const {dark,paint,shell,trim,flag,pearl}=c
  const magic=job==='caster'||job==='medic', bulky=job==='heavy'||job==='guard'||job==='ram'
  march(root,c,bulky,style==='ursus')
  p.stack(0,.277,0,[[0,.318,.377],[.146,.26,.305],[.284,.363,.429],[.421,.294,.33]],
    [dark,shell,shell],.057)
  p.box(.013,.424,0,.32,.086,.39,black,.034)
  p.box(.173,.425,0,.05,.087,.114,trim)
  p.box(.172,.57,0,.045,.122,.153,flag)
  p.box(.196,.576,0,.025,.069,.088,c.light)
  if(magic||elite||job==='herald') {
    p.stack(-.243,.093,0,[[0,.164,.494,-.103],[.066,.145,.452,-.074],
      [.493,.141,.352,.086],[.618,.201,.377,.121]], [trim,paint,dark])
  }
  if(magic) p.stack(0,.12,0,[[0,.434,.51,-.03],[.066,.422,.493,-.015],[.291,.268,.276]],
    [paint,variant?dark:shell],.103)
  for(const s of sides) {
    const z=s*(bulky?.267:.235)
    const hand=s>0?[.261,.538,.326]:[.158,.416,-.294]
    p.rod([-.016,.638,z],[.027,.449,z*1.184],.082,dark)
    p.rod([.027,.449,z*1.184],hand,bulky?.111:.086,shell,.076)
    p.gem(...hand,.168,.161,.169,black)
    p.stack(-.001,.51,z,[[0,.221,.151],[.086,.285,.213],[.128,.282,.214],
      [bulky?.252:.193,.173,.14,-.029]], [shell,flag,bulky?pearl:shell],.048)
    if(bulky) p.box(.012,.635,z*1.395,.133,.043,.047,trim)
  }
  p.round(0,.727,0,[[-.073,.236,.313],[0,.252,.315],[.042,.207,.229]],
    [style==='ursus'?bone:paint,dark],8)
  helm(p,c,style,job,variant)
  if(['caster','medic','heavy','ram','guard'].includes(job)&&!(job==='heavy'&&style==='columbia'&&variant)) {
    p.rod([.235,.525,.321],[.42,.535,.312],.083,shell,.08)
    p.gem(.423,.556,.311,.149,.148,.154,black)
    if (job==='guard') p.frame(.17,-.035,-.021,0,0,0,()=>gear(p,c,style,job,variant))
    else p.frame(.411,.544,.312,0,0,magic?-.439:-.619,()=>{
      p.frame(-.251,-.546,-.34,0,0,0,()=>gear(p,c,style,job,variant))
    })
  } else gear(p,c,style,job,variant)
  if(job==='ram'||(elite&&job!=='herald')) valance(p,c,style,-.238,-.24,.716,true)
  if(job==='ram') p.box(.202,.53,-.258,.26,.437,.263,paint,.032)
  p.finish('chest')
}

function beast(root,c) {
  const p=new Part(root)
  const {dark,shell,pearl,trim,flag,light}=c
  p.hull([[-.44,.434,0,.183,.179],[-.24,.491,0,.361,.377],
    [.186,.466,0,.456,.467],[.299,.457,0,.254,.213]],dark,.086)
  p.hull([[.032,.566,0,.418,.406],[.257,.588,0,.527,.493],
    [.477,.573,0,.341,.332],[.644,.463,0,.183,.113]],[shell,pearl,steel],.102)
  p.hull([[-.685,.886,0,.031,.026],[-.531,.682,0,.176,.157],[-.333,.492,0,.113,.116]],[pearl,dark])
  for (const s of sides) {
    for (let i=0;i<2;i++) {
      const x=i?.228:-.267,z=.168*s
      p.rod([x,.444,z],[x-.051,.191,z],.104,shell,.087)
      p.rod([x-.052,.214,z],[x+.042,.072,z],.083,pearl,.051)
      p.box(x+.087,.069,z,.169,.104,.122,dark,.027)
    }
    p.stack(.234,.693,.143*s,[[0,.174,.133],[.119,.125,.117,-.044,.016*s],
      [.31,.014,.009,-.114,.096*s]], [dark,trim])
    p.gem(.46,.608,.165*s,.108,.09,.074,light)
    p.stack(-.016,.462,.202*s,[[0,.173,.14],[.151,.116,.111,-.044],[.309,.021,.026,-.213]],flag)
    p.rod([.536,.486,.139*s],[.59,.309,.148*s],.049,pearl,.003)
  }
  p.finish('swim')
}

function crab(root,c) {
  const p=new Part(root)
  p.gem(-.042,.454,0,.872,.648,.861,[c.dark,c.paint,c.shell])
  p.stack(-.043,.537,0,[[0,.646,.643],[.171,.547,.536],[.247,.357,.341]],
    [c.trim,c.paint],.119)
  p.gem(-.055,.801,0,.227,.217,.207,c.light)
  for(const s of sides) {
    p.rod([.177,.529,.153*s],[.374,.646,.158*s],.048,c.dark)
    p.gem(.371,.649,.16*s,.097,.137,.122,c.light)
    for (let i=0;i<3;i++) {
      const x=-.355+.214*i
      p.rod([x,.358,.191*s],[x,.319,.481*s],.099,c.dark,.081)
      p.rod([x,.319,.481*s],[x+.047,.019,.523*s],.091,c.trim,.017)
    }
    p.rod([.214,.269,.131*s],[.411,.351,.311*s],.087,c.dark)
    p.gem(.415,.421,.314*s,.305,.271,.257,[c.paint,c.shell,c.pearl])
    p.rod([.478,.42,.304*s],[.664,.502,.294*s],.081,c.trim,.012)
    p.rod([.417,.473,.338*s],[.578,.666,.346*s],.081,c.flag,.011)
  }
  p.finish('swim')
}

function machine(root,c,style,no) {
  const p=new Part(root)
  const {dark,shell,pearl,trim,flag,light,paint}=c
  const ghost=style==='kazdel', speed=no===10, shield=no===4
  march(root,c,true)
  p.stack(-.028,.333,0,[[0,.306,.355],[.176,.439,.516],[.409,.57,.572],[.611,.448,.452]],
    [dark,shell,ghost?paint:trim],.089)
  p.box(.205,.72,0,.124,.343,.307,dark,.046)
  p.gem(.267,.747,0,.076,.207,.171,light,5)
  p.stack(.015,.926,0,[[0,.303,.342],[.121,.358,.363],[.239,.244,.264]],
    [black,shell],.061)
  p.box(.194,1.006,0,.049,.053,.185,light)
  for(const s of sides) {
    p.rod([-.082,.747,.17*s],[.022,.449,.421*s],.15,dark,.084,7)
    p.stack(-.03,.663,.346*s,[[0,.314,.258],[.133,.405,.295],[.194,.373,.294],
      [.282,.298,.181]], [dark,flag,pearl],.052)
    if(ghost) {
      p.stack(-.11,.854,.341*s,[[0,.276,.15],[.199,.131,.099,-.087,.071*s],
        [.42,.011,.009,-.157,.094*s]], [trim,pearl])
      p.rod([.027,.453,.436*s],[.294,.711,.431*s],.098,steel)
      p.gem(.307,.728,.435*s,.195,.376,.183,[black,flag,light])
    } else if(shield) {
      p.frame(.274,.555,.323*s,0,-.316*s,-.072,()=>{
        p.box(0,0,0,.181,.762,.415,steel,.052)
        p.box(.103,0,0,.077,.712,.312,shell,.03)
        p.box(.146,.067,0,.051,.357,.194,flag,.017)
        p.box(.171,.067,0,.028,.285,.118,light)
      })
    } else if(speed) {
      p.box(.235,.543,.427*s,.677,.186,.156,dark)
      p.box(.352,.662,.427*s,.318,.045,.138,light)
      p.stack(-.216,.724,.423*s,[[0,.247,.071],[.349,.131,.06,-.158,.147*s],
        [.549,.021,.018,-.345,.228*s]], [paint,trim])
    } else {
      p.box(.169,.485,.406*s,.423,.326,.316,dark,.047)
      p.box(.313,.472,.406*s,.241,.365,.342,shell,.031)
      p.box(.439,.482,.406*s,.039,.25,.256,trim)
      for(let j=0;j<3;j++) p.box(.457,.409+.076*j,.406*s,.044,.041,.175,steel)
      p.rod([-.21,.792,.14*s],[-.343,1.188,.24*s],.081,steel,.05)
    }
  }
  p.finish('chest')
}

function aircraft(root,c,style,big) {
  const p=new Part(root)
  const {dark,shell,pearl,trim,flag,light,paint}=c
  const heavy=big&&style==='ursus'
  p.hull([[-.471,.714,0,.126,.184],[-.222,.663,0,.377,.284],[.221,.665,0,.447,.357],
    [.49,.618,0,.239,.187]], [dark,shell,pearl],.061)
  p.box(.496,.618,0,.04,.124,.158,dark,.026)
  p.box(.515,.643,0,.022,.038,.117,light)
  p.box(.013,.837,0,.252,.047,.097,flag)
  p.box(-.13,.416,0,.289,.205,.249,paint,.05)
  if(style==='kazimierz') {
    p.box(-.104,.322,0,.336,.225,.318,trim,.046)
    p.box(-.105,.319,0,.071,.246,.329,dark)
  }
  for (const s of sides) {
    const z=.465*s
    p.rod([0,.656,.133*s],[0,.677,z],.091,dark)
    p.disc(0,.694,z,.229,.104,shell,10)
    p.disc(0,.744,z,.176,.044,black,10)
    p.disc(0,.653,z,.237,.041,flag,10)
    p.disc(0,.768,z,.087,.039,light)
    const prop=new Part(root)
    prop.box(0,0,0,.362,.021,.059,steel)
    prop.box(0,0,0,.059,.021,.362,steel)
    prop.disc(0,.014,0,.049,.046,trim)
    prop.finish(s===1?'rotorL':'rotorR',0,.793,z)
    if(big) {
      p.box(.119,.472,.32*s,.659,.143,.126,dark)
      p.box(.267,.472,.32*s,.187,.187,.149,trim)
      p.box(.451,.472,.32*s,.043,.079,.096,light)
      p.stack(-.333,.748,.089*s,[[0,.175,.065],[.294,.067,.053,-.096,.101*s]],
        heavy?dark:paint)
    }
  }
  if(heavy) p.gem(-.034,.916,0,.595,.418,.357,[dark,shell,pearl])
  p.finish('float')
}

function spirit(root,c,style) {
  const p=new Part(root)
  if(style==='kazdel') {
    for(const s of sides) {
      const pts=[[0,.127,.053*s],[-.16,.494,.194*s],[.066,.853,.248*s],
        [-.055,1.127,.187*s],[.138,1.317,.232*s]]
      for(let i=0;i<4;i++) p.rod(pts[i],pts[i+1],.134-.026*i,i%2?c.paint:c.dark,.108-.026*i)
    }
    p.gem(.178,.779,0,.371,.437,.381,[c.dark,c.flag,c.light])
  } else if(style==='kazimierz') {
    p.stack(0,.109,0,[[0,.023,.031],[.39,.228,.234],[.78,.19,.207]], [0xf63435,0x9d2544])
    p.box(0,.918,0,.201,.09,.612,c.trim)
    p.disc(0,1.102,0,.052,.311,c.dark)
    p.gem(0,1.24,0,.131,.147,.133,c.light)
  } else {
    p.gem(0,.602,0,.71,.736,.71,[c.dark,c.flag,c.light])
    for(let k=0;k<4;k++) p.frame(0,0,0,0,k*pi/2,0,()=>{
      p.rod([.195,.439,0],[.477,.366,0],.061,c.shell)
      p.rod([.287,.732,0],[.466,.873,0],.051,c.trim)
    })
  }
  p.finish('float')
}

// Explicit alternate fittings for classes shared within a single army.
const variants={kazdel:[5,10,14],ursus:[8,14],kazimierz:[11,12,13,14],columbia:[4,9,10,11,12]}
export function forces(root,spec,c) {
  const {faction:style,kind,model}=spec
  const no=Number(spec.id?.split('_')[1])||0
  const variant=variants[style]?.includes(no)
  if(kind==='summon'&&style!=='ursus') return spirit(root,c,style)
  if(model==='beast') return beast(root,c)
  if(model==='crab') return crab(root,c)
  if(model==='mech') return machine(root,c,style,no)
  if(model==='drone'||(model==='bomber'&&no!==9)) return aircraft(root,c,style,model==='bomber')
  if(style==='kazimierz'&&[3,5,10,11].includes(no)) {
    c={...c,shell:0x3a4467,pearl:0x8992ae,paint:0x6d419a}
  } else if(style==='kazimierz'&&[4,14].includes(no)) {
    c={...c,shell:0xa91f37,paint:0xd23e41}
  } else if(style==='ursus'&&[8,11,12].includes(no)) {
    c={...c,shell:0x303747,pearl:0x74828c,paint:0xb43226}
  } else if(style==='columbia'&&[7,8,9,11,12].includes(no)) {
    c={...c,shell:0x506884,pearl:0xf8c77b,paint:orange}
  }
  soldier(root,c,style,model,variant,spec.cost>=80)
}
