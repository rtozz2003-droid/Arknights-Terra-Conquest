import {Part,pi,sides} from './mesh.js'

// Geometry is in a right-facing stance. Head, hands and each piece of
// equipment share a local pivot with the part that carries them.
const ink=0x11121b,coal=0x282937,iron=0x484c58,slate=0x686a73,steel=0xb1b7c1,
  silver=0xe2e5e7,ivory=0xfff8ed,scarlet=0xd31a21,red=0x911726,blood=0x510f1f,
  garnet=0x300c22,brass=0xcb9450,gold=0xf7c973,blue=0x1d6bd2,ice='+#62daff',
  fire='+#ff303b',mauve=0x9b8292,purple=0xa343ee
// The tournament flagship wears the same plate, cloth and brass as its crew.
export const knightColors={ink,coal,iron,slate,steel,silver,ivory,scarlet,red,blood,brass,gold,fire}
const scouts=[3,5,11],twins=[12,13],veterans=[4,6,8]
function fittings(i){
  if(scouts.includes(i))return [iron,slate,i===5?blue:brass,i===5?coal:silver]
  if(twins.includes(i))return [coal,iron,0x48b3c2,0x202631]
  if(i===9)return [silver,ivory,red,coal]
  if(i===10)return [ink,iron,red,0x252133]
  if(i===14)return [red,scarlet,0x520e20,red]
  if(i===2)return [coal,iron,scarlet,coal]
  return [steel,silver,scarlet,steel]
}
function chain(p,pts,r,c,n=6){
  for(let j=1;j<pts.length;j++)p.rod(pts[j-1],pts[j],r,c,r,n)
}
function diamond(p,x,y,z,w,h,col){
  p.stack(x,y,z,[[-h/2,.012,.012],[0,w,.031],[h/2,.012,.01]],col,.004)
}
function hoof(root,s,i){
  const [shell,edge,accent]=fittings(i)
  const big=twins.includes(i)||i===14,scout=scouts.includes(i)
  const p=new Part(root),k=big?1.18:scout?.85:1
  const x=(scout?-.10:-.06)*s
  p.rod([0,0,0],[x*.68,-.198,0],.084*k,coal,.091*k)
  p.stack(x,-.365,0,[[0,.231,.166*k,.028],[.043,.258,.178*k,.036],[.102,.224,.167*k,.028],
    [.132,.155,.15*k,0]],[ink,i===14?red:i===9?ivory:iron,i===14?scarlet:shell],.035)
  p.stack(x,-.256,0,[[0,.135,.134*k],[.077,.156,.144*k,-x*.15],[.113,.181,.173*k,-x*.32],
    [.181,.149,.167*k,-x*.5]],[ink,scout?iron:shell,i===9?ivory:coal],.032)
  p.gem(x*.51+.078,-.119,0,.096,.132,.16*k,[shell,edge,shell],5)
  if(!scout)p.rod([x+.011,-.283,s*.078*k],[x*.56+.021,-.179,s*.083*k],.011,edge,.023,4)
  if(i===5||i===14)p.box(x+.091,-.306,.073*s,.086,.026,.016,i===14?ink:accent)
  p.finish(s>0?'legR':'legL',-.035*s,.367,(big?.147:.12)*s)
}
function torso(root,i){
  const [shell,edge,accent,coat]=fittings(i)
  const p=new Part(root),scout=scouts.includes(i),twin=twins.includes(i)
  const heavy=twin||i===14,W=heavy?.504:scout?.325:.388
  p.round(0,0,0,[[-.09,.163,W*.58],[.058,.141,W*.45],[.211,.18,W*.56],[.327,.148,W*.44]],
    [coat,coal,shell],8)
  p.stack(.113,.13,0,[[0,.05,W*.41],[.096,.136,W*.85],[.153,.114,W*.88],[.19,.094,W*.55]],
    [scout?coat:shell,edge,shell],.038)
  p.box(0,.038,0,.317,.062,W*.98,ink,.059)
  p.box(.164,.035,0,.036,.065,.078,brass,.008)
  p.box(.19,.038,0,.015,.043,.044,coal)
  p.round(0,.314,0,[[-.039,.204,W*.61],[.02,.22,W*.66],[.073,.18,W*.45]],
    [i===5?blue:ink,scout?accent:shell],9)
  for(const s of sides){
    const z=W*.417*s
    p.stack(-.012,0,z,[[-.133,.199,.063,-.034,.055*s],[-.092,.217,.078,-.017,.049*s],
      [.017,.162,.059,0,0]],[heavy?ink:coat,coat],.02)
    p.box(-.072,.041,z,.084,.091,.099,ink,.022)
    if(!scout)p.rod([.202,.268,0],[.131,.315,z],.019,accent,.029,5)
    if([4,6,8].includes(i)){
      p.rod([.182,.305,z*.81],[.187,.202,-z*.69],.017,scarlet)
      p.rod([.097,.259,z*1.21],[.148,.006,z*1.19],.032,scarlet,.017,4)
      for(let j=0;j<2;j++)p.rod([.127,.143-j*.033,z*1.28],[.154,.163-j*.033,z*1.28],.009,ivory)
    }
    if(twin||i===10||i===14){
      for(let j=0;j<3;j++)p.hull([[-.31-.038*j,.021+.073*j,z*1.12,.03,.017],
        [-.067,.063+.072*j,z,.101,.14],[.128,.091+.067*j,z*.6,.053,.085]],
        [j%2?iron:ink,shell],.023)
    }
  }
  if(scout||i===2||i===9||i===10||twin||i===14){
    const drop=scout?.01:i===2?-.089:-.246
    p.stack(-.132,0,0,[[drop,.048,W*1.05,-.26],[drop+.063,.082,W*1.3,-.2],
      [.136,.092,W*1.28,-.094],[.316,.092,W*1.08]],[i===9?red:i===2?brass:iron,
      i===9?ivory:scout?iron:i===14?blood:coal,shell],.022)
    for(const s of sides){
      const z=W*.47*s
      p.hull([[-.51,drop+.024,z*1.26,.015,.016],[-.351,drop+.09,z*1.24,.061,.134],
        [-.154,.251,z,.094,.125]],i===9?red:scout?slate:twin?ink:shell,.022)
    }
  }
  if(scout||i===2){
    p.hull([[-.656,.109,.041,.012,.011],[-.495,.154,.052,.068,.08],
      [-.345,.176,.13,.072,.084],[-.142,.328,.125,.139,.1]],[accent,accent,coal],.01)
    for(const s of sides)p.rod([.163,.28,.157*s],[.203,.207,.068*s],.016,i===5?blue:iron)
  }
  if(i===9||i===10){
    p.round(-.05,-.243,0,[[0,.239,.295],[.039,.214,.289],[.264,.177,.192]],
      [i===9?ivory:ink,i===9?0x353045:coal],10)
    if(i===9)for(const s of sides){
      p.stack(-.068,-.206,.201*s,[[0,.147,.072,-.093,.088*s],[.083,.177,.117,-.027,.078*s],
        [.441,.103,.076,.094,-.016*s]],[red,ivory],.016)
      p.rod([.161,.288,.157*s],[.118,.146,.209*s],.023,brass,.009,5)
      for(let j=0;j<3;j++)p.gem(.123,.187-j*.076,.209*s,.053,.049,.036,steel,4)
    }
    if(i===10)for(let j=0;j<6;j++)for(const s of sides){
      p.rod([.153,.283,.038*j*s],[.191,.214-j*.007,.043*j*s],.023,j%2?steel:ivory,.006,5)
      p.gem(.155,.089-j*.04,.068*s,.041,.06,.129,j%2?slate:iron,5)
    }
  }
  if(twin||i===14){
    p.gem(.172,.239,0,.111,.178,.135,[ink,i===14?red:coal,edge],5)
    p.gem(.215,.264,0,.04,.095,.06,twin?ice:scarlet,4)
    for(let j=0;j<3;j++)p.gem(.144,.067+.05*j,0,.11,.081,.231+j*.039,shell,6)
  }
  p.finish('chest',0,.368,0)
}

