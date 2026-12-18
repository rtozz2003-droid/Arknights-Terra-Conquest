import {Part,sides,pi} from './mesh.js'

// All ornaments are solid geometry. Body pieces are laid out in standing
// coordinates, then shifted into their shoulder, hip or neck joint's space.
const ink=0x171923, rubber=0x25252d, graphite=0x373942, ash=0x5b5b62
const steel=0x94989e, chrome=0xd4d5d2, white=0xfaf6ec, khaki=0x89846b
const red=0xbe2525, ember='+#ff2918', honey=0xf8ac32, amber='+#ffc03d'
const skin=0xecc5ad, leather=0x785944, sand=0xb79874, clay=0xd0654e
const blue=0x343c4a

function part(root,name,x,y,z,draw){
  const p=new Part(root)
  p.frame(-x,-y,-z,0,0,0,()=>draw(p))
  return p.finish(name,x,y,z)
}
function head(root,draw,x=.045,y=.755,turn=-.47){
  const p=new Part(root)
  p.frame(0,0,0,0,turn,0,()=>draw(p))
  return p.finish('head',x,y,0)
}
function wheels(p,x,y,z,r,length,col,n=8){
  p.rod([x,y,z-length*.5],[x,y,z+length*.5],r,col,r,n)
}
function lens(p,x,y,z,r,col,depth=.038){
  p.rod([x,y,z],[x+depth,y,z],r,col,r*.94,9)
}
function pipe(p,points,r,color){
  for(let i=1;i<points.length;i++)p.rod(points[i-1],points[i],r,color,r,6)
}
function collar(p,y,r,c){
  p.round(.012,y,0,[[0,r*.8,r],[.05,r,r*1.12],[.113,r*.93,r*1.04,-.025]],c)
}
function buckle(p,y,depth,width,band,plate){
  p.box(0,y,0,depth,.073,width,band,.046)
  p.box(depth*.5,y,0,.029,.063,.108,plate,.008)
  p.box(depth*.5+.016,y,0,.009,.03,.065,band)
}
function body(root,coat,vest,decorate,bulk=false){
  const w=bulk?.49:.39, d=bulk?.372:.308
  part(root,'chest',0,.374,0,p=>{
    p.stack(0,0,0,[[.31,d*.93,w*.94],[.423,d*.94,w],[.635,d,w*1.1],
      [.735,d*.95,w*1.02,-.018],[.788,d*.7,w*.77]], [coat,vest,vest,coat],.063)
    buckle(p,.429,d+.014,w+.029,ink,steel)
    collar(p,.7,w*.46,coat)
    decorate?.(p)
  })
}
function boots(root,trouser,boot,accent,bulk=false,style=''){
  const w=bulk?.219:.175
  for(const s of sides){
    const z=(bulk?.14:.109)*s, x=-(bulk?.116:.094)*s
    part(root,s>0?'legR':'legL',x*.32,.373,z,p=>{
      p.stack(x,0,z,[[.08,w*.81,w*.88],[.19,w,w],[.254,w*1.13,w*1.05],
        [.343,w*.98,w,-x*.53],[.423,w*.78,w*.92,-x*.72]], [boot,trouser,trouser,trouser],.034)
      p.stack(x,0,z,[[0,w*1.48,w*1.03,.04],[.044,w*1.52,w*1.055,.04],
        [.113,w*1.39,w,.043],[.152,w,w*.97]], [ink,boot,boot],.033)
      p.box(x,.159,z,w*1.05,.045,w*1.045,accent,.023)
      if(style==='plates'){
        p.box(x+w*.49,.245,z,.06,.116,w*.81,accent,.02)
        p.box(x+.088,.085,z,w*.82,.047,w*1.026,steel,.01)
      }else if(style==='lace'){
        for(const j of [0,.047])for(const k of sides)
          p.rod([x+.046-.034*k,.072+j,z+s*w*.521],[x+.046+.034*k,.113+j,z+s*w*.521],.009,ink)
      }else if(style==='strap'){
        p.box(x,.256,z,w*1.16,.056,w*1.09,accent,.035)
        p.box(x,.252,z+s*w*.54,.079,.059,.025,steel)
      }
    })
  }
}
function arm(root,s,sleeve,glove,grip,draw,bulk=false){
  const z0=s*(bulk?.278:.221),r=bulk?.117:.091
  const [x,y,offset]=grip,z=(offset??(bulk?.322:.265))*s
  const elbow=[x*.21-.038,Math.max(.497,y-.049),z]
  part(root,s>0?'armR':'armL',0,.694,z0,p=>{
    p.rod([0,.709,z0],elbow,r*.98,sleeve,r*1.03,7)
    p.gem(...elbow,r*2.03,r*2.1,r*2.06,sleeve)
    p.rod(elbow,[x,y,z],r*1.04,sleeve,r*.77,7)
    p.gem(x,y,z,r*1.8,r*1.91,r*1.83,glove)
    draw?.(p,x,y,z)
  })
}
function pack(p,color,stripe,w=.349){
  p.box(-.205,.608,0,.167,.325,w,color,.03)
  p.box(-.243,.672,0,.105,.068,w*1.025,stripe,.012)
  for(const s of sides)p.box(-.29,.59,s*w*.29,.015,.228,.039,rubber)
}
function respirator(p,accent){
  p.hull([[.108,.107,0,.26,.174],[.224,.097,0,.196,.162],[.289,.083,0,.107,.119]],graphite)
  lens(p,.267,.078,0,.058,steel)
  lens(p,.298,.078,0,.045,ink,.016)
  for(const s of sides){
    wheels(p,.189,.092,s*.131,.06,.079,ink)
    wheels(p,.189,.092,s*.17,.046,.025,accent)
  }
}
function face(p,color=skin){
  p.stack(0,0,0,[[0,.233,.237,.045],[.071,.335,.354,.029],[.235,.4,.409],[.349,.323,.356]],
    [color,color,color],.073)
  p.box(.204,.083,0,.021,.014,.098,leather)
}
function eyes(p,col,x=.202,y=.19){
  for(const s of sides){
    p.rod([x,y+.038,s*.142],[x+.012,y,s*.044],.017,col,.021,5)
    p.box(x+.005,y-.016,s*.084,.021,.038,.022,ink)
  }
}

