import {Part,sides,pi} from './mesh.js'

// +X is forward. Draw in rest coordinates and pivot each solid at its joint.
const ink=0x11121e,coal=0x272835,slate=0x484957,iron=0x818292,silver=0xc6c8cf,snow=0xf5f1e9
const ox=0x780f1a,red=0xc82220,scarlet=0xff3926,hot='+#ff3c13'
const side=s=>s>0?'R':'L'
function joint(root,name,x,y,z,draw){
  const p=new Part(root)
  p.frame(-x,-y,-z,0,0,0,()=>draw(p))
  return p.finish(name,x,y,z)
}
function tube(p,points,radii,colors,n=6){
  for(let i=1;i<points.length;i++)p.rod(points[i-1],points[i],radii[i-1],
    Array.isArray(colors)?colors[i-1]:colors,radii[i],n)
}
// A bent, two-sided lamina. The spine and both edges are independent so the
// underside, fold and rim read as separate planes at the board camera angle.
function blade(p,sections,colors){
  for(let i=1;i<sections.length;i++){
    const [a,m,b]=sections[i-1],[c,n,d]=sections[i]
    for(const [u,v,w,col] of [[a,c,m,colors[0]],[m,c,n,colors[0]],[m,n,b,colors[1]],[b,n,d,colors[1]]]){
      p.tri(u,v,w,col)
      p.tri(w,v,u,col)
    }
  }
}
// Elliptical cross sections along the fore/aft axis.
function shell(p,rows,color,n=10){
  p.loft(rows.map(([x,y,z,w,h])=>Array.from({length:n},(_,i)=>{
    const a=(i+.5)*2*pi/n
    return [x,y+Math.sin(a)*h,z+Math.cos(a)*w]
  })),color)
}
function hound(root){
  joint(root,'body',0,.42,0,p=>{
    p.hull([[-.57,.48,0,.2,.19],[-.39,.49,0,.4,.42],[-.15,.46,0,.34,.36],
      [.16,.47,0,.41,.46],[.35,.54,0,.34,.37],[.45,.63,0,.28,.27]],[coal,slate,coal,ink,coal],.075)
    for(const x of [-.27,.125]){
      p.hull([[x-.035,.49,0,.426,.462],[x+.035,.49,0,.426,.462]],ink,.084)
      for(const s of sides){
        p.box(x,.51,.216*s,.077,.086,.019,iron,.009)
        p.box(x,.51,.23*s,.046,.036,.012,snow)
        p.rod([x,.627,.173*s],[-.065,.719,.066*s],.031,iron,.021)
      }
    }
    for(const s of sides){
      const z=.202*s
      for(let k=0;k<3;k++)p.rod([.06-k*.099,.58,z],[.11-k*.102,.47,z],.018,slate,.008)
      p.rod([.28,.603,.14*s],[.421,.459,.124*s],.038,silver,.02)
    }
    p.box(-.07,.708,0,.272,.073,.232,ink,.03)
    p.disc(-.07,.789,0,.061,.13,slate)
    p.disc(-.07,.833,0,.09,.026,ink)
  })
  joint(root,'scanner',-.067,.833,0,p=>{
    p.frame(-.052,.935,0,0,-.443,-.12,()=>{
      p.box(-.052,0,0,.191,.23,.249,coal,.041)
      for(let i=-1;i<=1;i++)p.box(-.088+i*.042,0,0,.017,.149,.261,iron)
      for(const s of sides)p.frame(.07,0,s*.085,0,-s*.49,0,()=>{
        p.box(0,0,0,.179,.219,.165,ink,.024)
        p.box(.083,0,0,.029,.169,.136,slate,.009)
        p.box(.1,0,0,.016,.125,.102,'+#bcff13')
        p.box(.11,.028,0,.009,.047,.065,'+#f1ff91')
        p.box(.044,.112,0,.19,.028,.185,coal,.01)
      })
    })
  })
  for(const s of sides)for(const front of [true,false]){
    const x=(front?.245:-.395)+s*(front?.055:-.055),z=.146*s,k=x+(front?-.04:.084)
    joint(root,(front?'arm':'leg')+side(s),x,.47,z,p=>{
      p.gem(x,.423,z,.254,.34,.194,coal)
      p.rod([x-.052,.468,z*1.49],[x+.071,.429,z*1.49],.049,slate,.022)
      tube(p,[[x,.41,z],[k,.244,z],[x-.018,.139,z],[x+.022,.061,z]],
        [.1,.08,.059,.05],[coal,silver,snow])
      p.stack(x+.045,0,z,[[0,.206,.127],[.049,.21,.14],[.091,.103,.103,-.034]],[iron,snow],.024)
    })
  }
  joint(root,'tail',-.46,.542,0,p=>{
    tube(p,[[-.48,.54,0],[-.68,.42,0],[-.81,.255,0],[-.947,.204,0]],[.07,.126,.092,.002],[coal,slate,iron])
    p.rod([-.68,.425,0],[-.965,.305,0],.084,coal,.001)
    for(const s of sides)p.rod([-.682,.401,.037*s],[-.91,.167,.098*s],.081,coal,.003)
  })
  joint(root,'head',.351,.623,0,p=>{
    shell(p,[[.29,.609,0,.14,.139],[.475,.682,0,.209,.208],[.608,.653,0,.17,.146],[.808,.556,0,.081,.062],[.877,.526,0,.068,.05]],[ink,coal,ink,coal])
    p.hull([[.471,.817,0,.292,.063],[.576,.797,0,.246,.128],[.683,.716,0,.154,.141],
      [.769,.644,0,.091,.095],[.987,.507,0,.019,.021]],[iron,snow,silver,snow],.023)
    p.gem(.86,.529,0,.104,.085,.142,ink)
    for(const s of sides){
      const z=.119*s
      p.stack(.439,.752,z,[[0,.193,.149],[.116,.129,.095,.028,.048*s],[.265,.015,.017,.083,.07*s]],ink,.026)
      p.rod([.48,.8,s*.195],[.514,.974,s*.194],.045,slate,.003)
      p.rod([.35,.758,s*.155],[.445,.728,s*.212],.021,silver,.018)
      const pt=(x,y,v)=>[x,y,v*s]
      // Cut the eye into a dark socket running between the two mask plates.
      blade(p,[[pt(.46,.789,.188),pt(.453,.753,.216),pt(.429,.722,.206)],
        [pt(.556,.818,.158),pt(.569,.763,.225),pt(.545,.728,.213)],
        [pt(.738,.666,.088),pt(.651,.698,.196),pt(.64,.686,.201)]],[snow,silver])
      p.rod(pt(.54,.716,.202),pt(.653,.615,.179),.056,ink,.042)
      p.rod(pt(.561,.715,.242),pt(.64,.621,.21),.02,hot,.009)
      p.rod(pt(.468,.67,.206),pt(.621,.552,.159),.044,silver,.025)
      p.rod(pt(.636,.683,.163),pt(.816,.532,.082),.042,snow,.023)
      for(let i=0;i<4;i++){
        const x=.625+.056*i
        p.rod(pt(x,.563-.018*i,.113-.012*i),pt(x+.019,.486-.016*i,.106-.012*i),.027,snow,0,4)
      }
    }
  })
  joint(root,'jaw',.52,.566,0,p=>{
    p.hull([[.498,.556,0,.214,.139],[.612,.482,0,.201,.099],[.802,.412,0,.113,.067],[.845,.428,0,.075,.061]],[ink,coal,silver],.018)
    p.rod([.57,.522,0],[.801,.446,0],.058,ox,.024)
    for(const s of sides)for(let i=0;i<3;i++)
      p.rod([.679+i*.06,.48-i*.014,.065*s],[.673+i*.06,.53-i*.014,.066*s],.017,snow,0,4)
  })
}