function visor(p,i){
  const scout=scouts.includes(i),twin=twins.includes(i)
  const [shell,edge,accent]=fittings(i)
  const helm=i===10||i===14?red:veterans.includes(i)?slate:shell
  p.stack(-.026,0,0,[[0,.235,.257],[.078,.339,.354],[.241,.431,.43,-.004],
    [.329,.348,.393,-.019],[.375,.207,.245,-.029]],[ink,helm,helm,edge],.085)
  p.hull([[.086,.166,0,.368,.26],[.177,.165,0,.334,.215],[.212,.173,0,.208,.122]],ink,.053)
  if(scout){
    // Broad cavalry visor, exposed ears and telemetry clips.
    p.round(-.022,.247,0,[[-.041,.245,.218],[.019,.259,.229],[.069,.184,.185],[.117,.113,.123]],
      [iron,slate,i===5?mauve:iron],10)
    p.hull([[.085,.252,0,.409,.097],[.21,.252,0,.362,.097],[.306,.204,0,.249,.015]], [steel,slate],.027)
    p.hull([[.11,.298,0,.125,.06],[.181,.294,0,.171,.068],[.27,.229,0,.074,.022]],silver,.015)
    p.hull([[.088,.049,0,.385,.102],[.213,.048,0,.347,.134],[.24,.023,0,.159,.058]],i===5?coal:0x343438,.025)
    for(const s of sides){
      const z=.165*s
      p.stack(-.055,.307,z,[[0,.107,.087],[.078,.082,.051,.013,.048*s],
        [.175,.006,.009,.023,.099*s]],[i===5?mauve:0xb28968,0xa16b52],.014)
      p.rod([-.033,.341,z+.046*s],[-.026,.445,z+.084*s],.023,ivory,.002)
      p.rod([-.045,.159,z],[-.045,.159,.251*s],.098,ink,.094,9)
      p.rod([-.045,.159,.243*s],[-.045,.159,.265*s],.068,iron)
      p.box(-.054,.151,.268*s,.034,.076,.011,i===5?blue:ice)
      for(let j=0;j<3;j++)p.box(.109+j*.027,.095,.182*s,.012,.051,.022,j===0?brass:coal)
      p.rod([-.082,.211,.234*s],[.006,.322,.179*s],.032,accent,.024,5)
      p.rod([.214,.171,.04*s],[.19,.182,.129*s],.009,i===5?ice:ivory,.015)
    }
    if(i===11)p.rod([.099,.088,.179],[.081,.034,.197],.023,0xfac74a,.012,4)
    if(i===5)p.rod([-.109,.216,.228],[-.192,.474,.216],.012,ink,.004)
    else p.gem(.072,.315,.199,.103,.071,.057,0xffbb35,5)
    return
  }
  if(i===9){
    p.stack(-.058,0,0,[[0,.313,.442],[.112,.416,.499],[.257,.424,.47],
      [.369,.274,.321,.086],[.415,.113,.114,.167]],[silver,ivory,ivory,silver],.09)
    p.stack(-.153,.067,0,[[0,.233,.251],[.18,.198,.33],[.336,.071,.077,.206]],[silver,ivory])
    for(const s of sides)p.hull([[-.195,.103,.174*s,.074,.215],[-.041,.103,.216*s,.078,.157],
      [.109,.149,.209*s,.066,.254],[.186,.231,.133*s,.039,.194]], [silver,ivory,silver],.027)
    p.hull([[.097,.191,0,.438,.393],[.174,.191,0,.428,.362],[.235,.191,0,.319,.285]], [ink,garnet],.091)
    p.gem(.224,.177,0,.103,.32,.32,[red,0x981033,blood])
    p.box(.276,.186,0,.022,.21,.023,ivory)
    p.box(.274,.203,0,.021,.021,.177,silver)
    p.gem(.284,.204,0,.03,.087,.063,ivory,4)
    for(const s of sides){
      p.rod([.093,.353,0],[.16,.24,.209*s],.044,ivory,.024)
      p.rod([.16,.24,.209*s],[.138,.053,.21*s],.029,silver)
      chain(p,[[-.07,.275,.156*s],[-.117,.414,.233*s],[-.109,.587,.312*s]],.02,0x675345)
      p.rod([-.116,.429,.234*s],[-.198,.497,.266*s],.023,0x493a33,.003,5)
      p.rod([-.119,.515,.263*s],[-.032,.588,.274*s],.016,0x493a33,.002,5)
      p.rod([.256,.203,.059*s],[.25,.265,.123*s],.012,brass,.003)
    }
    return
  }
  if(i===14){
    // Bull horns: roots flare out, tips curl back towards the temples.
    for(const s of sides){
      const pts=[[-.052,.286,.142*s],[-.068,.351,.27*s],[-.109,.31,.406*s],
        [-.095,.287,.483*s],[-.023,.357,.513*s],[.037,.428,.476*s],[.043,.433,.399*s]]
      for(let j=1;j<pts.length;j++)p.rod(pts[j-1],pts[j],.069-.009*j,j<4?iron:slate,.063-.01*j,7)
    }
  }
  for(const s of sides){
    const z=.176*s
    const high=i===10?.505:twin?.458:.417
    p.stack(-.012,.106,z,[[0,.118,.052,-.017],[.148,.189,.083],[.224,.158,.075,-.006,.029*s],
      [high-.106,.009,.009,twin?-.147:-.078,.059*s]], [helm,helm,i===14?scarlet:i===10?red:twin?iron:steel],.029)
    p.rod([-.03,.157,z],[-.03,.157,.224*s],.073,coal,.085,8)
    p.gem(-.023,.151,.23*s,.103,.136,.035,i===10?red:i===14?scarlet:twin?slate:brass,6)
    // Visor blades converge above the narrow illuminated eye slit.
    p.hull([[.056,.262,.123*s,.126,.151],[.158,.257,.105*s,.15,.101],
      [.25,.215,.056*s,.081,.074]],i===10||i===14?scarlet:twin?iron:steel,.016)
    p.rod([.238,.16,.031*s],[.181,.197,.167*s],.011,twin?ice:fire,.022,5)
    p.rod([.109,.172,.184*s],[.184,.025,.087*s],.051,helm,.02,4)
    if(twin){
      for(let j=0;j<3;j++)p.stack(-.104+j*.086,.176,z,[[0,.131,.054],
        [.121,.114,.086,-.057],[.22+j*.041,.012,.013,-.093,.08*s]],[coal,iron])
    }
    if(i===10)p.rod([.146,.301,.143*s],[.181,.453,.166*s],.068,red,.004,5)
  }
  p.hull([[.111,.094,0,.31,.151],[.214,.091,0,.194,.134],[.249,.087,0,.04,.091]],
    i===10||i===14?red:i===2?steel:iron,.025)
  p.stack(.184,.18,0,[[-.039,.12,.023],[.086,.154,.117,-.026],[.212,.073,.063,-.199]],
    [i===10||i===14?scarlet:twin?slate:steel,i===2?scarlet:helm],.014)
  if(i===14||i===10)p.rod([.208,.261,0],[.131,.434,0],.058,i===14?scarlet:red,.011,4)
  if(twin)p.gem(.261,.17,0,.026,.089,.041,ice,4)
  if(i===4||i===8||i===2){
    p.hull([[-.319,.567,0,.01,.013],[-.183,.492,0,.068,.089],[-.071,.403,0,.081,.115],[.041,.331,0,.048,.111]],
      [fire,scarlet,red],.021)
    if(i===8)for(const s of sides)p.rod([.177,.162,.139*s],[.261,.256,.311*s],.027,iron,.006)
  }
}