// URSUS --------------------------------------------------------------------
function beast(root){
  part(root,'chest',-.08,.39,0,p=>{
    p.hull([[-.474,.435,0,.211,.239],[-.365,.455,0,.351,.335],[-.118,.41,0,.318,.278],
      [.126,.455,0,.389,.354],[.317,.496,0,.334,.335]],[graphite,rubber,ink,graphite],.069)
    for(const x of [-.27,.031]){
      p.box(x,.443,0,.064,.331,.367,ink,.016)
      for(const s of sides)p.box(x,.491,.187*s,.065,.043,.021,steel)
    }
    p.box(-.104,.357,0,.216,.168,.355,khaki,.033)
    p.box(-.099,.391,0,.208,.022,.361,rubber)
    p.stack(.071,.566,0,[[0,.389,.28],[.127,.284,.223],[.154,.229,.197,.024]],[khaki,0xb7b49a],.027)
    for(const s of sides){
      wheels(p,.078,.588,s*.145,.084,.062,ink)
      wheels(p,.078,.588,s*.185,.049,.03,ash)
      p.box(.127,.666,s*.123,.079,.049,.018,'+#eaff66')
      p.rod([-.412,.498,.147*s],[-.303,.368,.163*s],.02,ember)
      p.rod([.126,.566,.185*s],[.251,.47,.185*s],.017,ember)
    }
  })
  head(root,p=>{
    p.hull([[-.116,.024,0,.248,.238],[.101,.028,0,.336,.335],
      [.216,-.015,0,.263,.275],[.338,-.112,0,.132,.126]],[graphite,chrome,0xefebe2],.046)
    p.hull([[.088,-.087,0,.212,.121],[.278,-.164,0,.161,.087],[.318,-.173,0,.128,.053]],[ink,rubber],.023)
    p.gem(.336,-.113,0,.081,.09,.137,ember)
    for(const s of sides){
      p.stack(.024,.11,.102*s,[[0,.134,.098],[.09,.11,.077,-.019,.017*s],[.171,.029,.027,-.066,.015*s]],graphite,.023)
      p.rod([.064,.125,.153*s],[.016,.214,.145*s],.026,ember,.014)
      pipe(p,[[.064,.082,.172*s],[.192,.041,.15*s],[.279,-.075,.11*s]],.019,ink)
      p.rod([.173,.033,.157*s],[.258,-.031,.124*s],.016,ember)
      p.rod([.213,-.078,.107*s],[.219,-.16,.113*s],.024,white,.002)
    }
  },.288,.516,-.16)
  for(const s of sides)for(const front of [false,true]){
    const x=(front?.239:-.31)-.061*s,z=s*.127
    part(root,(front?'arm':'leg')+(s>0?'R':'L'),x,.438,z,p=>{
      const joint=x+(front?-.074:-.102),foot=x+(front?.063:-.043)
      p.rod([x,.445,z],[joint,.221,z],.104,graphite,.074)
      p.rod([joint,.221,z],[foot,.079,z],.081,rubber,.056)
      p.stack(foot,0,z,[[0,.187,.124,.05],[.067,.172,.126,.041],[.119,.118,.108]],[ink,graphite],.026)
      for(const d of sides)p.rod([foot+.102,.055,z+d*.034],[foot+.165,.008,z+d*.039],.018,ember,.004)
    })
  }
  part(root,'tail',-.424,.481,0,p=>{
    p.rod([-.411,.473,0],[-.541,.405,0],.047,graphite,.036)
    p.rod([-.541,.405,0],[-.618,.317,0],.037,ink,.003)
  })
}
function commando(root,veteran){
  const trim=veteran?red:0xcb8831,glow=veteran?ember:amber
  boots(root,0x38383b,0x343239,0x514a40)
  body(root,rubber,0x535459,p=>{
    pack(p,0x464449,khaki,.26)
    for(let i=-1;i<=1;i++)p.box(.158,.523,.109*i,.066,.12,.087,veteran?red:khaki,.012)
    collar(p,.692,.187,steel)
  })
  head(root,p=>{
    p.stack(.022,0,0,[[0,.237,.221,.052],[.087,.366,.35,.039],[.206,.442,.431]],
      [steel,chrome],.089)
    p.box(.199,.192,0,.091,.111,.36,ink,.041)
    p.stack(0,0,0,[[.226,.531,.494,.014],[.296,.512,.459,.009],[.396,.377,.342,-.043],
      [.473,.205,.209,-.051],[.531,.083,.073,-.065]],[ash,graphite,ash,0x83786e],.086)
    p.box(.251,.266,0,.041,.047,.354,veteran?ember:ink)
    for(const s of sides){
      wheels(p,-.011,.174,s*.217,.071,.04,rubber)
      wheels(p,-.011,.174,s*.242,.052,.031,steel)
      p.rod([.027,.149,s*.218],[.184,.04,s*.135],.022,ash)
      if(veteran)p.box(.245,.183,s*.084,.023,.022,.064,ember)
    }
  },.067,.719)
  arm(root,-1,ash,ink,[.313,.442])
  arm(root,1,ash,ink,[.079,.421],(p,x,y,z)=>{
    p.box(-.009,.672,z,.238,.17,.177,trim,.039)
    p.box(-.051,.659,z+.093,.078,.122,.023,rubber)
    p.frame(x,y,z,0,0,-.134,()=>{
      p.rod([-.437,0,0],[.528,0,0],.027,graphite)
      p.box(.372,0,0,.156,.047,.064,glow)
      p.box(.507,.026,0,.043,.19,.061,steel)
      p.hull([[.521,.02,0,.072,.129],[.633,.007,0,.075,.091],[.792,.036,0,.042,.105],
        [.967,.018,0,.008,.012]],[steel,chrome,veteran?red:chrome],.011)
      p.rod([.53,-.038,.022],[.913,.003,.015],.012,white,.004)
    })
  })
}
function trooper(root,veteran){
  const trim=veteran?red:0xc88b28, glow=veteran?ember:amber
  boots(root,0x494735,0x46434a,0x292932,false,'strap')
  body(root,graphite,0x3d4144,p=>{
    pack(p,ink,ash)
    for(const s of sides){
      const z=.267*s
      // Paired downturned lift packs on the back.
      p.rod([-.157,.781,z*.49],[-.266,.817,z],.074,graphite,.101)
      p.rod([-.266,.817,z],[-.304,.716,z*1.39],.102,ink,.106)
      p.rod([-.304,.715,z*1.39],[-.344,.453,z*1.55],.108,rubber,.127)
      for(let i=0;i<3;i++)p.disc(-.316-i*.013,.645-i*.069,z*(1.4+i*.06),.12,.037,i===2?glow:ink)
      p.box(.154,.592,.153*s,.042,.226,.052,ash)
    }
  })
  head(root,p=>{
    p.stack(0,0,0,[[.031,.299,.31],[.181,.419,.422],[.264,.456,.437],
      [.393,.447,.436,-.01],[.436,.349,.321,-.021]], [ink,rubber,ash,0x73757a],.067)
    p.box(.211,.215,0,.058,.067,.309,steel,.017)
    p.box(.24,.213,0,.012,.039,.241,veteran?ember:ink)
    respirator(p,trim)
    for(const s of sides){
      wheels(p,-.063,.219,.212*s,.137,.064,ink)
      wheels(p,-.063,.222,.25*s,.109,.037,0x454745)
      p.rod([-.172,.326,s*.178],[.026,.33,s*.214],.024,trim)
      p.rod([.026,.33,s*.214],[.132,.238,s*.177],.025,glow)
      lens(p,.217,.286,.127*s,.017,white,.017)
    }
  })
  arm(root,-1,ash,ink,[.348,.517,.174])
  arm(root,1,ash,graphite,[.147,.538,.284],(p,x,y,z)=>{
    p.box(-.025,.707,z,.206,.142,.175,trim,.032)
    for(const i of [0,1])p.box(-.02,.685+i*.061,z+.09,.136,.032,.02,i?red:glow)
    p.frame(x,y,z,0,.13,-.108,()=>{
      p.hull([[-.257,.078,0,.071,.101],[.025,.064,0,.115,.133],[.546,.063,0,.069,.053]],[ink,graphite])
      p.box(.133,.128,0,.188,.039,.082,steel)
      for(const s of sides){
        p.rod([.492,.072,0],[.457,.061,.137*s],.028,ash)
        p.rod([.457,.061,.137*s],[.366,.065,.231*s],.034,ink,.013)
        p.rod([.366,.065,.231*s],[.095,.064,0],.006,steel)
      }
      p.rod([.155,.103,0],[.644,.103,0],.011,veteran?ember:steel)
    })
  })
}