function boots(root,heavy){
  for(const s of sides){
    const z=s*(heavy?.16:.117),x=-s*.102,w=heavy?.235:.156
    joint(root,'leg'+side(s),0,.45,z,p=>{
      tube(p,[[0,.468,z],[x,.262,z],[x,.081,z]],[w*.55,w*.569,w*.453],heavy?[coal,slate]:[ox,ink],8)
      p.stack(x,0,z,[[0,w*1.57,w,.047],[.066,w*1.55,w,.053],[.147,w,w*.94]], [ink,coal],.032)
      p.box(x+.088,.244,z,.094,.148,w*.93,heavy?coal:red,.026)
      if(heavy){
        p.box(x+.14,.25,z,.014,.063,.018,iron)
        p.box(x+.14,.25,z,.014,.018,.068,iron)
      }else p.rod([x-.074,.098,z],[x-.127,.225,z],.046,silver,.001)
    })
  }
}
function crusher(root){
  boots(root,true)
  joint(root,'chest',0,.4,0,p=>{
    p.stack(0,0,0,[[.348,.52,.659],[.538,.44,.56],[.806,.558,.681],[.943,.476,.53]],[slate,coal,slate],.087)
    p.box(0,.551,0,.489,.077,.64,ink,.04)
    p.round(0,.856,0,[[0,.363,.42],[.086,.369,.42],[.142,.32,.337]],[iron,snow],10)
    // A pointed breastplate with inset cross and layered rolled edge.
    for(const [x,w,c] of [[.267,.603,ink],[.303,.555,iron],[.327,.486,silver]]){
      p.stack(x,0,0,[[.328,.06,.1,.013],[.572,.121,w,.047],[.794,.118,w*.81],[.858,.092,w*.535,-.037]],c,.026)
    }
    p.box(.444,.601,0,.023,.364,.056,coal)
    p.box(.446,.686,0,.024,.054,.223,coal)
    p.stack(.416,.342,0,[[0,.03,.062],[.124,.068,.242],[.146,.057,.207]],ink,.014)
    p.stack(.444,.364,0,[[0,.028,.034],[.099,.047,.179]],iron,.01)
    for(const s of sides){
      tube(p,[[.39,.809,s*.132],[.421,.742,s*.214],[.438,.598,s*.256],[.413,.357,s*.047]],[.018,.023,.019,.012],[snow,slate,iron])
      p.box(.05,.5,.322*s,.201,.147,.053,slate,.025)
      p.box(.052,.526,.358*s,.146,.036,.016,iron)
      for(let i=0;i<3;i++)p.gem(.395,.743-i*.053,(.16+.019*i)*s,.04,.032,.031,ink)
      p.rod([-.219,.89,.276*s],[.184,.859,.282*s],.095,silver,.087,8)
    }
    for(const s of sides)p.rod([.38,.696,.19*s],[.386,.585,.23*s],.012,hot)
  })
  joint(root,'head',0,.947,0,p=>{
    p.round(0,.91,0,[[0,.238],[.178,.283],[.248,.291],[.357,.207],[.394,.121]],[ink,coal,slate,iron],10)
    p.disc(0,1.151,0,.319,.038,ink,12)
    p.disc(0,1.181,0,.294,.019,iron,12)
    p.box(.267,1.017,0,.051,.1,.081,slate,.015)
    p.box(.223,1.047,0,.11,.164,.335,ink,.03)
    for(const s of sides){
      p.rod([.286,1.015,.064*s],[.291,1.112,.116*s],.024,hot,.015)
      p.rod([.168,1.061,.215*s],[.25,1.121,.169*s],.028,iron,.012)
      for(let j=0;j<3;j++)p.rod([.257,1.19,.064*s],[.15-.047*j,1.265+.012*j,.105*s],.012,iron,.005)
      p.box(.111,1.05,.232*s,.127,.159,.061,slate,.025)
    }
  })
  for(const s of sides)joint(root,'arm'+side(s),0,.829,s*.371,p=>{
    const z=.388*s
    if(s>0){
      tube(p,[[0,.834,z],[.079,.621,.427],[.294,.816,.442]],[.149,.124,.109],[coal,silver],8)
      p.rod([.07,.62,.428],[.13,.68,.433],.141,scarlet,.136,8)
      p.rod([.188,.734,.441],[.218,.767,.442],.126,slate,.132,8)
    }else{
      p.rod([0,.819,z],[.12,.535,z],.144,coal,.127,8)
      p.box(.099,.603,z,.285,.152,.263,iron,.036)
      p.box(.078,.686,z,.29,.052,.269,scarlet,.036)
      p.gem(.135,.489,z,.24,.19,.216,slate)
      for(let i=0;i<4;i++)p.box(.196,.471,z-.086+i*.057,.148,.124,.047,iron,.013)
    }
    p.rod([0,.872,z],[0,.872,.524*s],.204,ink,.194,12)
    p.rod([0,.872,.526*s],[0,.872,.543*s],.165,iron,.166,12)
    p.rod([0,.872,.545*s],[0,.872,.556*s],.147,slate,.146,12)
    for(const d of sides)p.rod([-.064,.872-.078*d,.56*s],[.07,.872+.084*d,.56*s],.014,silver,.009)
    for(let i=0;i<4;i++)p.gem(.12*Math.cos(i*pi/2),.872+.12*Math.sin(i*pi/2),.556*s,.029,.029,.026,silver)
  })
  // The gloved hand is part of the hammer joint, so the grip stays closed.
  joint(root,'hammer',.284,.854,.442,p=>{
    const tip=[.626,.711,.442],head=[-.398,1.152,.442]
    p.rod(tip,head,.049,ink,.068,8)
    p.rod([.604,.735,.465],[-.37,1.15,.477],.025,iron)
    p.gem(.284,.84,.439,.212,.193,.221,slate)
    for(let i=0;i<4;i++)p.frame(.198+i*.056,.913-.023*i,.463,0,0,-.41,()=>{
      p.box(0,0,0,.051,.1,.155,silver,.017)
      p.box(0,-.048,.077,.046,.08,.027,iron,.008)
    })
    p.frame(...head,0,0,-.405,()=>{
      p.box(0,0,0,.32,.631,.349,ink,.041)
      p.box(0,0,0,.331,.501,.354,slate,.029)
      for(const s of sides){
        p.box(0,.268*s,0,.366,.091,.381,iron,.025)
        p.box(0,.325*s,0,.315,.042,.316,silver,.018)
        p.box(.174*s,0,0,.029,.378,.259,ink,.01)
        p.box(0,0,.181*s,.266,.443,.017,silver)
        for(let i=0;i<2;i++)p.rod([-.127,-.206+i*.213,.193*s],[.123,-.055+i*.213,.193*s],.058,iron,.009,5)
      }
    })
  })
  joint(root,'tether',.625,.713,.442,p=>{
    // Alternating open links taper off into the faceted counterweight.
    for(let i=0;i<7;i++)p.frame(.625+.023*Math.sin(i*.7),.67-i*.081,.442,0,i*pi*.5,0,()=>{
      for(const s of sides){
        p.rod([s*.028,-.044,0],[s*.028,.044,0],.013,iron,.013,5)
        p.rod([-.036,s*.044,0],[.036,s*.044,0],.013,silver,.013,5)
      }
    })
    p.gem(.535,.101,.442,.212,.196,.205,coal)
    p.rod([.477,.046,.429],[.611,.163,.462],.069,slate,.073,8)
  })
}