function bow(p,i){
  const great=i===13,staff=great?iron:coal
  if(i===3||i===2){
    p.box(.023,0,0,.568,.072,.074,ink,.013)
    p.box(.119,.036,0,.284,.033,.099,iron,.008)
    p.box(-.094,.059,.051,.213,.027,.019,i===2?scarlet:brass)
    p.box(-.126,.042,0,.139,.098,.091,coal,.019)
    for(const s of sides){
      p.rod([.251,0,0],[.173,0,.243*s],.037,ink,.021)
      p.rod([.173,0,.243*s],[.069,.016,.304*s],.023,iron,.011)
      p.rod([.069,.016,.304*s],[-.186,.024,0],.005,steel)
    }
    p.rod([-.231,.061,0],[.431,.061,0],.009,i===3?0xeb4332:brass)
    p.rod([.323,.061,0],[.521,.061,0],.034,i===2?scarlet:steel,.001,4)
    p.rod([.221,.078,0],[.389,.078,0],.011,coal)
    return
  }
  for(const s of sides){
    const pts=[[0,0,0],[.048,.122*s,0],[.092,.252*s,.018],[.163,.343*s,.035],[.119,.512*s,.058]]
    for(let j=1;j<5;j++)p.rod(pts[j-1],pts[j],.051-j*.006,staff,.043-.008*j,5)
    p.rod(pts[2],[.228,.314*s,.033],.041,great?brass:slate,.004,5)
    p.rod(pts[4],[-.312,0,0],.005,great?ice:ink)
    p.gem(...pts[2],.133,.096,.103,great?brass:iron)
    p.gem(.099,.251*s,.071,.063,.065,.034,great?0x227c85:steel,6)
  }
  p.rod([-.318,.025,.046],[.309,.024,.046],.012,great?purple:slate)
  p.rod([.206,.025,.046],[.398,.025,.046],.037,great?purple:steel,.002,4)
}
function greatAxe(p,i){
  const lord=i===14
  p.rod([-.452,0,0],[.598,0,0],.024,iron,.03,7)
  for(let j=0;j<4;j++)p.rod([-.459+j*.053,0,0],[-.433+j*.053,0,0],.033,steel)
  p.rod([.318,0,0],[.497,0,0],.061,coal,.075)
  p.hull([[.417,.002,0,.09,.189],[.637,.016,0,.065,.122],[.751,.035,0,.016,.021]],steel,.022)
  p.stack(.41,-.263,0,[[0,.124,.016],[.041,.328,.047],[.094,.46,.083],[.196,.203,.091],[.273,.134,.093]],
    [silver,lord?steel:scarlet,steel,slate],.026)
  for(const s of sides)p.stack(.406,.002,0,[[0,.164,.072],[.075,.185,.054],[.133,.021,.019,.156*s]],steel,.01)
  if(lord){
    for(let j=-1;j<=1;j++)p.box(.416+.061*j,-.121,.041,.031,.062,.012,coal)
    p.gem(.409,0,.077,.091,.105,.052,blood,4)
  }
}
function armament(p,i,s){
  if(i===6&&s===1){
    p.frame(0,0,0,0,0,1.002,()=>{
      p.disc(0,-.094,0,.025,1.166,0x533451)
      p.disc(0,.457,0,.048,.243,ink)
      p.stack(0,.551,0,[[0,.149,.104],[.084,.143,.097],[.368,.007,.008]],[iron,ink],.016)
      diamond(p,0,.75,.047,.071,.307,purple)
      p.hull([[-.265,.451,.06,.011,.015],[-.091,.464,.019,.044,.087],[0,.524,0,.093,.076]],scarlet)
    })
    return
  }
  if(i===9){
    if(s===1){
      p.frame(0,0,0,0,0,pi+.84,()=>{
        p.disc(0,.252,0,.013,.753,silver)
        p.disc(0,.119,0,.068,.029,brass)
        p.rod([0,.631,0],[0,.727,0],.012,ivory,.001)
        chain(p,[[0,-.085,0],[-.071,-.039,.06],[-.076,.086,.074],[0,.121,0]],.012,steel)
      })
    }else{
      p.disc(0,.163,0,.014,.331,brass)
      for(let j=-1;j<=1;j++){
        const h=j===0?.421:.304
        chain(p,[[0,.172,0],[j*.123,.223,0],[j*.123,h,0]],.012,steel)
        p.disc(j*.123,h,0,.036,.021,brass)
        p.gem(j*.123,h+.051,0,.029,.101,.029,'+#ffce76',5)
      }
    }
    return
  }
  if(s===-1)return
  if([2,3,5,13].includes(i))p.frame(0,0,0,0,0,i===5?.116:i===13?-.308:-.147,()=>bow(p,i))
  if(i===4||i===14)p.frame(0,0,0,0,0,i===4?.433:-.148,()=>greatAxe(p,i))
  if(i===8||i===11||i===10){
    p.frame(0,0,0,0,0,i===8?.448:-.381,()=>{
      const length=i===8?.855:.636
      p.rod([-.163,0,0],[.121,0,0],.032,ink)
      p.rod([.094,-.092,0],[.094,.092,0],.015,i===10?red:steel)
      p.hull([[.119,0,0,.067,.086],[length-.111,0,0,.041,.081],[length,i===8?.03:.115,0,.009,.008]],
        i===10?0x573536:steel,.017)
      p.rod([.121,-.032,.023],[length-.081,-.026,.011],.011,ivory,.009,4)
      p.rod([.149,.014,.026],[length-.136,.014,.021],.016,i===8?iron:i===10?red:slate,.008,4)
    })
  }
  if(i===12){
    p.frame(0,0,0,0,0,-.044,()=>{
      p.rod([-.139,0,0],[.652,0,0],.031,iron,.053)
      p.stack(.677,0,0,[[-.283,.215,.208],[-.222,.297,.253],[-.12,.261,.246],
        [.072,.29,.301],[.17,.227,.236],[.311,.041,.043,.082]], [0x408e76,steel,iron,coal,slate],.053)
      for(const t of sides){
        p.rod([.549,.095,.152*t],[.764,-.166,.13*t],.024,ink,.019,4)
        p.rod([.552,-.196,.128*t],[.772,.119,.143*t],.015,0x55967d,.01,4)
      }
    })
  }
}
function knightArm(root,s,i){
  const [shell,edge]=fittings(i)
  const p=new Part(root),twin=twins.includes(i),bulk=twin||i===14,scout=scouts.includes(i)
  const reach=[2,3,5,13].includes(i)
  const x=s>0?(i===6?.311:reach?.433:i===14||i===12?.096:.188):(i===9?.37:.147)
  const y=s>0?(i===6?.031:reach?-.083:-.226):i===9?-.043:-.229
  const z=(reach&&s<0?.138:i===6?.164:reach?.024:.084)*s
  const elbow=[x*.25,-.184,z*.77]
  p.rod([0,0,0],elbow,bulk?.11:.074,coal,.084)
  p.rod(elbow,[x,y,z],bulk?.091:.079,scout?iron:shell,.061)
  p.gem(...elbow,.162,.157,.162,scout?ink:shell)
  p.gem(x,y,z,.155,.147,.15,i===14?red:ink)
  const metal=scout?iron:shell
  p.stack(-.017,-.118,.023*s,[[0,.214,.167],[.067,.281,.241],
    [.123,.291,.217],[.212,.167,.148,-.037],[.243,.07,.088,-.067]],
    [coal,metal,metal,edge],.052)
  if(i===2){
    p.rod([-.133,.057,.125*s],[.072,.016,.156*s],.015,scarlet,.021,5)
    for(let j=0;j<3;j++)p.rod([-.06+j*.04,.035,.159*s],[-.026+j*.04,.061,.152*s],.008,silver)
  }
  if(bulk||veterans.includes(i)){
    p.hull([[-.232,.017,.143*s,.02,.013],[-.156,.047,.127*s,.104,.107],
      [.012,.039,.135*s,.146,.196],[.139,-.024,.122*s,.049,.057]], [iron,shell,edge],.027)
    if(twin||i===14)for(let j=0;j<3;j++){
      const h=(j===1?.283:.218)*(i===14?.71:1)
      p.rod([-.104+j*.075,.037,.109*s],[-.19+j*.097,h,(.178+j*.013)*s],.061,
        i===14?scarlet:iron,.003,5)
    }
    if(i===4||i===8||i===6)p.rod([-.152,.082,.021*s],[-.101,-.088,.177*s],.029,ivory,.014,5)
  }
  if(twin||i===14||i===10){
    for(let j=0;j<3;j++){
      const x=-.149+j*.078
      p.rod([x,.039,.188*s],[x+.031,-.067,.174*s],.029,i===14?blood:iron,.009,4)
    }
    p.gem(.011,.018,.216*s,.137,.169,.051,i===14?blood:i===10?red:ink,5)
    p.gem(.021,.026,.24*s,.052,.094,.026,twin?0x248d99:scarlet,4)
  }
  if(i===10)for(let j=0;j<6;j++){
    const x=-.191+j*.064
    p.rod([x-.038,.109,.064*s],[x,.077,.194*s],.064,ivory,.009,5)
  }
  p.frame(x,y,z,0,0,0,()=>armament(p,i,s))
  p.finish(s>0?'armR':'armL',-.016,.657,(bulk?.267:.208)*s)
}
function archerPack(root,i){
  const p=new Part(root)
  p.frame(-.228,.612,.01,0,0,.43,()=>{
    p.disc(0,-.026,0,.091,.391,ink,7)
    p.disc(0,.169,0,.097,.036,iron,7)
    for(let k=0;k<5;k++){
      const x=.07*Math.cos(k*2*pi/5),z=.07*Math.sin(k*2*pi/5)
      p.rod([x,.159,z],[x*1.66,.372+k*.018,z*1.6],.011,slate)
      p.gem(x*1.66,.373+k*.018,z*1.6,.044,.122,.035,i===13?purple:i===5?blue:iron,4)
    }
  })
  p.finish('quiver')
}