function vanguard(root,veteran){
  const trim=veteran?red:0x8c7d6e,glow=veteran?ember:amber
  boots(root,graphite,0x44474a,khaki,true,'plates')
  body(root,ink,rubber,p=>{
    p.stack(-.183,0,0,[[.098,.154,.646,-.118],[.5,.226,.581,-.042],
      [.775,.244,.552]], [rubber,graphite],.039)
    for(const s of sides){
      p.rod([.181,.548,.19*s],[.189,.644,.126*s],.018,red)
      p.box(-.181,.694,s*.245,.154,.108,.129,steel)
      p.box(.138,.406,.219*s,.127,.177,.086,ink,.019)
    }
  },true)
  head(root,p=>{
    p.stack(0,0,0,[[.008,.256,.253],[.127,.404,.377],[.302,.421,.412],
      [.407,.317,.306,-.018]], [ash,steel,0xa2a5a6],.077)
    respirator(p,ash)
    for(const s of sides){
      p.rod([-.093,.26,.181*s],[-.048,.406,.173*s],.045,graphite,.024)
      wheels(p,-.024,.184,.196*s,.076,.04,graphite)
      for(let i=0;i<3;i++)p.rod([.22,.188+i*.031,s*.031],[.193,.211+i*.034,s*.151],.014,veteran?ember:ink)
      p.rod([.229,.299,s*.021],[.164,.344,.177*s],.027,ash,.017)
    }
  },.054,.811)
  for(const s of sides)arm(root,s,rubber,ink,[s>0?.272:.173,s>0?.598:.418],(p,x,y,z)=>{
    p.stack(-.051,0,z,[[.609,.182,.192,.053],[.745,.298,.26],[.887,.258,.183,-.081],
      [.952,.126,.085,-.156]], [graphite,trim,trim],.047)
    p.rod([.05,.698,z+.127*s],[-.13,.867,z+.103*s],.047,ink,.054)
    p.rod([.05,.71,z+.151*s],[-.105,.858,z+.138*s],.028,glow)
    p.box(.072,.535,z,.19,.203,.231,0x605e52,.043)
    p.box(.068,.565,z,.202,.035,.239,glow,.036)
    if(s>0)p.frame(x,y-.053,z,0,0,-.137,()=>{
      p.box(.042,-.031,0,.293,.214,.244,rubber,.029)
      for(const a of [-.049,.155])p.box(a,-.03,0,.032,.233,.25,steel,.019)
      p.hull([[.168,-.02,0,.157,.162],[.314,-.018,0,.174,.252],[.642,-.017,0,.009,.014]],
        [steel,veteran?red:graphite],.035)
      for(const k of sides)p.rod([.307,k*.119-.016,.057],[.634,-.017,.006],.019,chrome,.006)
    })
  },true)
}
function warMage(root){
  part(root,'chest',0,.594,0,p=>{
    p.stack(0,0,0,[[.09,.101,.103],[.337,.248,.267],[.639,.327,.366],[.853,.318,.382]],
      [ink,rubber,graphite],.051)
    for(const s of sides){
      p.stack(-.094,0,.092*s,[[0,.056,.043,.048,-.082*s],[.264,.174,.106,.009,.035*s],
        [.656,.281,.101,-.032,.121*s],[.784,.139,.072,-.008,.083*s]],[0x711320,0xaf2430,red],.019)
      p.rod([.136,.521,.157*s],[.178,.786,.142*s],.013,ember)
    }
    p.frame(.169,.677,0,-.55,0,0,()=>{
      p.box(0,0,0,.111,.357,.206,rubber,.018)
      p.box(.056,0,-.092,.015,.355,.027,ember)
      for(const y of [-.081,0,.081])p.box(.055,y,0,.031,.032,.141,steel)
    })
    collar(p,.761,.181,graphite)
  })
  head(root,p=>{
    p.stack(0,0,0,[[0,.194,.184,.031],[.169,.391,.377],[.322,.36,.338],[.443,.143,.195,-.039]],
      [graphite,0x5f4344,graphite],.079)
    p.gem(.181,.203,0,.129,.36,.295,ink,8)
    p.gem(.224,.203,0,.101,.308,.244,red,8)
    p.box(.274,.207,0,.022,.248,.033,ember)
    for(const s of sides)for(let i=0;i<4;i++)p.box(.265,.137+i*.042,.064*s,.012,.014,.073,0x751c21)
    p.rod([.061,.338,0],[-.049,.512,0],.046,steel,.007)
    for(const s of sides)wheels(p,-.022,.242,.179*s,.099,.071,ash)
  },.035,.849,-.57)
  arm(root,-1,graphite,ink,[.315,.649,.324],(p,x,y,z)=>{
    for(const i of [-1,0,1])p.rod([x+.021,y,z+i*.048],[x+.113,y+.081,z+i*.06],.022,steel,.007)
  })
  arm(root,1,graphite,ink,[.083,.624,.349],(p,x,y,z)=>{
    p.frame(x,y,z,0,0,-.364,()=>{
      p.rod([-.392,0,0],[.261,0,0],.023,ash)
      for(let i=0;i<3;i++)p.rod([.085+i*.075,0,0],[.108+i*.075,0,0],.067,steel)
      p.box(.301,0,0,.021,.311,.055,chrome)
      p.rod([.312,0,0],[.824,0,0],.064,steel,.003,4)
      p.rod([.372,0,.041],[.804,0,.003],.014,white,.002)
    })
  })
}
function aircraft(root,elite){
  const shell=elite?0xb73736:0xbcc1c4,band=elite?0x742322:0x80878c
  part(root,'chest',0,.679,0,p=>{
    p.stack(0,0,0,[[.322,.203,.187],[.396,.362,.353],[.506,.467,.409],
      [.543,.475,.404],[.741,.352,.289],[.817,.227,.233]], [ink,band,rubber,shell,graphite],.066)
    p.rod([.205,.531,0],[.13,.345,0],.023,steel)
    for(const s of sides){
      p.rod([0,.657,.122*s],[0,.677,.624*s],.048,ink)
      p.rod([0,.817,.065*s],[0,.723,.591*s],.021,graphite)
      p.rod([0,.66,.379*s],[0,.503,.461*s],.022,steel)
      p.rod([0,.503,.461*s],[0,.491,.561*s],.027,graphite)
      p.rod([-.165,.644,0],[-.075,.676,.547*s],.042,graphite)
      lens(p,.185,.472,.121*s,.028,ember)
      p.disc(0,.683,.574*s,.079,.146,graphite)
      p.disc(0,.753,.574*s,.068,.031,red)
      p.gem(.044,.692,.638*s,.094,.094,.096,ember)
    }
    p.box(.206,.619,0,.071,.106,.124,ink,.02)
    lens(p,.238,.619,0,.035,ember)
    p.rod([-.048,.776,0],[-.108,.99,0],.016,steel)
    p.gem(-.108,.99,0,.047,.072,.047,ember)
  })
  for(const s of sides)part(root,s>0?'rotorR':'rotorL',0,.809,.574*s,p=>{
    for(const k of sides){
      p.hull([[k<0?-.304:.006,.806,.574*s,.063,.022],[k<0?-.237:.237,.811,.574*s,.095,.03],
        [k<0?-.006:.304,.806,.574*s,.063,.022]],ink,0)
      p.box(k*.254,.813,.574*s,.033,.034,.091,shell)
    }
    p.disc(0,.822,.574*s,.061,.057,steel)
  })
}
function inspector(root){
  boots(root,ash,0x4d5053,steel,false,'strap')
  body(root,graphite,rubber,p=>{
    p.box(.134,.605,0,.121,.224,.312,steel,.027)
    p.box(.188,.559,0,.081,.184,.238,ink,.027)
    for(const s of sides){
      p.box(.12,.731,.164*s,.094,.05,.089,red)
      pipe(p,[[.188,.473,.064*s],[.244,.376,.11*s],[.239,.449,.167*s],[.209,.673,.136*s]],.022,graphite)
    }
    pack(p,graphite,ash)
  })
  head(root,p=>{
    face(p)
    eyes(p,graphite)
    respirator(p,honey)
    p.stack(-.008,0,0,[[.222,.472,.476],[.239,.49,.512],[.441,.477,.501,-.023],
      [.488,.353,.356,-.019]], [ink,rubber,graphite],.08)
    for(const s of sides)p.box(-.061,.18,.215*s,.259,.237,.091,graphite,.043)
    p.box(.243,.323,0,.027,.114,.042,chrome)
    p.box(.243,.372,0,.027,.036,.111,white)
  })
  arm(root,-1,ash,ink,[.167,.412])
  arm(root,1,ash,ink,[.216,.447],(p,x,y,z)=>{
    p.box(-.008,.663,z,.175,.133,.197,honey,.022)
    p.box(-.006,.709,z,.196,.042,.204,red,.021)
    p.frame(x,y,z,0,0,.621,()=>{
      p.box(.072,0,0,.045,.181,.049,ink)
      p.hull([[.074,0,0,.048,.069],[.446,.021,0,.039,.063],[.656,.097,0,.009,.013]],[chrome,white],.009)
      p.rod([.076,-.021,.027],[.44,.001,.021],.009,steel)
    })
  })
}
function hoodMage(root,veteran){
  const color=veteran?red:0xe99727,lit=veteran?ember:amber
  boots(root,graphite,rubber,color)
  body(root,graphite,rubber,p=>{
    p.stack(-.061,0,0,[[.091,.439,.591,-.067],[.254,.362,.483],[.481,.302,.381]],[graphite,0x48474c],.076)
    for(const s of sides){
      p.rod([.169,.387,.135*s],[.189,.118,.202*s],.025,ash,.016)
      p.box(-.074,.452,.207*s,.148,.163,.061,khaki,.023)
      p.box(-.074,.483,.244*s,.121,.043,.012,steel)
    }
    collar(p,.65,.206,khaki)
  })
  head(root,p=>{
    p.stack(-.017,0,0,[[.019,.348,.362],[.121,.451,.452,-.029],[.356,.483,.492,-.043],
      [.462,.356,.382,-.056],[.524,.166,.223,-.097]],[rubber,0x85796d,0xa39886,0xb1a38f],.09)
    p.hull([[-.391,.016,0,.049,.046],[-.279,.222,0,.275,.294],[-.111,.291,0,.417,.318]],0x938778,.047)
    p.hull([[.088,.219,0,.426,.373],[.266,.208,0,.439,.371],[.327,.181,0,.384,.286]],[0x918573,khaki],.097)
    p.gem(.276,.173,0,.159,.323,.376,ink,8)
    p.hull([[.105,.087,0,.351,.129],[.282,.08,0,.343,.142],[.361,.102,0,.22,.059]],graphite,.022)
    for(const s of sides){
      pipe(p,[[.048,.059,.206*s],[.067,.304,.253*s],[.112,.406,.164*s],[.087,.468,.055*s]],.029,color)
      p.rod([.313,.175,.087*s],[.351,.158,.025*s],.013,lit)
      wheels(p,.234,.224,.22*s,.018,.025,white)
    }
    p.rod([.088,.462,0],[.235,.39,0],.029,color)
  },.014,.689,-.31)
  for(const s of sides)arm(root,s,rubber,color,[s>0?.228:.306,s>0?.477:.591,.303],(p,x,y,z)=>{
    p.rod([x-.127,y-.018,z],[x-.077,y-.009,z],.092,red)
    for(let j=-1;j<=1;j++){
      const start=[x+.031,y+.037,z+j*.045]
      const knuckle=[x+.105,y+.072-j*.01,z+j*.063]
      p.rod(start,knuckle,.024,color,.022)
      p.rod(knuckle,[x+.144,y+.008,z+j*.049],.022,lit,.009)
    }
  })
}
function pursuer(root){
  boots(root,rubber,graphite,ink,true,'strap')
  body(root,ink,graphite,p=>{
    p.stack(-.084,0,0,[[.091,.417,.592,-.045],[.134,.422,.597,-.044],[.484,.337,.472]],
      [ink,0x303337],.049)
    for(const s of sides){
      p.box(-.217,.647,.149*s,.173,.454,.183,ink,.032)
      p.rod([-.24,.526,.161*s],[-.24,.858,.161*s],.076,graphite)
      p.rod([.161,.431,.121*s],[.147,.121,.212*s],.034,ink)
      p.rod([.131,.783,.154*s],[.207,.646,0],.037,ash)
      p.box(.11,.443,.212*s,.124,.153,.079,rubber,.012)
      pipe(p,[[-.226,.807,.16*s],[-.391,.921,.211*s],[-.392,1.098,.196*s],
        [-.277,1.247,.168*s],[-.052,1.223,.111*s]],.043,ink)
      p.rod([-.352,1.151,.186*s],[-.323,1.19,.177*s],.05,ash)
      pipe(p,[[-.258,.869,.172*s],[-.304,1.039,.228*s],[-.194,1.163,.212*s],
        [-.06,1.115,.177*s]],.031,graphite)
    }
    p.rod([.191,.651,0],[.19,.49,.137],.031,ink)
    p.box(.187,.538,0,.049,.099,.116,0x8a2524)
  },true)
  head(root,p=>{
    p.stack(0,0,0,[[.011,.232,.24,.062],[.138,.391,.385],[.318,.427,.45],
      [.442,.355,.359,-.064],[.501,.249,.272,-.047]],[rubber,graphite,ash,graphite],.091)
    p.hull([[.104,.224,0,.329,.311],[.204,.191,0,.317,.318],[.269,.16,0,.178,.216]],[ink,0x5d626c],.039)
    p.hull([[.098,.306,0,.396,.208],[.208,.26,0,.393,.251],[.269,.246,0,.312,.187]],
      [0x737780,0x858993],.036)
    p.rod([.011,.47,0],[.237,.35,0],.018,steel)
    for(const i of [-1,0,1]){
      const z=i*.091,x=.282-Math.abs(i)*.008
      p.rod([x,.204,z],[x-.006,.314,z],.037,ink,.035)
      p.rod([x+.033,.219,z],[x+.028,.303,z],.02,ember,.019)
      p.rod([x+.051,.254,z],[x+.045,.292,z],.008,'+#ffa478')
    }
    for(const s of sides){
      pipe(p,[[.091,.428,.133*s],[.206,.363,.158*s],[.275,.329,.138*s]],.014,chrome)
      p.rod([.26,.184,.133*s],[.204,.104,.102*s],.017,steel)
      wheels(p,.008,.163,.184*s,.088,.058,ink)
      wheels(p,.008,.163,.222*s,.056,.046,ash)
      pipe(p,[[.18,.123,.127*s],[.201,.026,.234*s],[.059,-.03,.309*s],[-.142,.06,.278*s],[-.23,.103,.148*s]],.029,ink)
    }
    lens(p,.194,.073,0,.083,ink,.074)
    lens(p,.258,.073,0,.051,ash,.029)
    pipe(p,[[.267,.067,0],[.322,-.023,0],[.344,-.322,0],[.294,-.4,0],[.165,-.344,0]],.028,graphite)
  },.017,.77,-.661)
  for(const s of sides)arm(root,s,graphite,ink,[s>0?.186:.148,.384,.335],(p,x,y,z)=>{
    p.stack(-.014,0,z,[[.629,.205,.19],[.713,.286,.227],[.812,.198,.201,-.069]], [ash,graphite],.025)
    p.box(-.024,.714,z+s*.109,.189,.045,.025,red)
    p.box(.028,.714,z+s*.126,.052,.032,.015,amber)
    p.rod([.003,.54,z],[x-.041,y+.026,z],.108,rubber,.085)
    if(s>0)p.frame(x,y,z,0,0,.213,()=>{
      p.box(-.112,0,0,.061,.178,.071,steel)
      p.hull([[-.863,-.078,0,.016,.018],[-.723,-.062,0,.051,.093],[-.345,-.025,0,.058,.098],
        [-.104,0,0,.061,.108]], [red,0x832125,red],.01)
      p.rod([-.113,-.048,.025],[-.861,-.081,.007],.012,ember,.003)
      p.rod([-.072,0,0],[.204,0,0],.026,khaki)
      p.gem(.223,0,0,.088,.067,.064,steel)
    })
  },true)
}