function drill(root){
  joint(root,'body',0,.313,0,p=>{
    shell(p,[[-.696,.267,0,.069,.11],[-.462,.33,0,.292,.241],[-.132,.339,0,.39,.283],
      [.328,.28,0,.326,.223],[.605,.228,0,.192,.156]],[iron,slate,coal,slate],12)
    // Overlapping half-cuirasses are cut away above each foreclaw.
    for(let i=0;i<6;i++){
      const x=-.56+i*.185,y=.313+.049*Math.sin(.79*i)-.009*i
      const r=.281+.119*Math.sin(i*.595),h=r*.783
      shell(p,[[x-.157,y,0,.73*r,h*.81],[x-.092,y+.014,0,r,h*1.08],
        [x-.059,y+.025,0,r*1.01,h*1.1],[x+.123,y,0,.96*r,h*.951]],[slate,iron,i%2?0xb6bcc4:0xa4a9b6],12)
      for(const s of sides){
        const z=r*s
        p.rod([x-.056,y+.019,z*.976],[x+.109,y-.059,z*.93],.014,slate,.011)
        p.gem(x-.025,y+.075,z*.948,.047,.043,.04,iron)
        if(i>=2)p.rod([x+.008,y+.018,z*.969],[x+.135,y-.078,z*.952],.038,red,.009)
      }
    }
    for(const s of sides){
      const z=s*.209
      tube(p,[[-.446,.456,z],[-.62,.22,z*1.24],[-.79,.169,z],[-.914,.241,z*.84]],[.094,.083,.056,.001],[ink,coal,silver])
      tube(p,[[-.171,.642,.1*s],[-.289,.512,.33*s],[-.389,.268,.373*s],[-.506,.151,.298*s]],[.034,.037,.029,.023],ink)
      p.rod([-.281,.53,.328*s],[-.303,.482,.36*s],.046,iron)
    }
  })
  joint(root,'crest',-.113,.574,0,p=>{
    p.stack(-.046,.556,0,[[0,.637,.232],[.115,.512,.202,.031],[.199,.325,.147,-.026],
      [.314,.261,.112,-.09],[.408,.218,.069,-.183],[.478,.067,.022,-.326]],[ox,red,0xb90715,red,scarlet],.028)
    for(const s of sides){
      tube(p,[[-.338,1.013,.026*s],[-.185,.862,.069*s],[-.112,.662,.103*s],[.21,.614,.096*s]],
        [.006,.017,.023,.004],[scarlet,ox,red])
      p.rod([-.229,.63,.088*s],[.226,.664,.074*s],.058,red,.012)
    }
    p.rod([.297,.484,0],[.321,.728,0],.092,ox,.001)
  })
  for(const s of sides)for(const f of sides){
    const x=f*.29,z=.309*s
    joint(root,(f===1?'arm':'leg')+side(s),x,.358,z,p=>{
      tube(p,[[x,.339,z],[x-.093,.19,z*1.32],[x+.073,.091,z*1.27]],[.137,.108,.083],[ox,red])
      p.rod([x-.101,.157,z*1.35],[x+.049,.109,z*1.27],.089,f===1?iron:ox,.094)
      p.rod([x-.067,.198,z*1.33],[x-.167,.29,z*1.52],.076,scarlet,.004)
      for(let i=-1;i<=1;i++){
        const a=x+.067-Math.abs(i)*.011,b=z*1.34+i*.062
        tube(p,[[a,.102,b],[a+.082,.06,b],[a+(f===1?.197:.137),.012,b+.017*i]],[.051,.04,.001],[silver,f===1?snow:iron])
      }
    })
  }
  joint(root,'head',.412,.295,0,p=>{
    shell(p,[[.36,.29,0,.234,.164],[.509,.31,0,.28,.194],[.755,.216,0,.174,.117],[.892,.12,0,.054,.061]],[iron,silver,ink])
    for(let i=0;i<3;i++){
      const x=.463+.104*i
      p.hull([[x,.427-.047*i,0,.311-.046*i,.108],[x+.059,.427-.046*i,0,.293-.044*i,.144],
        [x+.133,.357-.048*i,0,.196-.029*i,.091]],[slate,silver],.032)
    }
    for(const s of sides){
      p.rod([.53,.36,.225*s],[.713,.195,.158*s],.093,silver,.043)
      p.rod([.588,.282,.239*s],[.787,.183,.148*s],.043,ink,.019)
      p.rod([.626,.274,.252*s],[.723,.22,.206*s],.019,hot,.006)
      p.rod([.479,.239,.223*s],[.629,.132,.287*s],.066,ink,.006)
      p.rod([.64,.182,.157*s],[.824,.064,.186*s],.066,ink,0)
    }
    tube(p,[[.645,.304,0],[.797,.217,0],[.86,.35,0],[.806,.494,0]],[.114,.094,.049,.001],[ox,red,scarlet])
  })
}
function wasp(root){
  boots(root,false)
  joint(root,'chest',0,.373,0,p=>{
    p.stack(0,0,0,[[.301,.314,.364],[.523,.287,.294],[.764,.36,.441],[.836,.242,.32]],[red,ink,coal],.045)
    p.box(.152,.575,0,.056,.32,.135,red,.018)
    for(const s of sides){
      p.rod([.114,.814,.163*s],[.173,.69,0],.034,snow,.008)
      p.box(-.133,.696,.167*s,.14,.312,.108,slate,.032)
      p.rod([-.071,.814,.199*s],[.156,.699,.065*s],.03,iron,.018)
      p.rod([.156,.699,.078*s],[.179,.643,0],.032,silver,.012)
      p.stack(.013,.203,.165*s,[[0,.085,.031,-.218,.046*s],[.195,.164,.043,-.061,.078*s],[.374,.19,.069]],[ox,red],.014)
      p.rod([.16,.586,.138*s],[.083,.32,.186*s],.028,slate,.009)
    }
  })
  joint(root,'head',0,.811,0,p=>{
    p.gem(-.041,1.022,0,.535,.531,.536,ink,8)
    for(const s of sides){
      p.rod([-.061,1.044,.222*s],[-.061,1.044,.284*s],.129,iron,.124,10)
      p.rod([-.061,1.044,.282*s],[-.061,1.044,.301*s],.094,ink,.087,10)
      const ot=(a,r)=>[-.061+Math.cos(a)*r,1.044+Math.sin(a)*r,.308*s]
      for(let i=0;i<11;i++)p.rod(ot(i*.69,.103-.007*i),ot((i+1)*.69,.096-.007*i),.012,silver,.011,5)
      p.rod([-.074,1.147,.24*s],[-.21,1.322,.164*s],.053,slate,.001)
      p.rod([-.024,1.168,.221*s],[.23,1.265,.125*s],.025,ox,.017)
      p.rod([.147,1.14,.117*s],[.235,1.44,.087*s],.072,coal,.004)
    }
    p.stack(.228,0,0,[[.703,.037,.015,.128],[.986,.141,.213,.071],[1.118,.201,.403],
      [1.24,.178,.339,.032],[1.425,.079,.193,.062],[1.549,.019,.024,.105]],[ox,red,0x980715,red,scarlet],.029)
    for(const s of sides){
      const pt=(x,y,z)=>[x,y,z*s]
      blade(p,[[pt(.337,1.536,.007),pt(.351,1.53,.015),pt(.34,1.534,.025)],
        [pt(.356,1.29,.001),pt(.373,1.223,.113),pt(.239,1.231,.196)],
        [pt(.367,1.067,0),pt(.329,1.102,.133),pt(.229,1.13,.218)]],[red,0xab0d16])
      tube(p,[pt(.365,1.011,0),pt(.359,1.068,.062),pt(.316,1.105,.165),pt(.258,1.16,.184)],[.026,.043,.034,.003],ink)
      p.rod(pt(.403,1.058,.046),pt(.355,1.088,.147),.019,hot,.005)
      p.rod(pt(.351,1.027,.041),pt(.356,.756,.023),.024,0x9a0614,.005)
      p.rod(pt(.268,1.013,.134),pt(.168,.927,.239),.058,ink,.006)
    }
  })
  for(const s of sides){
    joint(root,'arm'+side(s),0,.738,.219*s,p=>{
      tube(p,[[0,.75,.228*s],[-.084,.559,.29*s],[.1,.449,.307*s]],[.097,.077,.066],[snow,coal])
      p.rod([-.091,.573,.289*s],[.021,.501,.301*s],.092,iron,.077)
      p.rod([.039,.498,.309*s],[.083,.454,.308*s],.088,slate,.077)
      p.box(0,.749,.242*s,.219,.115,.182,ox,.028)
      p.box(.008,.78,.242*s,.191,.041,.193,iron,.017)
      p.gem(.101,.448,.306*s,.157,.156,.149,ink)
    })
    for(let j=0;j<2;j++)joint(root,'mantle'+j+side(s),-.125,.663,.148*s,p=>{
      const y=.467-j*.161
      const tip=-.769+j*.147
      p.hull([[tip,y+.111,.39*s,.018,.013],[tip+.095,y+.017,.362*s,.049,.093],
        [-.443,y-.028,.306*s,.084,.131],[-.283,y+.043,.235*s,.086,.151],[-.104,.69-j*.105,.184*s,.11,.132]],[ink,slate,iron,coal],.024)
      p.rod([-.462,y+.021,.35*s],[tip,y+.117,.393*s],.017,ink,0)
    })
  }
  joint(root,'weapon',.094,.452,.294,p=>{
    p.rod([-.112,.45,.298],[.366,.45,.298],.034,ink)
    // The red edge is a single stepped spiral instead of a row of cones.
    for(let i=0;i<6;i++){
      const x=.169+i*.148,r=.122-.017*i
      p.hull([[x-.014,.45,.3,r*1.22,r*1.28],[x+.069,.45,.3,1.41*r,2.1*r],
        [x+.221,.45,.3,r*.72,r*.95]],[ox,i%2?0xe32116:red],r*.39)
      p.rod([x+.066,.448+r,.312],[x+.215,.45+r*.46,.31],.016,scarlet,.003)
    }
    p.rod([1.061,.45,.3],[1.285,.45,.3],.038,red,.001,5)
  })
}