function pincers(root){
  const shell=0x6a2327,brown=0x3e191d,edge=0x962f28
  const p=new Part(root)
  p.round(-.073,.424,0,[[-.17,.217,.215],[-.07,.314,.305],[.045,.359,.32],[.117,.27,.24],[.205,.139,.115]],
    [ink,brown,shell,edge],9)
  for(let j=0;j<3;j++)p.disc(-.055,.302+.051*j,0,.244+j*.015,.026,j===2?brown:ink,9)
  for(const s of sides){
    p.hull([[-.689,.738,.115*s,.012,.014],[-.42,.612,.114*s,.132,.103],
      [-.134,.559,.172*s,.109,.111],[.041,.478,.209*s,.099,.09]],[scarlet,edge,shell],.028)
    p.gem(.226,.438,.084*s,.077,.077,.078,fire,6)
    p.rod([-.322,.457,.126*s],[.059,.493,.257*s],.013,0xad362e,.026,5)
    const leg=new Part(root)
    for(let j=0;j<3;j++){
      const x=(j-1)*.232,tip=[x*2.27,-.326,.358*s],knee=[x*1.87,.042,.254*s]
      leg.rod([x*.52,.012,0],knee,.068,brown,.092)
      leg.gem(...knee,.155,.167,.175,shell,6)
      leg.rod(knee,[x*2.16,-.129,.317*s],.099,shell,.064)
      leg.rod([x*2.16,-.129,.317*s],tip,.066,ink,.005,6)
    }
    leg.finish(s>0?'legR':'legL',-.096,.331,.153*s)
    const hand=new Part(root)
    hand.rod([0,0,0],[.194,.063,.026*s],.079,brown,.063)
    hand.gem(.24,.089,.042*s,.294,.287,.209,[brown,shell,edge],7)
    for(const j of sides){
      hand.hull([[.239,.129,.055*s,.141,.141],[.391,.066,.044*s+j*.094,.099,.154],
        [.464,-.039,.026*s+j*.105,.092,.123],[.512,-.151,.04*s+j*.06,.046,.029]],
        [shell,brown,ink],.029)
      hand.gem(.365,.106,.05*s+j*.104,.062,.064,.067,ink)
    }
    hand.rod([.216,.187,.041*s],[.025,.473,.041*s],.069,edge,.005,5)
    hand.finish(s>0?'armR':'armL',.12,.388,.185*s)
  }
  p.finish('chest')
}
function sponsor(root){
  const p=new Part(root)
  p.hull([[-.198,.751,0,.224,.114],[-.053,.742,0,.359,.189],
    [.153,.743,0,.352,.178],[.242,.743,0,.219,.101]],[iron,slate,steel],.041)
  p.box(.202,.691,0,.124,.103,.142,ink,.021)
  p.rod([.231,.717,0],[.289,.717,0],.047,iron,.051,9)
  p.rod([.287,.717,0],[.297,.717,0],.031,'+#ff2279')
  p.box(0,.301,0,.376,.267,.807,silver,.038)
  p.box(0,.459,0,.381,.072,.814,coal,.037)
  for(const s of sides){
    p.box(0,.337,.336*s,.394,.322,.035,steel,.014)
    p.rod([0,.493,.231*s],[0,.581,.231*s],.021,gold)
    p.rod([0,.576,.251*s],[0,.576,0],.023,gold)
    p.rod([0,.588,.137*s],[0,.683,.221*s],.026,ink)
    p.rod([0,.678,.216*s],[0,.723,.442*s],.032,iron)
    p.rod([0,.723,.442*s],[0,.741,.553*s],.033,ink)
    p.rod([0,.783,.157*s],[0,.783,.616*s],.048,iron)
    p.rod([0,.779,.339*s],[0,.782,.45*s],.051,steel)
    p.disc(0,.774,.614*s,.082,.116,ink)
    p.gem(.074,.765,.608*s,.051,.071,.071,'+#fe006f')
    const q=new Part(root)
    q.disc(0,0,0,.052,.072,slate)
    for(let j=0;j<3;j++)q.frame(0,0,0,0,j*2*pi/3,0,()=>{
      q.hull([[0,0,0,.058,.019],[.121,0,0,.077,.026],[.269,.008,.026,.017,.006]],silver,.005)
    })
    q.finish(s>0?'rotorR':'rotorL',0,.863,.616*s)
  }
  for(const s of sides){
    for(let j=0;j<3;j++)p.box(.192*s,.301,j*.204-.202,.012,.255,.011,steel)
    p.box(.199*s,.26,-.117,.012,.036,.099,0xf2be27)
    p.box(0,.269,.411*s,.327,.019,.008,steel)
    p.rod([.197*s,.382,-.242],[.179*s,.498,-.236],.014,gold)
    p.rod([.179*s,.498,-.236],[0,.576,-.236],.014,gold)
  }
  p.finish('chest')
}
function clot(root){
  const p=new Part(root)
  p.stack(0,.139,0,[[0,.019,.012,-.255],[.264,.162,.126,-.071],[.526,.259,.145,.029],
    [.754,.212,.111,.137],[.92,.113,.092,.186],[1.086,.011,.015,.164]],
    [blood,red,scarlet,red,blood],.041)
  for(const s of sides){
    p.rod([-.142,.326,.046*s],[.015,.666,.077*s],.013,0xff9c94,.018,4)
    p.rod([.015,.666,.077*s],[.144,.896,.057*s],.019,0xff716b,.003,4)
    const shard=new Part(root)
    shard.stack(0,0,0,[[-.232,.01,.01,-.023,.127*s],[-.061,.088,.058,.036,.069*s],
      [.024,.097,.047,.06,.031*s],[.191,.013,.011,.084]],[scarlet,red,blood],.014)
    shard.rod([-.023,-.219,.127*s],[.039,-.052,.089*s],.004,'+#f57061',.012,4)
    shard.gem(.061,-.261,.152*s,.057,.138,.056,[blood,scarlet,red],4)
    shard.finish(s===1?'finR':'finL',.094,.601,.042*s)
  }
  p.finish('chest')
}

export function knights(root,spec,c){
  if(spec.kind==='summon')return clot(root)
  const i=Number(spec.id.slice(-2))
  if(i===1)return pincers(root)
  if(i===7)return sponsor(root)
  torso(root,i)
  const head=new Part(root)
  visor(head,i)
  head.finish('head',.014,.712,0)
  for(const s of sides){
    hoof(root,s,i)
    knightArm(root,s,i)
  }
  if(i===5||i===13)archerPack(root,i)
}