// COLUMBIA ----------------------------------------------------------------
function residue(root){
  // A broken porcelain lip, liquid nucleus and folded pointed shell.
  part(root,'chest',0,.556,0,p=>{
    p.frame(0,.555,0,0,0,.765,()=>{
      p.round(0,0,0,[[-.693,.009,.011],[-.348,.113,.101],[-.136,.179,.169,.008],
        [.097,.274,.242,-.021],[.171,.291,.28,-.049]],
        [0xe5bb96,0xffedce,white,0xecc9a8],7)
      for(let i=0;i<7;i++){
        const angle=i*pi*2/7,x=Math.cos(angle),z=Math.sin(angle)
        p.stack(x*.19-.04,.047,z*.19,[[0,.083,.091],[.105,.143,.117,.042*x,.034*z],
          [.156+.119*Math.cos(2.23*i),.029,.037,.076*x,.065*z]],i%2?0xffedd0:0xe6c2a4,.018)
      }
      p.rod([-.006,-.641,.009],[-.218,.119,.186],.007,white,.034)
    })
  })
  head(root,p=>{
    p.gem(0,0,0,.348,.369,.313,[0xc68c65,0xffe5c4,'+#fff0d9'],8)
    p.gem(-.031,.041,.089,.185,.221,.158,'+#fff3dd',6)
  },-.218,.781,0)
  part(root,'tail',-.233,.774,0,p=>{
    p.hull([[-.552,.942,0,.105,.143],[-.436,.968,0,.279,.291],[-.323,.853,.011,.282,.236],
      [-.262,.761,.013,.203,.119]], [0xd79b75,0xffdfbc,0xc68a68],.047)
    p.gem(-.438,.993,.069,.214,.221,.174,white,7)
    p.rod([-.488,.857,.047],[-.203,.588,.077],.079,0xe4b895,.017)
  })
}
function hair(p,color,light,pony=false){
  p.stack(-.047,0,0,[[.113,.249,.356,-.036],[.269,.419,.445],[.409,.425,.434,-.007],
    [.462,.264,.28,-.048]], [color,color,light],.082)
  for(let i=-2;i<=2;i++){
    const edge=Math.abs(i)*.024,z=i*.081
    p.hull([[-.266,.343-edge,z*.91,.068,.087],[-.036,.425-edge,z,.134,.134],
      [.119,.399-edge,z,.103,.124],[.206,.299-edge,z*.91,.028,.03]],
      [color,i%2?light:color,light],.023)
  }
  for(const s of sides)p.rod([.042,.25,.19*s],[.034,.11,.175*s],.041,color,.016)
  if(pony){
    wheels(p,-.231,.279,0,.054,.196,ink)
    for(let i=-1;i<=1;i++){
      p.rod([-.232,.293,i*.059],[-.422,.344+i*.04,i*.089],.066,color,.082,5)
      p.rod([-.422,.344+i*.04,i*.089],[-.626,.263+i*.108,i*.091],.083,light,.002,5)
    }
  }
}
function rhine(root){
  boots(root,0xb9b8af,0xdfded7,0x939294,false,'lace')
  body(root,0xc9c5b8,white,p=>{
    for(const s of sides){
      p.rod([.106,.724,.149*s],[.151,.536,.009],.037,0x998e7e)
      p.box(.131,.547,.105*s,.081,.039,.135,red)
      p.box(-.121,.572,.211*s,.115,.246,.062,clay,.026)
    }
    p.box(-.173,.48,0,.084,.162,.352,chrome,.016)
    p.box(.159,.662,.147,.034,.088,.094,white)
    for(const [a,b] of [[.069,.021],[.023,.071]])p.box(.18,.662,.147,.01,a,b,red)
  })
  head(root,p=>{
    face(p,0xe9cdb2)
    eyes(p,0x453934)
    hair(p,0x645347,0x8d7866,true)
    p.box(.127,.177,.173,.064,.013,.016,leather)
    p.rod([.134,.148,.178],[.111,.185,.188],.009,leather)
  },.049,.746,-.581)
  for(const s of sides)arm(root,s,clay,ink,[s>0?.112:.193,.451,.274],(p,x,y,z)=>{
    p.box(-.026,.687,z,.173,.156,.199,clay,.037)
    p.box(-.013,.687,z+.099*s,.099,.079,.026,0x98482f,.022)
    p.rod([-.014,.536,z],[x-.029,y,z],.086,0xa7a196,.076)
    for(let k=-1;k<=1;k++)p.gem(x+.037,y-.021,z+k*.044,.093,.089,.041,skin,5)
    if(s>0){
      p.box(x+.197,y+.039,z,.611,.054,.068,ink,.018)
      p.box(x+.176,y+.073,z,.49,.034,.105,steel)
      p.box(x+.218,y+.099,z,.288,.019,.081,ink)
    }
  })
}
function gang(root,job){
  const shooter=job===3,hood=job===9
  boots(root,shooter?0x363738:job===7?0x523637:0x493f39,hood?ink:0x4d443e,shooter?ash:rubber,false,hood?'strap':'')
  const jacket=shooter?rubber:0x846d5b
  body(root,ink,jacket,p=>{
    pack(p,hood?0x7b3030:graphite,red,.294)
    collar(p,.669,.194,shooter?khaki:hood?red:rubber)
    p.box(.16,.546,0,.025,.232,.027,ink)
    for(const s of sides){
      p.box(.132,.468,.141*s,.112,.136,.105,jacket,.013)
      p.box(.196,.487,.141*s,.015,.037,.061,hood?red:ink)
      if(hood)p.rod([.079,.697,.179*s],[.174,.454,.116*s],.036,graphite)
    }
    if(hood)p.box(-.263,.746,0,.106,.259,.303,red,.036)
    if(!shooter){
      p.rod([.185,.541,.1],[.189,.628,.172],.011,chrome)
      p.rod([.184,.628,.102],[.195,.542,.176],.011,chrome)
    }
  })
  head(root,p=>{
    if(shooter){
      p.stack(.017,0,0,[[.013,.25,.263],[.112,.394,.409],[.247,.432,.422]], [rubber,0x452426],.059)
      p.stack(-.019,0,0,[[.195,.491,.479],[.268,.502,.496],[.431,.357,.349,-.046]],
        [0x756348,0xc1aa73],.071)
      p.hull([[.143,.16,0,.445,.189],[.253,.149,0,.387,.178],[.279,.167,0,.332,.103]],
        [ink,0xdf6a23],.04)
      p.box(.277,.192,0,.015,.027,.312,amber)
      p.box(.069,.337,0,.241,.233,.062,rubber)
      for(const s of sides){
        wheels(p,-.089,.177,.222*s,.097,.062,ink)
        p.rod([-.122,.289,.161*s],[-.15,.441,.238*s],.069,steel,.008,5)
      }
    }else if(hood){
      p.stack(-.038,0,0,[[.02,.341,.442],[.285,.478,.496],[.429,.353,.382,-.024]],
        [graphite,0x8f7458],.064)
      p.hull([[.109,.182,0,.441,.384],[.207,.161,0,.379,.373],[.251,.157,0,.277,.271]], [blue,ink],.051)
      p.gem(.258,.102,0,.087,.168,.164,steel,5)
      for(const s of sides){
        p.rod([.225,.133,.071*s],[.256,.228,.112*s],.021,chrome,.011)
        p.rod([.247,.151,.03*s],[.251,.257,.045*s],.016,white,.012)
      }
    }else{
      face(p,0xe9b8ae)
      p.box(.158,.192,0,.144,.061,.359,ink,.013)
      p.stack(.046,0,0,[[.007,.336,.357],[.14,.408,.376,.026]],rubber,.071)
      p.stack(-.012,0,0,[[.19,.493,.488],[.298,.506,.482],[.42,.397,.376,-.048]],
        [0x87182a,0x9e1c2b],.073)
      p.box(.197,.199,0,.214,.04,.395,0x761322,.022)
      for(const k of sides)p.rod([.151,.265,k*.209],[-.023,.412,k*.201],.012,0x571122)
    }
    if(!shooter)for(const s of sides){
      const col=hood?0x88785d:0x871829
      p.stack(-.024,.325,.161*s,[[0,.166,.106],[.164,.024,.017,.044,.067*s]],col,.019)
      p.rod([.045,.357,.193*s],[.028,.451,.23*s],.022,hood?0x4c4035:0x5d1a21,.005)
    }
  })
  arm(root,-1,jacket,job===7?skin:ink,[job===7?.165:.351,job===7?.407:.508,.133],(p,x,y,z)=>{
    if(job===7){
      p.rod([x-.217,y-.064,z],[x+.276,y,z],.021,leather)
      p.hull([[x+.212,y-.074,z,.067,.236],[x+.296,y-.063,z,.098,.221],[x+.403,y-.091,z,.018,.219]],
        [ink,graphite],.018)
    }
  })
  arm(root,1,jacket,job===7?skin:ink,[.158,job===7?.412:.518,.271],(p,x,y,z)=>{
    p.box(-.007,.685,z,.193,.124,.174,shooter?white:hood?ash:red,.014)
    p.box(.016,.69,z+.084,.091,.059,.022,shooter?red:hood?ink:0x951b1a)
    if(job===7){
      p.rod([x-.49,y-.217,z],[x+.075,y+.024,z],.043,0xaa8078,.024)
    }else if(shooter){
      p.rod([.009,.557,z],[x-.029,y,z],.103,white,.083)
      p.frame(x,y,z,0,.092,-.127,()=>{
        p.hull([[-.23,.057,0,.077,.124],[.299,.052,0,.111,.129],[.69,.039,0,.081,.077]],
          [ink,graphite],.019)
        p.box(.16,.152,0,.164,.067,.064,rubber,.008)
        p.box(.407,.062,.054,.549,.028,.021,ember)
        p.box(.093,-.038,0,.084,.142,.094,red)
      })
    }else{
      p.frame(x,y,z,0,.143,-.248,()=>{
        p.rod([-.102,.07,0],[.594,.07,0],.052,ink,.041)
        p.rod([.09,.07,0],[.299,.07,0],.132,graphite,.132,9)
        for(let i=0;i<6;i++){
          const a=i*pi/3,b=.116*Math.sin(a),d=.116*Math.cos(a)
          p.rod([.105,.071+b,d],[.282,.071+b,d],.029,i%2?steel:leather)
        }
        p.rod([.493,.07,0],[.61,.07,0],.068,steel)
      })
    }
  })
}
function arcGuard(root,blade){
  boots(root,blade?0x967245:0x948468,blade?0x3e2a22:chrome,blade?leather:0xefe8de,false,blade?'lace':'plates')
  body(root,blade?0x897254:chrome,blade?0xa08b6a:khaki,p=>{
    if(blade){
      p.stack(-.18,0,0,[[.188,.148,.482,-.141],[.628,.148,.362]],[0x66513d],.036)
      for(const s of sides)for(let i=0;i<3;i++)lens(p,.158,.502+.075*i,.078*s,.015,ink,.015)
    }else{
      p.box(.144,.637,0,.094,.132,.23,white,.029)
      p.box(.195,.637,0,.019,.091,.119,ink)
      p.box(.211,.651,0,.013,.013,.071,white)
      p.box(.21,.627,0,.013,.061,.017,white)
    }
  })
  head(root,p=>{
    face(p)
    p.box(.183,.181,0,.106,.138,.386,ink,.026)
    if(blade){
      for(let i=0;i<3;i++)p.rod([-.167,.27,.077*i],[-.461,.15+i*.066,.087*i],.063,leather,.007)
      p.frame(0,.291,0,0,0,-.272,()=>{
        p.box(0,0,0,.439,.206,.421,steel,.045)
        for(let i=-2;i<=2;i++)p.box(.084,0,.081*i,.365,.226,.063,i%2?chrome:white,.014)
        p.box(.029,-.119,0,.472,.044,.411,ink,.013)
      })
    }else{
      p.stack(0,0,0,[[.202,.499,.481],[.272,.521,.486],[.421,.498,.461],[.457,.406,.399]],
        [white,steel,chrome],.053)
      p.box(.239,.254,0,.071,.082,.425,white,.017)
      p.box(.252,.21,0,.051,.023,.381,ink)
      p.box(.238,.344,.031,.04,.14,.041,white)
      p.gem(.167,.011,0,.092,.115,.111,ink,5)
    }
  },.041,.757,blade?-.39:-.64)
  arm(root,-1,blade?sand:chrome,blade?leather:rubber,[.222,.519])
  arm(root,1,blade?sand:white,blade?leather:ink,[.219,.58,.254],(p,x,y,z)=>{
    if(blade){
      p.frame(x,y,z,0,.089,-.106,()=>{
        p.rod([-.212,0,0],[.118,0,0],.03,ink)
        p.rod([.079,0,0],[.893,0,0],.047,'+#ffb74d',.035)
        p.rod([.103,.01,.029],[.893,.014,.022],.019,'+#fff3b0',.011)
        p.rod([.067,0,0],[.124,0,0],.061,steel)
      })
    }else{
      p.frame(x+.069,y-.104,z+.039,0,-.545,-.235,()=>{
        p.stack(0,0,0,[[-.414,.139,.376],[-.353,.152,.497],[.239,.174,.497],[.352,.151,.363]],
          [steel,chrome,white],.035)
        p.box(.072,.143,0,.036,.141,.46,ink,.012)
        p.box(.096,.143,0,.016,.062,.436,white)
        for(const s of sides)p.box(.073,-.121,.197*s,.022,.351,.033,white)
      })
    }
  })
}