const sea=0x283465,deep=0x151b3a,blue=0x4f67a4,pearl=0xe1ecff,cyan=0x93fff9
function star(p,x,y,z,r){
  // A coral test with a hot coelom and a pitted, asymmetrical corona.
  p.frame(x,y,z,-.16,.6,0,()=>{
    const radial=(a,k,v=0)=>[r*k*Math.cos(a),r*k*Math.sin(a),r*v]
    const rays=[1.12,.84,1.23,.96,1.41,.88,1.05,1.24,.97,1.27,.81,1.04]
    for(let i=0;i<rays.length;i++){
      const a=i*pi/6+.13,tip=rays[i]
      p.rod(radial(a,.46),radial(a+.085,tip,i%2?.07:-.083),.224*r,i%3===0?snow:0xffdfc9,.004,5)
      if(i%2)p.rod(radial(a-.16,.51),radial(a-.147,.907,-.16),r*.11,0xfdbe98,.001,5)
    }
    p.gem(0,0,0,1.59*r,1.61*r,1.467*r,0xffdccb,12)
    for(const s of sides){
      p.rod([0,0,.31*r*s],[0,0,.53*r*s],.765*r,0xffc4a1,.668*r,12)
      for(let j=0;j<9;j++){
        const a=j*2*pi/9+.21
        p.rod(radial(a,.635,.534*s),radial(a+.19,.603,.54*s),.076*r,j%3===1?0x7b4549:0xba6a58,.033*r,5)
      }
      p.rod([0,0,.521*r*s],[0,0,.661*r*s],.549*r,'+#ff904a',.486*r,12)
      p.rod([0,0,.645*r*s],[0,0,.808*r*s],.496*r,'+#ffda88',.401*r,12)
      p.rod([0,0,.804*r*s],[-.042*r,.047*r,.874*r*s],.4*r,'+#fff1b0',.291*r,12)
      p.gem(-.123*r,.172*r,.881*r*s,.186*r,.177*r,.083*r,'+#ffffff')
    }
  })
}
function mother(root){
  joint(root,'body',0,.278,0,p=>{
    shell(p,[[-.787,.172,0,.056,.068],[-.407,.285,0,.251,.267],[-.036,.313,0,.347,.31],[.267,.322,0,.257,.246]],deep)
    for(let i=0;i<5;i++){
      const x=-.593+.163*i,r=.147+.049*i
      shell(p,[[x-.157,r+.053,0,r*.61,r*.57],[x-.073,r+.026,0,r*.996,r],
        [x+.045,r+.027,0,r*1.024,r*1.03],[x+.136,r+.047,0,r*.86,r*.843]],[deep,i%2?sea:0x374379,deep])
      p.rod([x,r*1.91,0],[x-.123,r*2.19,0],.058,ink,0)
      for(const s of sides){
        p.gem(x-.037,r*1.505,.915*r*s,.108,.061,.052,blue)
        p.rod([x-.047,r*1.41,.903*r*s],[x-.18,r*1.684,r*.98*s],.035,deep,.001)
      }
    }
  })
  joint(root,'head',.263,.282,0,p=>{
    shell(p,[[.082,.356,0,.271,.241],[.322,.337,0,.31,.247],[.568,.217,0,.197,.181],[.834,.15,0,.026,.023]],[sea,deep,ink])
    for(const s of sides){
      const pt=(x,y,z)=>[x,y,z*s]
      p.gem(.587,.269,s*.198,.074,.066,.045,'+#ffbc9e')
      tube(p,[pt(.432,.234,.167),pt(.635,.121,.368),pt(.857,.024,.548)],[.083,.057,.001],[ink,slate])
      tube(p,[pt(.597,.202,.14),pt(.775,.227,.298),pt(.93,.107,.429)],[.062,.048,.001],[deep,ink])
      blade(p,[[pt(.065,.788,.086),pt(.092,.701,.124),pt(.147,.612,.179)],
        [pt(.221,.655,.229),pt(.323,.541,.254),pt(.379,.444,.212)],
        [pt(.54,.442,.218),pt(.575,.39,.229),pt(.582,.327,.217)],
        [pt(.846,.162,.015),pt(.851,.145,.023),pt(.845,.128,.018)]],[pearl,silver])
      p.rod(pt(.245,.591,.25),pt(.221,.731,.249),.059,snow,.001)
    }
  })
  for(const s of sides)joint(root,'fin'+side(s),.102,.329,.298*s,p=>{
    const pt=(x,y,z)=>[x,y,s*z]
    // Ribbed membrane flares into the bony fork supporting the offspring.
    blade(p,[[pt(-.862,.113,.273),pt(-.851,.101,.277),pt(-.843,.088,.28)],
      [pt(-.49,.154,.336),pt(-.457,.125,.433),pt(-.429,.086,.578)],
      [pt(-.216,.275,.354),pt(-.176,.162,.476),pt(-.194,.075,.592)],
      [pt(.068,.465,.343),pt(.086,.232,.402),pt(.134,.078,.553)],
      [pt(.143,.381,.318),pt(.218,.213,.351),pt(.387,.117,.358)]],[blue,sea])
    tube(p,[pt(-.87,.12,.274),pt(-.403,.158,.441),pt(-.108,.232,.433),pt(.128,.442,.328),
      pt(.15,.735,.315),pt(.037,.918,.275)],[.002,.024,.055,.069,.05,.013],[deep,blue,pearl,pearl,snow])
    for(let i=0;i<3;i++){
      const x=.102-.281*i
      tube(p,[pt(x,.213-.026*i,.41),pt(x-.099,.117,.524),pt(x-.251,.053,.613)],
        [.054,.032,.001],i===0?pearl:deep)
    }
    for(const d of sides)tube(p,[pt(.15,.652,.314),pt(.15+d*.129,.775,.334),pt(.166+d*.168,.935,.218)],
      [.058,.037,.001],pearl)
    tube(p,[pt(.15,.358,.326),pt(.328,.201,.364),pt(.437,.211,.343),pt(.55,.311,.287)],[.048,.039,.028,.002],snow)
  })
  joint(root,'dropR',.017,.939,0,p=>star(p,.006,1.027,0,.278))
}
function injector(root){
  joint(root,'float',0,.52,0,p=>star(p,0,.589,0,.463))
  joint(root,'halo',0,.589,0,p=>{
    for(let i=0;i<6;i++){
      const a=i*pi/3+.19
      const q=(r,z)=>[r*Math.cos(a),.589+r*Math.sin(a),z]
      p.rod(q(.187,-.066),q(.372,i%2?-.305:.26),.059,0xffd7b3,.002)
    }
  })
}
function collector(root,copy=false){
  // The three limbs spiral away from the eye. Flatten the red outer layer
  // along the normal so both faces expose concentric black and ivory bands.
  const rim=copy?0x803972:0xda141c,core=copy?0x2c1644:0x110f19
  const yaw=.61,co=Math.cos(yaw),si=Math.sin(yaw)
  function knot(name,x,y,z,draw){
    joint(root,name,x*co+z*si,y,z*co-x*si,p=>p.frame(0,0,0,0,yaw,0,()=>draw(p)))
  }
  function branch(p,pts){
    for(const [w,h,col] of [[1.3,.54,rim],[1.02,.713,pearl],[.8,.856,core]]){
      const rings=pts.map(([x,y,z,r],i)=>{
        const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)]
        const theta=Math.atan2(b[1]-a[1],b[0]-a[0])-pi/2
        return Array.from({length:8},(_,j)=>{
          const d=Math.cos(j*pi/4)*r*w
          return [x+d*Math.cos(theta),y+d*Math.sin(theta),z+Math.sin(j*pi/4)*r*h]
        })
      })
      p.loft(rings,col)
    }
  }
  knot('body',0,.309,0,p=>{
    branch(p,[[.021,.173,.017,.09],[.093,.321,.026,.082],[.107,.459,.012,.096],
      [.058,.57,-.012,.128],[-.042,.693,-.029,.154]])
    for(const [i,a] of [.08,2.24,3.83].entries()){
      const pt=(r,y)=>[.055+r*Math.cos(a),y,r*Math.sin(a)]
      const len=i===0?.473:i===2?.61:.45
      tube(p,[pt(0,.343),pt(.151,.167),pt(.275,.093),pt(len,.012)],[.092,.081,.053,.002],[rim,red,cyan],8)
      p.rod(pt(.013,.354),pt(.226,.138),.075,core,.017)
    }
    p.gem(-.028,.789,0,.69,.691,.414,rim,12)
    p.gem(-.023,.79,0,.62,.612,.468,pearl,12)
    p.gem(-.019,.788,0,.598,.592,.512,core,12)
    for(const s of sides)for(let i=0;i<7;i++){
      const a=i*2*pi/7+.09,sz=i%2?.039:.057
      p.gem(-.019+.208*Math.cos(a),.791+.22*Math.sin(a),.184*s,sz,sz,.05,'+#bc54ff')
    }
  })
  knot('head',-.021,.79,.04,p=>{
    for(const s of sides){
      const pt=z=>[-.019,.809,z*s]
      p.rod(pt(.19),pt(.274),.182,0x298b88,.161,12)
      p.rod(pt(.274),pt(.289),.16,'+#80ead5',.157,12)
      p.rod(pt(.292),pt(.324),.132,ox,.129,12)
      p.gem(-.019,.811,.318*s,.264,.253,.148,copy?'+#ae64f9':'+#ff1219',10)
      p.gem(-.073,.862,.376*s,.067,.06,.05,'+#ffffff')
      p.gem(.029,.851,.384*s,.037,.037,.033,snow)
    }
  })
  for(const [i,d] of [-1,1,-1].entries()){
    const h=i===2?-1:1,z=i===2?.092:-.014*d,y=.785+.158*h,x=-.018+.16*d
    knot('tendril'+i,x,y,z,p=>{
      const pt=(r,t,w,u=0)=>[x+r*d,y+t*h,z+u,w]
      branch(p,[pt(0,0,.094),pt(.103,.083,.067),pt(.174,.196,.058,.047),
        pt(.178,.311,.036,.061),pt(.131,.394,.001,.08)])
      branch(p,[pt(.16,.167,.048,.044),pt(.25,.237,.037,.076),pt(.291,.312,.022,.071),pt(.274,.385,.001,.043)])
      branch(p,[pt(.16,.179,.038,.048),pt(.101,.244,.027,.079),pt(.042,.263,.018,.064),pt(-.01,.309,.001,.083)])
    })
  }
}
export const recruits={ursus_09:drill,ursus_10:hound,ursus_11:crusher,ursus_14:wasp,
  seaborn_13:mother,seaborn_14:collector,seaborn_injector:injector,seaborn_split:root=>collector(root,true)}