function prototype(root){
  part(root,'chest',0,.198,0,p=>{
    p.stack(0,0,0,[[.136,.501,.496],[.198,.559,.523],[.256,.602,.542],[.757,.594,.541],
      [.783,.588,.532]],[ink,steel,white,graphite],.071)
    for(const s of sides){
      p.box(-.149,.482,s*.271,.044,.482,.015,steel)
      p.box(.294,.536,.214*s,.023,.419,.038,chrome)
      p.gem(.299,.309,s*.146,.031,.135,.121,0xaf321a,6)
      p.gem(.307,.274,s*.063,.021,.047,.038,0x812c15,5)
    }
  })
  head(root,p=>{
    p.stack(0,0,0,[[0,.607,.546],[.301,.599,.541],[.369,.528,.486]],
      [0xf4f1e9,white],.078)
    lens(p,.294,.174,0,.141,steel)
    lens(p,.33,.174,0,.112,ink)
    lens(p,.362,.174,0,.064,0xbc401b,.018)
    lens(p,.38,.174,0,.035,'+#ff5f19',.01)
    lens(p,.391,.175,0,.017,'+#ffeaa9',.008)
    p.box(-.138,.148,0,.107,.145,.545,chrome)
  },0,.778,-.397)
  for(const s of sides){
    part(root,s>0?'legR':'legL',0,.108,.213*s,p=>{
      p.box(0,.093,.213*s,.567,.169,.122,ink,.048)
      for(let i=-2;i<=2;i++){
        wheels(p,.102*i,.094,.262*s,.072,.074,steel)
        wheels(p,.102*i,.094,.305*s,.048,.026,chrome)
        wheels(p,.102*i,.094,.324*s,.022,.015,ash)
        p.box(.106*i,.016,.213*s,.074,.032,.131,rubber)
      }
    })
    part(root,s>0?'armR':'armL',0,.508,.261*s,p=>{
      wheels(p,.014,.504,.398*s,.107,.346,ink)
      for(let i=0;i<3;i++)wheels(p,.014,.504,(.339+i*.098)*s,.171-.029*i,.056,i?steel:chrome)
      p.gem(.014,.504,.626*s,.156,.157,.189,chrome,8)
    })
  }
}
function powerArmor(root,heavy){
  const shell=heavy?clay:0xa3987c
  boots(root,blue,steel,white,true,'plates')
  body(root,shell,blue,p=>{
    pack(p,graphite,shell,.444)
    p.box(.165,.672,0,.121,.159,.193,ink,.016)
    p.box(.229,.698,0,.036,.076,.143,white)
    p.box(.251,.698,0,.016,.048,.106,red)
    for(const s of sides){
      p.rod([.155,.493,0],[.203,.584,.181*s],.023,chrome)
      p.box(.164,.397,.137*s,.144,.177,.218,shell,.024)
      for(const k of [0,1])p.box(.224,.56+k*.055,.037*s,.018,.03,.031,khaki)
    }
  },true)
  head(root,p=>{
    p.stack(0,0,0,[[0,.341,.363],[.243,.366,.363],[.376,.321,.32,-.044]],
      [graphite,steel],.058)
    p.frame(.087,.211,0,0,0,-.282,()=>{
      p.box(0,0,0,.306,.327,.392,ash,.047)
      for(let i=-2;i<=2;i++)p.box(.048,.048,.074*i,.271,.321,.055,i%2?white:chrome,.011)
      p.box(.066,-.126,0,.268,.047,.392,ink)
      p.box(.187,-.117,0,.046,.023,.306,heavy?ember:amber)
      for(const s of sides)p.rod([.152,-.118,.137*s],[.114,-.216,.058*s],.033,steel)
    })
  },.061,.816,-.378)
  for(const s of sides){
    const high=s<0&&!heavy
    arm(root,s,shell,graphite,high?[.285,.894,.318]:[.098,.329,.341],(p,x,y,z)=>{
      p.box(-.016,.718,z,.287,.239,.234,chrome,.044)
      p.box(-.015,.747,z,.291,.093,.243,blue,.033)
      p.box(-.007,.578,z,.212,.104,.216,shell,.022)
      if(high){
        p.box(.122,1.008,z,.976,.185,.208,white,.017)
        p.box(.592,1.008,z,.047,.168,.184,graphite)
        for(const b of sides)for(const j of sides)p.box(.621,1.008+b*.044,z+j*.047,.018,.069,.071,ink)
        p.box(-.278,1.008,z,.064,.204,.213,steel)
        p.rod([.15,.687,z],[.282,.861,z],.08,chrome)
      }else{
        p.stack(.079,0,z,[[.316,.187,.196],[.353,.229,.214],[.541,.248,.232,-.051],[.569,.196,.21,-.058]],
          [ink,heavy?white:chrome,ash],.019)
        for(const k of sides)p.rod([.061+.103*k,.447,z+.115*s],[.043-.073*k,.541,z+.116*s],.01,steel)
        p.rod([-.033,.343,z+.109*s],[.141,.454,z+.113*s],.009,steel)
        for(let i=-1;i<=1;i++)p.box(x+.076,y-.028,z+i*.054,.102,.089,.043,chrome,.011)
      }
    },true)
  }
}
function chain(p,origin,count,color,step=.078){
  for(let i=0;i<count;i++){
    const point=origin(i*step)
    p.frame(...point,i%2?.82:.03,0,0,()=>{
      for(const s of sides){
        p.box(0,.032*s,0,.094,.016,.019,color)
        p.box(.047*s,0,0,.016,.076,.019,color)
      }
    })
  }
}
function axeman(root){
  boots(root,0x5f554a,0x4a3934,0x83776b,true,'strap')
  body(root,rubber,0x33393a,p=>{
    for(let i=-1;i<=1;i++){
      p.box(.199,.542,.145*i,.091,.168,.122,0x2d3437,.019)
      p.box(.242,.583,.145*i,.019,.058,.117,0x4b5051)
      p.box(.259,.557,.145*i,.019,.049,.032,ink)
    }
    p.box(0,.363,0,.398,.027,.494,red,.03)
    chain(p,t=>[.226,.701-.105*Math.sin(t*6.72),.219-t],7,red)
    for(const s of sides)p.rod([.221,.696,.188*s],[.114,.814,.225*s],.021,red)
  },true)
  head(root,p=>{
    p.stack(0,0,0,[[0,.333,.352],[.204,.431,.46],[.341,.371,.395,-.011]],[graphite,ink],.083)
    for(const s of sides){
      lens(p,.173,.158,.089*s,.099,steel,.069)
      lens(p,.24,.158,.089*s,.068,0xe38624)
      lens(p,.24,.181,.063*s,.024,amber,.042)
      lens(p,.117,.309,.094*s,.059,chrome,.046)
      lens(p,.162,.309,.094*s,.043,s>0?'+#ff3755':'+#6666ff')
      wheels(p,-.013,.179,.221*s,.083,.071,ink)
    }
    p.stack(.101,0,0,[[.025,.213,.188],[.137,.281,.231]],0x424444,.043)
    for(let i=-1;i<=1;i++)p.box(.227,.072,i*.047,.036,.086,.016,ink)
  },.057,.736,-.687)
  arm(root,-1,sand,ink,[.218,.722,.334],(p,x,y,z)=>{
    p.rod([x+.342,y-.246,z],[x-.375,y+.299,z],.033,ink)
    p.frame(x-.117,y+.146,z,0,0,-.409,()=>{
      p.box(.031,.074,0,.426,.135,.148,red,.036)
      p.box(.036,.069,0,.482,.117,.082,graphite,.044)
      p.box(-.142,.157,0,.636,.131,.114,steel,.032)
      p.box(-.162,.129,0,.573,.058,.128,0x902825)
      for(let i=-3;i<=3;i++)p.gem(-.145+i*.073,.224,0,.083,.06,.101,chrome,4)
    })
  },true)
  arm(root,1,sand,ink,[.062,.369,.336],(p,x,y,z)=>{
    p.box(-.027,.713,z,.242,.14,.222,rubber,.043)
    p.box(.022,.469,z,.213,.168,.222,graphite,.047)
    p.box(.036,.406,z,.213,.031,.226,red,.046)
  },true)
}
function prisoner(root,heavy){
  const cloth=heavy?0xee8329:0xc8b8a8,wrap=heavy?0xf2d2ae:white
  boots(root,cloth,heavy?0x352f2d:white,heavy?0x5c4238:chrome,true,'strap')
  body(root,cloth,skin,p=>{
    p.box(.171,.635,0,.108,.205,.417,white,.039)
    p.box(.201,.661,0,.067,.112,.407,0xe8e5e2,.034)
    for(const s of sides){
      p.box(-.01,.703,.209*s,.262,.174,.112,cloth,.037)
      p.rod([-.082,.752,.214*s],[.138,.596,.208*s],.034,ink)
      p.box(.102,.39,.152*s,.196,.155,.194,cloth,.031)
      if(heavy)for(let i=0;i<3;i++)p.box(.115,.361+i*.037,.249*s,.113,.019,.015,white)
    }
    if(heavy){
      p.gem(-.369,.176,0,.356,.391,.396,0x2c2a2c,6)
      p.gem(-.347,.141,-.261,.263,.281,.268,ink,6)
    }
  },true)
  head(root,p=>{
    face(p,0xedd4b9)
    hair(p,0x735d49,0x938069,true)
    if(heavy){
      eyes(p,leather)
      for(const s of sides)p.rod([.167,.191,.144*s],[.17,.099,.132*s],.01,leather)
      p.gem(.173,.012,0,.108,.121,.158,0x725644,5)
      p.rod([.183,.245,.182],[.165,.117,.172],.009,leather)
    }else{
      p.stack(.035,0,0,[[.102,.384,.409],[.193,.416,.422],[.254,.418,.437]],[chrome,white],.059)
      p.box(.247,.192,0,.012,.016,.299,steel)
      for(const s of sides){
        p.rod([.03,.189,.213*s],[.117,.092,.199*s],.022,white)
        p.rod([.106,.188,.215*s],[.03,.115,.217*s],.02,chrome)
      }
    }
  },.119,.675,-.403)
  for(const s of sides)arm(root,s,skin,wrap,[s>0?.262:.363,s>0?.454:.691,.339],(p,x,y,z)=>{
    p.gem(.008,.687,z,.287,.264,.245,cloth)
    const d=s>0?0:.221
    p.rod([.093,.523+d*.72,z],[x-.042,y,z],.115,wrap,.129,8)
    p.gem(x,y,z,heavy?.29:.241,.263,.237,wrap)
    for(let i=-1;i<=1;i++)p.rod([x-.035,y+.02*i,z+.106*s],[x+.068,y+.051*i,z+.096*s],.009,heavy?leather:steel)
    p.rod([x-.131,y+.014,z],[x-.089,y,z],.151,heavy?ink:steel)
    if(s>0)chain(p,t=>[x-.122-t*.895,y-.069-Math.sin(t*2.8)*.281,z-.137*t],heavy?7:9,ink)
    else chain(p,t=>[x-.111-t*.19,y-.092-t*.875,z],3,ink,.067)
  },true)
}
function cliff(root){
  boots(root,0x33373c,rubber,ink)
  body(root,ink,graphite,p=>{
    for(const s of sides){
      p.stack(-.123,0,.128*s,[[.086,.169,.17,-.17,.099*s],[.434,.245,.135,-.057,.026*s],
        [.735,.163,.107]],[0x242932,ink],.038)
      p.rod([.143,.707,.149*s],[.155,.404,.091*s],.026,ink)
      p.rod([.115,.727,.114*s],[.169,.599,0],.019,steel)
      p.box(.176,.501,.111*s,.029,.053,.052,chrome)
      for(let i=-1;i<=1;i++){
        const z=s*(.682-Math.abs(i)*.116)
        const x=-.567+(i===0?0:.108),y=.623+i*.37
        p.rod([-.146,.639+i*.072,.126*s],[x*.604,.636+i*.19,z*.613],.025,chrome,.051,4)
        p.rod([x*.604,.636+i*.19,z*.613],[x,y,z],.061,'+#d2e5ef',.004,4)
      }
    }
    p.box(.17,.661,0,.033,.149,.048,ink)
    p.box(.166,.658,.118,.032,.065,.018,amber)
  })
  head(root,p=>{
    face(p,0xd7c3b8)
    eyes(p,0x726967)
    p.stack(-.048,0,0,[[.043,.259,.366,-.021],[.27,.396,.433],[.334,.362,.424]],
      [steel,chrome],.055)
    p.round(0,.242,0,[[0,.355,.336],[.031,.369,.351],[.058,.212,.208],[.166,.206,.191],
      [.229,.146,.151,-.021]],[rubber,ash,ink,graphite],12)
    p.disc(0,.318,0,.219,.042,0x504f50,10)
    p.box(.217,.319,.029,.017,.039,.074,honey)
    for(const s of sides){
      lens(p,.204,.163,.086*s,.064,ash,.017)
      lens(p,.222,.163,.086*s,.051,0x50606e,.016)
      p.rod([.24,.153,s*.068],[.239,.192,s*.094],.007,white)
    }
    p.box(.23,.169,0,.021,.021,.083,ink)
    for(let i=0;i<12;i++){
      const a=i*pi/6,b=a+pi/6
      p.rod([.182*Math.cos(a),.563,.182*Math.sin(a)],[.182*Math.cos(b),.563,.182*Math.sin(b)],
        .014,'+#f2efe4',.014,4)
    }
  },.03,.74,-.623)
  arm(root,-1,rubber,ink,[.155,.441,.182])
  arm(root,1,graphite,ink,[.134,.413],(p,x,y,z)=>{
    p.box(-.011,.682,z,.148,.104,.18,ash,.03)
    for(const j of [0,1,2])p.box(-.004,.647+j*.029,z+.093,.081,.013,.008,white)
    p.frame(x,y,z,0,0,-1.046,()=>{
      p.box(.142,.049,0,.267,.068,.083,ink,.012)
      p.box(.213,.079,0,.197,.035,.066,steel)
      p.box(.101,.052,0,.036,.086,.091,honey)
    })
  })
}

export function industrial(root,spec,c){
  const i=spec.kind==='summon'?1:Number(spec.id.slice(-2))
  if(spec.faction==='ursus'){
    switch(i){
      case 1:return beast(root)
      case 2:return commando(root,false)
      case 3:return trooper(root,false)
      case 4:return vanguard(root,false)
      case 5:return warMage(root)
      case 6:case 13:return aircraft(root,i===6)
      case 7:return inspector(root)
      case 8:return hoodMage(root,false)
      case 12:return pursuer(root)
    }
  }else{
    switch(i){
      case 1:return residue(root)
      case 2:return rhine(root)
      case 3:case 7:case 9:return gang(root,i)
      case 4:case 13:return arcGuard(root,i===13)
      case 5:return prototype(root)
      case 6:case 10:return powerArmor(root,i===6)
      case 8:return axeman(root)
      case 11:case 12:return prisoner(root,i===12)
      case 14:return cliff(root)
    }
  }
}
