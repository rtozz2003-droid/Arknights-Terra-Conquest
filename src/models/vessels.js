import {knightColors} from './knights.js'
import {Part,sides,pi,black,steel} from './mesh.js'

// Continuous tracks are built in sections so the hull can step up a terrace.
export function crawler(p,x,z,l,w,accent) {
  p.stack(x,0,z,[[.01,l-.12,w],[.08,l,w],[.20,l,w],[.26,l-.1,w]],black,.025)
  p.stack(x,0,z,[[.045,l-.16,w+.014],[.09,l-.08,w+.014],[.19,l-.08,w+.014],[.225,l-.18,w+.014]],steel,.015)
  const n=Math.floor(l/.15)
  for (let i=0;i<n;i++) {
    const u=x+(i-(n-1)/2)*(l-.12)/n, s=Math.sign(z)
    p.rod([u,.132,z],[u,.132,z+(w/2+.012)*s],.08,black,.08,8)
    p.rod([u,.132,z],[u,.132,z+(w/2+.017)*s],.046,i===0||i===n-1?accent:steel)
  }
  for (const s of sides) {
    for (const y of [.095,.156]) p.box(x+l*.5*s,y,z,.023,.028,w+.009,steel)
  }
}

// Local +X is the bow. Only equipment with a moving pivot is drawn separately.
// Most of the relief is forged into the hull, so a broadside takes one draw.
const jet=0x13131d, carbon=0x252530, slate=0x444555, edge=0x747886
const red=0xae1c2d, wine=0x55142a, scarlet=0xe33b35, lamp='+#ff3826'
const brass=0xa56227, gold=0xeeb34c, gilt=0xffdf86, glow='+#ffaf32'
const white=0xfff6e4, ivory=0xdbd4c7, china=0xf1f0e9, blue=0x212c49

// A convex side profile extruded across Z. Accept either winding.
function plate(p,z,d,col,xy){
  let area=0
  for(const [i,[x,y]] of xy.entries()){
    const q=xy[(i+1)%xy.length]
    area+=x*q[1]-y*q[0]
  }
  const path=area>0?xy.slice().reverse():xy
  p.loft(sides.map(s=>path.map(([x,y])=>[x,y,z+s*d*.5])),col)
}
function conduit(p,pts,r,color,n=6){
  for(let i=1;i<pts.length;i++)p.rod(pts[i-1],pts[i],r,color,r,n)
}
function aft(p,x,y,z,r,col,light){
  for(const [dx,k,tint] of [[.075,1.12,carbon],[.105,1,col],[.12,.8,jet],[.128,.61,light],[.13,.39,white]]){
    p.rod([x-.02,y,z],[x-dx,y,z],r*k,tint,r*k,10)
  }
}
function flares(p,x,y,z,light){
  p.box(x,y,z,.06,.077,.142,jet,.013)
  p.box(x+.031,y,z,.019,.04,.107,light)
}
function sweep(p,x,y,z,w,col,light){
  const dish=new Part(p.root)
  dish.box(0,0,0,.066,.05,w,col,.014)
  dish.box(.035,0,0,.01,.026,w-.04,light)
  for(const s of sides)dish.box(0,0,s*(w/2-.01),.084,.072,.024,carbon)
  dish.finish('radar',x,y,z)
}
// Floating stone nested in a mechanical socket.
function stone(p,x,y,z,r,h,col,highlight){
  const core=new Part(p.root)
  core.round(0,0,0,[[-h*.55,r*.06],[-h*.17,r],[h*.16,r*.9],[h*.56,r*.05]],
    [col,highlight,col],6)
  core.finish('crystal',x,y,z)
}

// 赤灰号 — the sentry's banner flies over an open bell tower. The backlit
// porticoes and pale horn guards echo the two halves of the Royal Court.
function kazdel(p,c){
  const dark=0x292935, gun=0x494755, garnet=0x8e1630
  p.hull([[-1.035,.49,0,.58,.37],[-.76,.446,0,.92,.538],
    [.54,.414,0,.86,.484],[1.051,.509,0,.36,.414],[1.149,.565,0,.1,.274]],
    [dark,carbon,gun,slate],.094)
  // Fabric banner with a forked lower tongue and stitched sigil.
  p.rod([-.592,.73,0],[-.592,1.524,0],.023,carbon,.017)
  p.gem(-.592,1.508,0,.062,.125,.062,gilt,5)
  p.hull([[-1.25,1.305,-.004,.016,.035],[-1.083,1.353,-.013,.019,.18],
    [-.912,1.304,.04,.022,.18],[-.731,1.342,.005,.025,.22],[-.592,1.324,0,.026,.241]],
    [garnet,red,scarlet,red],0)
  p.hull([[-1.195,1.105,-.01,.012,.012],[-1.084,1.192,-.013,.019,.048],
    [-.912,1.184,.038,.023,.056],[-.712,1.22,.005,.018,.044]],garnet,0)
  for(const s of sides){
    const v=.026*s
    plate(p,.011+v,.009,gilt,[[-.787,1.32],[-.742,1.412],[-.7,1.337],[-.745,1.254]])
    plate(p,.011+v*1.32,.009,garnet,[[-.763,1.34],[-.74,1.38],[-.722,1.333],[-.743,1.294]])
    p.box(-.61,1.33,s*.018,.029,.244,.021,gold)
    // Recessed drives and prow keel.
    crawler(p,-.522,.42*s,.794,.282,garnet)
    crawler(p,.351,.42*s,.79,.282,garnet)
    p.hull([[-1.048,.411,.444*s,.227,.314],[-.852,.414,.453*s,.332,.422],
      [.434,.399,.453*s,.332,.39],[.827,.448,.358*s,.278,.336],
      [1.114,.498,.128*s,.119,.232]],[gun,dark,gun,dark],.042)
    aft(p,-1.02,.435,s*.438,.112,brass,glow)
    p.box(-.25,.25,.591*s,1.219,.044,.062,garnet)
    p.box(-.25,.293,.615*s,1.19,.014,.016,brass)
    // Crimson clerestory, tapered pillars and golden arched windows.
    p.stack(-.485,.34,.452*s,[[0,.957,.316],[.24,.957,.316],[.334,.876,.28],[.41,.831,.224]],
      [jet,garnet,red,wine],.038)
    for(let i=0;i<5;i++){
      const x=-.852+i*.18
      p.stack(x,.36,.61*s,[[0,.09,.033],[.096,.09,.033],[.166,.009,.025]],
        [garnet,scarlet],0)
      p.stack(x,.381,.631*s,[[0,.036,.015],[.077,.036,.015],[.118,.005,.012]],i%2?glow:lamp,0)
      p.box(x,.34,.619*s,.095,.018,.037,brass)
      p.stack(x,.696,.479*s,[[0,.125,.163],[.07,.101,.155],[.093,.079,.139]],
        [dark,gun,i===2?brass:carbon],.019)
    }
    for(const x of [-.954,-.593,-.237]){
      p.stack(x,.269,.595*s,[[0,.104,.121],[.077,.121,.126],[.335,.078,.114],
        [.482,.068,.068,-.067,-.046*s],[.55,.013,.015,-.149,-.067*s]],
        [dark,gun,ivory,white],.018)
      p.box(x,.345,s*.658,.103,.025,.028,brass)
      p.box(x,.426,s*.656,.034,.095,.015,brass)
    }
    // The gate's lateral pauldrons have the same V cuts as the sentries.
    p.hull([[-.101,.476,.521*s,.26,.361],[.096,.505,.521*s,.302,.396],
      [.556,.525,.502*s,.294,.387],[.887,.61,.335*s,.167,.315],[1.075,.698,.175*s,.05,.1]],
      [garnet,dark,gun,garnet],.069)
    plate(p,.674*s,.03,red,[[.028,.592],[.17,.68],[.41,.653],[.292,.393],[.18,.334]])
    plate(p,.696*s,.02,gold,[[.057,.57],[.146,.626],[.223,.424]])
    plate(p,.696*s,.02,gilt,[[.222,.435],[.333,.646],[.39,.632]])
    plate(p,.696*s,.02,gilt,[[.178,.602],[.228,.69],[.26,.599],[.216,.5]])
    p.box(.218,.423,.703*s,.023,.081,.011,gold)
    for(let k=0;k<3;k++){
      p.frame(.371+k*.07,.495,.668*s,0,0,-.37,()=>{
        p.box(0,0,0,.049,.155,.021,jet)
        p.box(0,.005,.018*s,.023,.104,.017,c.light)
      })
    }
    // Rising bone tusks and dark swept horns frame the prow.
    p.hull([[.465,.593,.479*s,.171,.126],[.684,.638,.465*s,.186,.203],
      [.929,.696,.353*s,.155,.127],[1.139,.858,.217*s,.086,.082],[1.221,1.006,.153*s,.008,.012]],
      [brass,ivory,white,gilt],.029)
    p.hull([[-1.178,1.06,.59*s,.006,.012],[-.918,.776,.509*s,.116,.152],
      [-.619,.665,.494*s,.175,.235]], [dark,garnet])
    p.box(-.915,.458,.274*s,.238,.065,.061,c.flag)
    for(let j=0;j<3;j++){
      p.frame(.656+j*.123,.37+j*.018,(.55-.067*j)*s,0,.496*s,-.316,()=>{
        p.box(0,0,0,.089,.156,.075,carbon,.016)
        p.box(0,-.05,.04*s,.05,.035,.017,gold)
      })
    }
  }
  for(const s of sides){
    p.box(-1.037,.494,.142*s,.029,.298,.25,carbon,.012)
    p.box(-1.057,.489,.142*s,.022,.235,.161,wine)
    for(let i=0;i<4;i++)p.box(-1.068,.419+i*.05,s*.142,.012,.023,.147,i===3?glow:brass)
    p.box(-1.052,.595,.268*s,.042,.177,.054,ivory)
  }
  p.box(-1.054,.519,0,.055,.356,.056,brass,.011)
  // Tiered bridge with a warm, unbroken line of luminous glazing.
  p.stack(-.32,.638,0,[[0,1.237,.694],[.09,1.147,.664],[.236,.787,.529,.006],
    [.28,.802,.557,.01],[.322,.816,.56,.017],[.336,.835,.573,.017],
    [.413,.692,.476,-.018]], [dark,gun,brass,jet,gold,dark,slate],.097)
  for(const s of sides){
    for(let i=0;i<4;i++)p.box(-.496+i*.142,.938,s*.281,.104,.03,.021,glow)
    p.box(.105,.939,s*.1,.02,.033,.166,c.light)
    p.box(-.319,1.057,s*.191,.687,.044,.076,garnet,.019)
    // Paired horn arches around a suspended bell.
    for(const x of [-.489,-.164]){
      p.stack(x,.989,s*.212,[[0,.181,.178],[.138,.149,.144,-.008,.042*s],
        [.315,.098,.093,-.067,.087*s],[.429,.059,.047,-.121,.121*s],
        [.556,.008,.008,-.23,.109*s]], [dark,garnet,gun,ivory],.03)
      p.box(x-.028,1.15,s*.325,.09,.045,.023,gold)
    }
  }
  for(const x of [-.563,-.243]){
    for(const s of sides)p.rod([x,1.325,s*.304],[x,1.353,s*.048],.026,gold,.032)
  }
  p.box(-.363,1.363,0,.468,.056,.132,dark,.02)
  p.box(-.363,1.387,0,.334,.029,.109,brass)
  const bell=new Part(p.root)
  bell.round(0,0,0,[[-.155,.136],[-.139,.139],[-.103,.102],[-.009,.077],[.014,.035]],
    [gilt,gold,brass,gold],10)
  bell.disc(0,-.169,0,.035,.049,glow)
  bell.finish('scan',-.332,1.331,0)
  p.rod([-.341,1.376,0],[-.341,1.504,0],.018,gold)
  sweep(p,-.341,1.458,0,.229,jet,lamp)
  // Enclosed battery, with a split faceplate and the sentry's cyclopean eye.
  p.round(.482,.64,0,[[0,.331,.313],[.066,.319,.31],[.098,.291,.283],[.153,.288,.274]],
    [jet,garnet,brass],10)
  p.hull([[.153,.821,0,.29,.166],[.33,.857,0,.519,.277],[.598,.854,0,.493,.264],
    [.772,.866,0,.33,.16]],[gun,dark,garnet],.061)
  for(const s of sides){
    p.stack(.414,.918,.2*s,[[0,.37,.121],[.073,.299,.11,-.043],[.206,.074,.052,-.197,.039*s],
      [.249,.009,.009,-.289,.051*s]],[gun,dark,ivory])
    p.rod([.649,.875,.092*s],[.982,.903,.092*s],.081,carbon,.065,8)
    p.rod([.914,.899,.092*s],[1.023,.907,.092*s],.085,brass,.08,8)
    p.rod([1.022,.907,.092*s],[1.03,.908,.092*s],.052,jet,.052,8)
    p.rod([1.027,.908,.092*s],[1.037,.909,.092*s],.027,lamp)
    p.box(.483,.855,.258*s,.223,.045,.026,scarlet)
  }
  p.hull([[.224,.984,0,.112,.052],[.564,1.002,0,.08,.037],[.798,.924,0,.03,.021]],gold,.008)
  p.gem(1.151,.609,0,.09,.205,.104,glow,5)
  // Branching conduits laid into the aft deck.
  for(const s of sides){
    p.box(-.838,.749,.217*s,.187,.043,.113,jet,.018)
    for(let j=0;j<3;j++)p.box(-.899+j*.06,.772,.218*s,.026,.019,.077,j===1?glow:brass)
    p.frame(-.313,.792,.295*s,.389*s,0,0,()=>{
      p.box(0,0,0,.389,.071,.024,dark,.006)
      for(let j=0;j<4;j++)p.box(-.142+j*.092,0,.018*s,.041,.036,.019,brass)
    })
  }
  for(const s of sides){
    p.hull([[.89,.414,.179*s,.127,.031],[1.095,.513,.094*s,.081,.046],
      [1.172,.555,.023*s,.015,.022]],gilt,.008)
  }
}

// 寒铁号 — brutalist reinforced icebreaker. Three red optics, clamped hoses
// and an early-warning drone repeat the silhouettes of the northern guard.
function ursus(p,c){
  const lead=0x464851, grey=0x686974, cold=0xa6acb3, ash=0xd2d3ce
  const amber=0xdc8931, signal=0xbd2f22
  p.stack(-.057,.143,0,[[0,1.856,.969],[.23,2.126,1.088],[.44,2.126,1.071],
    [.534,2.003,1.008]], [jet,carbon,lead,grey],.103)
  p.box(-1.109,.47,0,.062,.34,.768,jet,.029)
  for(let i=0;i<8;i++)p.box(-1.144,.497,(i-3.5)*.083,.014,.201,.043,i%4?lead:c.flag)
  for(const s of sides){
    // Four reinforced wheels on each segment, exposed triple armour tread.
    for(const [x,len] of [[-.513,.98],[.498,.93]]){
      const z=.471*s
      p.stack(x,.008,z,[[0,len-.238,.367],[.111,len,.374],[.292,len,.375],[.375,len-.16,.36]],
        [jet,jet,lead],.036)
      for(let j=0;j<4;j++){
        const u=x+(j-1.5)*.197
        p.rod([u,.178,.642*s],[u,.178,.672*s],.096,grey,.096,10)
        p.rod([u,.178,.672*s],[u,.178,.684*s],.081,carbon,.078,10)
        p.rod([u,.178,.684*s],[u,.178,.692*s],.043,j===0||j===3?signal:lead,.043)
      }
      for(let j=0;j<6;j++)p.box(x+(j-2.5)*.127,.042,.647*s,.107,.052,.042,lead)
      p.box(x,.315,.608*s,len-.03,.102,.19,grey,.036)
      p.box(x,.304,.695*s,len-.091,.053,.022,carbon)
      for(let j=0;j<4;j++)p.box(x+(j-1.5)*.2,.298,.711*s,.166,.073,.038,j===1?signal:lead,.012)
    }
    // Ice deflectors and an inset forward lamp.
    p.hull([[.683,.399,.304*s,.56,.368],[.968,.365,.333*s,.584,.436],
      [1.075,.349,.245*s,.448,.419],[1.203,.212,.103*s,.159,.181]],
      [lead,grey,cold],.039)
    p.frame(1.121,.281,.263*s,0,.535*s,-.42,()=>{
      p.box(0,0,0,.121,.257,.34,carbon,.018)
      for(let j=0;j<3;j++){
        p.box(.062,0,(j-1)*.107,.033,.221,.078,j===0?signal:ash)
        p.box(.075,-.092,(j-1)*.107,.033,.047,.089,lead)
      }
    })
    p.frame(.93,.394,.664*s,0,.211*s,-.24,()=>{
      p.box(0,0,0,.117,.254,.031,lead)
      for(let j=0;j<3;j++)p.box(0,j*.065-.062,.021*s,.082,.031,.016,j===0?amber:jet)
    })
    p.hull([[.769,.569,.256*s,.286,.147],[.979,.574,.256*s,.276,.151],
      [1.138,.522,.182*s,.127,.092]],carbon,.024)
    flares(p,1.12,.525,.178*s,c.light)

    // Sloped armoured pauldrons with a red parade stripe and rank chevrons.
    p.stack(-.021,.328,.52*s,[[0,1.883,.314],[.131,2.032,.378],[.185,2.032,.378],
      [.29,1.996,.367],[.356,1.845,.34]], [carbon,signal,lead,grey,cold],.066)
    p.stack(.464,.51,.555*s,[[0,.802,.322],[.158,.798,.322],
      [.267,.608,.275,-.024,-.015*s]], [lead,cold,lead],.049)
    p.stack(.441,.691,.55*s,[[0,.176,.311],[.085,.132,.277,-.034,-.01*s]],signal,.018)
    p.box(.402,.788,.547*s,.117,.022,.247,signal)
    p.box(.453,.628,.724*s,.552,.104,.027,jet)
    for(let j=0;j<5;j++){
      p.frame(.256+j*.097,.614,.741*s,0,0,.41,()=>{
        p.box(0,0,0,.046,.098,.019,j<2?amber:grey)
      })
    }
    p.box(.89,.585,.66*s,.099,.151,.122,carbon,.018)
    p.box(.938,.602,.668*s,.031,.046,.081,lamp)
    p.box(.894,.602,.728*s,.062,.046,.018,lamp)
    p.box(.12,.42,.711*s,.33,.205,.058,carbon,.023)
    for(let j=0;j<3;j++){
      p.box(.016+j*.108,.438,.743*s,.073,.096,.039,grey)
      p.box(.016+j*.108,.459,.762*s,.058,.025,.013,j===1?lamp:jet)
    }
    // Looping pipes of the mask's rebreather.
    conduit(p,[[-.895,.552,.661*s],[-.866,.432,.727*s],[-.647,.405,.745*s],
      [-.322,.423,.742*s],[-.214,.562,.725*s],[-.21,.683,.635*s]],.043,jet,8)
    for(const x of [-.745,-.528,-.36]){
      p.box(x,.419,.732*s,.043,.109,.1,grey,.015)
      p.box(x,.419,.785*s,.029,.041,.012,amber)
    }
    p.box(-.596,.605,.69*s,.449,.102,.059,carbon)
    p.box(-.596,.607,.726*s,.351,.045,.019,c.light)
    p.box(-.561,.688,.54*s,.48,.042,.208,jet)
    for(let i=0;i<6;i++)p.box(-.735+.069*i,.716,.542*s,.039,.022,.188,grey)
    aft(p,-1.008,.46,.507*s,.15,lead,lamp)
    // Pairs of broad, slotted thermal chimneys.
    p.stack(-.753,.674,.287*s,[[0,.354,.269],[.194,.272,.19,-.035],[.303,.268,.19,-.035],
      [.387,.269,.19,-.035],[.418,.222,.174,-.036]],[carbon,signal,lead,grey,jet],.047)
    for(let j=0;j<3;j++)p.box(-.847+j*.059,1.1,.287*s,.03,.022,.122,j===1?lamp:lead)
    p.rod([-.913,.73,.213*s],[-.913,1.27,.213*s],.02,lead,.007)
    p.disc(-.913,1.253,.213*s,.014,.042,lamp)
  }
  // Brutalist masked command deck, inset monocular triad under the visor.
  p.stack(-.312,.628,0,[[0,.77,.806],[.117,.817,.747],[.254,.666,.623,.031],
    [.316,.617,.621,.029],[.449,.612,.665,.017],[.575,.469,.533,-.011],
    [.585,.436,.484,-.014]], [carbon,lead,grey,jet,grey,ash,lead],.1)
  p.box(.011,1.024,0,.105,.175,.362,carbon,.024)
  p.box(.024,1.115,0,.097,.039,.431,cold,.017)
  for(let k=-1;k<2;k++){
    p.box(.071,1.022,k*.114,.029,.151,.097,jet,.013)
    p.box(.088,1.023,k*.114,.011,.114,.052,lamp)
    p.box(.096,1.048,k*.114,.011,.05,.018,gilt)
  }
  for(const s of sides){
    for(let j=0;j<3;j++){
      p.box(-.403+j*.116,1.018,.337*s,.093,.049,.019,lamp)
      p.box(-.403+j*.116,.852,.353*s,.061,.023,.029,c.light)
    }
    conduit(p,[[-.649,.869,.263*s],[-.617,1.115,.398*s],[-.491,1.23,.415*s],
      [-.322,1.264,.337*s],[-.184,1.185,.188*s]],.047,carbon,8)
    p.box(-.607,1.119,.401*s,.092,.067,.111,cold,.019)
    p.box(-.437,1.245,.392*s,.057,.109,.103,signal,.019)
    p.box(-.079,.893,.353*s,.16,.162,.126,lead,.028)
    p.box(-.077,.888,.423*s,.102,.054,.028,amber)
  }
  // Recessed twin artillery banks on the forward deck.
  p.disc(.384,.689,0,.353,.093,carbon,12)
  p.disc(.384,.746,0,.318,.032,signal,12)
  p.stack(.372,.756,0,[[0,.521,.601],[.147,.529,.614],
    [.218,.382,.473,-.04]], [lead,cold,grey],.063)
  for(const s of sides){
    p.box(.28,.967,.14*s,.175,.047,.136,carbon,.016)
    p.box(.282,.994,.14*s,.121,.018,.089,signal)
    p.box(.371,.848,.326*s,.296,.101,.044,jet,.017)
    p.box(.373,.861,.349*s,.225,.04,.009,lamp)
    p.frame(.579,.868,.132*s,0,0,.202,()=>{
      p.box(.052,0,0,.258,.178,.209,carbon,.027)
      p.rod([.109,0,0],[.421,0,0],.081,grey,.063,8)
      p.box(.345,0,0,.083,.157,.168,signal,.017)
      p.hull([[.37,0,0,.16,.153],[.469,0,0,.176,.181],[.583,0,0,.17,.157]],
        [lead,grey],.036)
      p.box(.584,0,0,.02,.115,.114,jet)
      p.box(.596,0,0,.013,.053,.063,lamp)
    })
  }
  spotter(p,cold,grey,signal,lead)
}
function spotter(hull,cold,grey,signal,lead){
  // Use the same floating offset as the rotors, leaving the cradle on the deck.
  const p=new Part(hull.root)
  hull.box(-.359,1.221,0,.302,.058,.331,carbon,.021)
  hull.box(-.362,1.253,0,.177,.027,.266,cold)
  p.frame(0,-1.39,0,0,0,0,()=>{
    p.hull([[-.651,1.374,0,.076,.069],[-.49,1.392,0,.191,.161],[-.286,1.386,0,.175,.153],
      [-.203,1.36,0,.111,.089]],[carbon,signal,lead],.026)
    p.box(-.196,1.36,0,.036,.059,.083,jet)
    p.box(-.172,1.361,0,.023,.033,.049,lamp)
    for(const s of sides){
      p.rod([-.405,1.389,.035*s],[-.433,1.439,.279*s],.033,jet,.027)
      p.disc(-.437,1.421,.286*s,.047,.106,carbon)
      p.disc(-.437,1.397,.286*s,.049,.024,lamp)
      const prop=new Part(hull.root)
      prop.disc(0,0,0,.031,.039,grey)
      for(const side of sides){
        prop.box(.107*side,0,0,.158,.018,.039,jet)
        prop.box(.193*side,0,0,.035,.019,.041,scarlet)
      }
      prop.finish(s<0?'rotorL':'rotorR',-.437,1.515,.286*s)
    }
  })
  p.finish('float',0,1.422,0)
}

// 金桂号. The black undercarriage supports the stepped white barding,
// a pair of tournament shields and the raised command deck aft.
function kazimierz(p,c){
  const {ink,coal,iron,slate,steel,silver,ivory,scarlet,red,blood,brass,gold,fire}=knightColors
  p.hull([[-1.12,.395,0,.754,.345],[-.962,.404,0,1.104,.46],
    [.672,.424,0,1.06,.493],[1.058,.437,0,.686,.423],[1.234,.507,0,.146,.261]],
    [iron,coal,iron,ink],.067)
  p.hull([[-1.081,.636,0,.948,.082],[-.867,.687,0,1.068,.127],
    [.599,.677,0,1.015,.109],[1.019,.639,0,.63,.091],[1.217,.671,0,.137,.078]],
    [coal,slate,coal,steel],.033)
  for(const s of sides){
    // Exposed skirt rail and two independent track housings per side.
    crawler(p,-.57,.464*s,.892,.321,brass)
    crawler(p,.392,.464*s,.92,.321,brass)
    p.box(-.078,.266,.492*s,1.971,.114,.344,ink,.045)
    p.box(-.077,.28,.665*s,1.851,.029,.021,slate)
    for(const x of [-.563,.396]){
      p.box(x,.224,.643*s,.729,.044,.039,coal,.009)
      for(const u of [-.279,0,.279])p.box(x+u,.224,.666*s,.052,.032,.014,brass)
    }
    // Aft service deck. Three overlapping plates echo the knight's fauld.
    p.stack(-.59,.305,.49*s,[[0,.966,.33],[.323,.991,.342],
      [.482,.879,.281,-.026,-.012*s]],[coal,iron,steel],.049)
    p.box(-.694,.374,.663*s,.684,.08,.032,ink,.012)
    for(let i=0;i<5;i++)p.box(-.939+.116*i,.382,.683*s,.088,.03,.012,i===0?gold:c.light)
    for(let i=0;i<3;i++){
      const x=-.93+i*.229,z=(.654+i*.018)*s
      p.stack(x,.434,z,[[0,.196,.064],[.049,.259,.092],
        [.215,.271,.076,.045],[.319,.192,.059,.104,-.107*s]],
        [slate,i===1?red:steel,i===1?scarlet:silver,ivory],.019)
      p.box(x+.018,.491,z+.047*s,.192,.019,.012,i===1?gold:iron)
      p.rod([x+.016,.603,z],[x+.016,.603,z+.056*s],.021,i===1?gold:slate,.021,6)
    }
    aft(p,-1.056,.442,.472*s,.137,iron,glow)
    p.box(-1.066,.66,.405*s,.088,.123,.208,ink,.017)
    p.box(-1.113,.667,.405*s,.019,.051,.162,fire)
    // Slotted vents on the two raised aft housings.
    p.stack(-.866,.694,.424*s,[[0,.39,.303],[.127,.371,.291,-.023],
      [.303,.284,.234,-.068],[.353,.278,.221,-.072]],
      [coal,iron,brass,ink],.038)
    p.box(-.938,1.05,.424*s,.23,.018,.166,ink,.022)
    for(let j=0;j<4;j++)p.box(-1.016+j*.052,1.064,.424*s,.024,.012,.143,slate)
    for(let j=0;j<3;j++)p.box(-.933,.838+j*.041,.569*s-j*.006*s,.186,.018,.015,ink)
    p.box(-1.087,.89,.42*s,.027,.163,.129,coal)
    p.box(-1.105,.9,.42*s,.016,.047,.095,c.light)

    // High forward shoulders, wrapping over the glacis in broad folds.
    p.hull([[-.289,.498,.51*s,.17,.382],[.052,.544,.525*s,.346,.477],
      [.542,.556,.505*s,.368,.491],[.839,.516,.447*s,.307,.405],
      [1.053,.489,.289*s,.235,.31],[1.164,.512,.152*s,.116,.225]],
      [iron,steel,silver,steel,iron],.064)
    p.hull([[-.18,.731,.482*s,.143,.089],[.096,.784,.49*s,.308,.154],
      [.524,.781,.478*s,.302,.148],[.836,.667,.433*s,.235,.053]],
      [steel,silver,ivory],.028)
    // Enamel band over the shoulder and recessed marker lights.
    // One uninterrupted strip follows the sloped shoulder to the skirt.
    const band=[[.648,.324,.074],[.701,.324,.074],[.701,.743,0],[.648,.797,0],
      [.648,.841,0],[.623,.868,0],[.352,.868,0],[.328,.84,0],[.328,.732,0]]
    p.loft([0,1].map(i=>(s===1?band:band.slice().reverse()).map(
      ([z,y,shift])=>[.304+.125*i+shift,y,z*s]
    )),scarlet)
    plate(p,.7*s,.033,ink,[[.391,.564],[.626,.543],[.591,.438],[.363,.457]])
    for(let j=0;j<3;j++){
      p.frame(.425+.067*j,.51-.007*j,.72*s,0,0,-.369,()=>{
        p.box(0,0,0,.037,.067,.011,c.light)
      })
    }
    p.hull([[.171,.31,.606*s,.161,.073],[.613,.31,.599*s,.178,.073],
      [.889,.327,.466*s,.205,.094],[1.132,.397,.209*s,.153,.058]],
      [iron,coal,slate],.016)
    // A stepped, brass-edged visor wraps around the bow as well.
    p.hull([[.575,.535,.641*s,.111,.123],[.812,.521,.558*s,.162,.165],
      [1.042,.533,.354*s,.176,.153],[1.208,.563,.128*s,.119,.108]],
      [iron,coal,ink],.017)
    p.hull([[.575,.48,.672*s,.068,.032],[.812,.448,.612*s,.074,.034],
      [1.042,.466,.415*s,.076,.034],[1.208,.516,.161*s,.072,.03]],brass,.007)
    p.hull([[.809,.537,.623*s,.043,.039],[.913,.532,.539*s,.055,.05],
      [1.036,.539,.421*s,.061,.042]],glow,.009)
    p.hull([[.614,.654,.558*s,.218,.132],[.828,.639,.486*s,.304,.145],
      [1.065,.628,.314*s,.225,.137],[1.218,.667,.12*s,.142,.136]],
      [steel,silver,ivory],.027)
    // The downward shield point repeats the cut of a tournament tabard.
    tourneyShield(p,s)
  }
  p.box(-1.118,.482,0,.089,.324,.502,ink,.018)
  for(let i=0;i<5;i++)p.box(-1.165,.389+.049*i,0,.02,.023,.446,i===4?brass:slate)
  p.box(-1.178,.49,0,.034,.299,.067,coal)
  for(const s of sides)p.box(-1.131,.507,s*.255,.108,.35,.053,steel,.008)
  // A central red keel guard and gold ridge bind the two halves of the bow.
  p.stack(1.193,.297,0,[[0,.071,.099],[.111,.123,.232],[.32,.156,.25],
    [.433,.158,.231],[.469,.106,.216,-.027]],[iron,blood,red,scarlet],.028)
  p.stack(1.254,.343,0,[[0,.031,.018],[.147,.063,.077],[.323,.052,.064],
    [.376,.018,.015,-.021]],[brass,gold,ivory],.006)
  tourneyDeck(p,c)
}

function tourneyShield(p,s){
  const {ink,steel,silver,scarlet,red,brass,gold,ivory}=knightColors
  const path=[[-.29,.191],[-.188,.269],[.188,.269],[.29,.191],[.23,-.068],[0,-.266],[-.23,-.068]]
  const panel=(scale,z,d,color)=>plate(p,z*s,d,color,path.map(([x,y])=>[x*scale-.083,y*scale+.54]))
  panel(1,.689,.092,ink)
  panel(.947,.738,.023,steel)
  panel(.872,.755,.018,silver)
  panel(.715,.771,.018,brass)
  panel(.66,.784,.012,red)
  for(const side of sides){
    const mark=(color,points,z=.797)=>plate(p,z*s,.016,color,points.map(([x,y])=>[-.083+side*x,.54+y]))
    // Folded red field, paired laurel sprigs and the gilt central chevron.
    if(side===1)mark(scarlet,[[0,-.169],[.149,-.043],[.187,.124],[.121,.171],[0,.171]],.786)
    mark(gold,[[.013,-.09],[.118,.071],[.148,.081],[.073,-.061]])
    mark(gold,[[.084,-.039],[.141,.029],[.147,-.014],[.057,-.082]])
    mark(ivory,[[.01,.027],[.074,.099],[.029,-.003]])
  }
  plate(p,.801*s,.013,gold,[[-.083,.697],[-.041,.616],[-.083,.542],[-.125,.616]])
  plate(p,.809*s,.008,ivory,[[-.083,.697],[-.041,.616],[-.083,.602]])
}

// The bridge glazing forms the same red V as the Bloodboil visor. The
// roof is set back so that the walkway and forward turret read from above.
function tourneyDeck(p,c){
  const {ink,coal,iron,slate,steel,silver,ivory,scarlet,red,blood,brass,gold,fire}=knightColors
  p.stack(-.388,.672,0,[[0,.991,.865],[.124,.974,.88],
    [.252,.791,.745,-.013],[.297,.764,.726,-.019]],
    [ink,iron,coal,slate],.104)
  for(const s of sides){
    p.box(-.353,.854,.408*s,.53,.103,.054,ink,.021)
    for(let j=0;j<5;j++)p.box(-.563+.104*j,.858,.437*s,.074,.042,.014,c.light)
    p.box(-.359,.932,.385*s,.625,.044,.072,brass,.015)
    p.frame(-.532,.8,.535*s,0,0,0,()=>{
      p.box(0,0,0,.302,.033,.163,coal,.015)
      for(let j=0;j<4;j++)p.box(-.103+j*.068,.022,0,.032,.016,.125,slate)
    })
  }
  p.stack(-.406,.944,0,[[0,.693,.657],[.117,.786,.736,-.019],
    [.205,.815,.756,-.037],[.302,.69,.628,-.068],[.376,.494,.459,-.053]],
    [steel,ink,steel,silver,ivory],.133)
  p.hull([[-.422,1.097,0,.664,.238],[-.126,1.085,0,.738,.237],
    [.051,1.076,0,.571,.182],[.148,1.065,0,.213,.149]],
    [iron,ink,coal],.049)
  for(const s of sides){
    // Flared temple guards and brass hinge plates.
    p.stack(-.502,1.012,.334*s,[[0,.218,.145],[.135,.322,.17,-.024],
      [.247,.277,.135,-.05,.029*s],[.395,.042,.031,-.204,.099*s]],
      [iron,steel,silver,ivory],.029)
    for(const [z,r,col] of [[.448,.139,coal],[.461,.105,brass],[.47,.066,gold],[.477,.032,iron]]){
      p.rod([-.46,1.092,.345*s],[-.46,1.092,z*s],r,col,r,8)
    }
    p.hull([[-.45,1.23,.221*s,.232,.102],[-.168,1.227,.224*s,.314,.171],
      [.048,1.191,.147*s,.279,.147],[.179,1.134,.056*s,.092,.064]],
      [silver,ivory,silver],.03)
    p.hull([[-.33,1.103,.367*s,.048,.041],[-.116,1.1,.377*s,.046,.052],
      [.054,1.071,.294*s,.044,.05],[.156,1.046,.086*s,.023,.026]],fire,.007)
    p.hull([[-.367,1.046,.33*s,.112,.13],[-.149,.99,.338*s,.118,.157],
      [.064,.969,.226*s,.129,.125],[.123,.99,.087*s,.036,.068]],
      [slate,steel,silver],.02)
    p.frame(-.184,.998,.392*s,0,0,-.49,()=>{
      for(let i=0;i<3;i++)p.box(-.057+i*.053,0,0,.021,.068,.047,iron)
    })
  }
  p.hull([[-.449,1.273,0,.159,.118],[-.207,1.292,0,.197,.129],
    [.118,1.188,0,.133,.152],[.198,1.052,0,.045,.092]],
    [steel,silver,iron],.02)
  // A single red crest on a transverse brass pin. Its whole moving section
  // clears the roof, with the two socket cheeks outside its swing plane.
  p.box(-.459,1.324,0,.251,.048,.22,coal,.019)
  for(const s of sides){
    p.stack(-.46,1.333,s*.092,[[0,.186,.045],[.064,.142,.045],[.104,.072,.04]],brass,.01)
    p.rod([-.46,1.397,.103*s],[-.46,1.397,.136*s],.032,gold,.032)
  }
  p.rod([-.46,1.397,-.1],[-.46,1.397,.1],.029,ink)
  const plume=new Part(p.root)
  plume.hull([[-.72,.268,0,.014,.014],[-.485,.231,0,.095,.134],
    [-.223,.155,0,.133,.165],[-.053,.064,0,.113,.129],[.033,.003,0,.095,.067]],
    [scarlet,red,blood,red],.014)
  plume.hull([[-.654,.114,0,.013,.011],[-.455,.123,0,.064,.109],
    [-.217,.083,0,.095,.105],[-.029,.007,0,.086,.071]],
    [red,scarlet,red],.018)
  plume.finish('plume',-.46,1.397,0)
  // Recessed forward deck and armoured casemate.
  p.round(.516,.708,0,[[0,.334,.3],[.061,.332,.288],[.093,.3,.265]],
    [ink,brass,coal],10)
  p.hull([[.259,.861,0,.388,.117],[.378,.877,0,.527,.218],
    [.595,.871,0,.548,.199],[.754,.857,0,.435,.146]],
    [iron,steel,coal],.049)
  p.box(.487,.976,0,.259,.029,.273,ink,.04)
  for(let j=0;j<3;j++)p.box(.405+j*.076,.997,0,.04,.017,.205,slate)
  for(const s of sides){
    p.hull([[.237,.899,.201*s,.097,.129],[.359,.925,.223*s,.122,.198],
      [.659,.916,.238*s,.118,.175],[.802,.888,.215*s,.08,.091]],
      [slate,silver,steel],.023)
    p.box(.459,.925,.292*s,.148,.077,.031,red,.009)
    p.box(.459,.926,.311*s,.089,.018,.013,gold)
    p.hull([[.637,.875,.118*s,.164,.163],[.856,.89,.121*s,.149,.151],
      [1.019,.904,.121*s,.114,.128],[1.169,.921,.121*s,.122,.147]],
      [iron,coal,steel],.031)
    p.box(1.025,.91,.121*s,.057,.153,.143,brass,.014)
    p.box(1.174,.923,.121*s,.027,.118,.108,ink,.009)
    p.box(1.193,.923,.121*s,.013,.047,.077,fire)
  }
}

// 远星号 — split laboratory hull, asymmetric control island, a levitating
// Dor-shaped power cell and the accordion plating of R-series armour.
function columbia(p,c){
  const milk=0xf4ecde, ochre=0xd65b2b, teal=0x108e91, mint='+#24efca', ice='+#92fff6'
  p.box(-.297,.398,0,1.372,.286,.984,blue,.048)
  p.box(-.332,.52,0,1.331,.146,.86,slate,.043)
  p.box(-.265,.606,0,1.373,.043,.814,ivory,.026)
  p.box(-.919,.471,0,.217,.416,.715,carbon,.037)
  p.box(-1.033,.47,0,.019,.207,.544,jet)
  for(let i=0;i<8;i++){
    p.box(-1.048,.477,(i-3.5)*.064,.009,.176,.038,i%3===0?mint:teal)
  }
  for(const s of sides){
    // Heavy segmented drives under the smooth ceramic shell.
    crawler(p,-.554,.423*s,.84,.299,ochre)
    crawler(p,.437,.423*s,.81,.299,teal)
    p.hull([[-1.094,.407,.483*s,.213,.259],[-.928,.417,.483*s,.371,.419],
      [.723,.41,.491*s,.368,.396],[1.041,.401,.4*s,.314,.334],
      [1.143,.422,.377*s,.204,.24]], [slate,blue,slate,blue],.047)
    p.box(-.115,.308,.651*s,1.635,.053,.066,teal,.022)
    p.box(-.115,.306,.683*s,1.534,.018,.013,mint)
    aft(p,-1.08,.413,.484*s,.142,teal,mint)
    p.stack(-.664,.42,.468*s,[[0,.821,.436],[.201,.821,.436],[.304,.749,.407],
      [.332,.726,.402]], [milk,ivory,ochre,milk],.074)
    p.box(-.701,.751,.474*s,.476,.035,.246,jet,.017)
    for(let j=0;j<6;j++)p.box(-.886+j*.074,.776,.474*s,.041,.038,.219,j===4?ochre:slate)
    p.box(-.631,.545,.691*s,.471,.111,.031,carbon)
    for(let k=0;k<4;k++)p.box(-.774+.091*k,.551,.709*s,.067,.057,.014,k===0?mint:c.light)
    p.box(-.342,.531,.691*s,.048,.18,.023,ochre)
    p.box(-.889,.403,.633*s,.163,.097,.154,ochre,.016)
    // Articulated inlet manifold flanked by flexible coupling rings.
    p.rod([-.376,.539,.495*s],[.218,.539,.495*s],.194,jet,.194,10)
    for(let j=0;j<4;j++){
      const x=-.258+j*.105
      p.rod([x,.526,.495*s],[x+.071,.526,.495*s],.214,j===1?teal:edge,.212,10)
      p.rod([x-.018,.526,.495*s],[x-.004,.526,.495*s],.201,j===1?mint:glow,.201,10)
    }
    // Opening channel for the crystal's sliding carrier.
    p.hull([[.133,.509,.451*s,.361,.28],[.324,.552,.462*s,.469,.462],
      [.766,.547,.45*s,.419,.443],[.916,.511,.412*s,.379,.358],
      [1.125,.505,.365*s,.312,.301]],[ivory,milk,ochre,milk],.069)
    p.hull([[.701,.572,.452*s,.343,.058],[1.05,.554,.381*s,.364,.067],
      [1.171,.555,.355*s,.187,.068]],[blue,carbon],.014)
    flares(p,1.159,.553,.356*s,c.light)
    p.box(.504,.51,.677*s,.317,.243,.052,ivory,.014)
    for(let j=0;j<3;j++){
      const x=.435+j*.071
      p.frame(x,.526,.715*s,0,0,-.496,()=>{
        p.box(0,0,0,.038,.114,.025,j===0?ochre:blue)
      })
    }
    p.box(.456,.773,.453*s,.285,.038,.195,carbon,.015)
    p.box(.456,.796,.453*s,.202,.025,.151,ochre,.011)
    for(let j=0;j<3;j++)p.box(.406+j*.049,.813,.455*s,.031,.018,.069,milk)
    // Forked energy projector with short ceramic irises.
    p.frame(.667,.763,.261*s,0,.102*s,.108,()=>{
      p.hull([[-.506,-.084,0,.186,.169],[-.305,.016,0,.194,.195],[.191,.054,0,.132,.12],
        [.426,.019,0,.085,.08]], [slate,carbon,slate],.021)
      p.hull([[-.31,.084,0,.144,.094],[-.117,.108,0,.143,.098],[.411,.071,0,.063,.036]],
        [teal,milk],.019)
      p.box(.314,.021,0,.333,.072,.144,teal,.012)
      p.box(.309,.018,.071*s,.28,.026,.018,mint)
      p.box(.484,.035,0,.021,.071,.091,ice)
    })
  }
  // A low optical bench with a floating faceted cell in a ring of contacts.
  p.box(.482,.46,0,.81,.112,.441,jet,.033)
  p.box(.484,.523,0,.808,.027,.359,teal,.012)
  p.round(.416,.516,0,[[0,.282,.28],[.124,.214,.218],[.162,.229,.227],
    [.214,.242,.238],[.261,.221,.215]], [slate,teal,mint,carbon,jet],12)
  p.disc(.416,.783,0,.167,.019,mint,12)
  stone(p,.419,1.064,0,.154,.427,teal,ice)
  const gyroscope=new Part(p.root)
  for(let j=0;j<6;j++)gyroscope.frame(0,0,0,0,j*pi/3,0,()=>{
    gyroscope.box(.206,0,0,.029,.041,.113,j%2===0?mint:gold,.009)
  })
  gyroscope.finish('radar',.419,.977,0)
  // Offset bridge with the same vertical radiator vanes as the armour.
  p.stack(-.469,.612,-.076,[[0,.857,.694],[.106,.833,.682],[.192,.705,.628,-.054],
    [.255,.69,.632,-.056],[.303,.681,.621,-.051],[.436,.579,.568,-.091]],
    [milk,ivory,jet,teal,milk],.073)
  for(const s of sides){
    for(let k=0;k<4;k++)p.box(-.72+.132*k,.836,-.076+.317*s,.094,.032,.019,c.light)
    p.box(-.44,.745,-.074+.349*s,.318,.061,.04,ochre)
  }
  p.box(-.175,.838,-.073,.039,.061,.445,jet)
  p.box(-.143,.838,-.073,.029,.031,.384,mint)
  p.stack(-.523,1.019,-.071,[[0,.505,.527],[.097,.578,.575],
    [.119,.552,.557],[.27,.453,.488,-.041]],[carbon,ochre,slate],.057)
  for(let k=0;k<5;k++){
    const z=-.291+.111*k
    p.stack(-.515,1.105,z,[[0,.606,.084],[.18,.556,.084,-.022],
      [.217,.48,.083,-.057]], [ivory,milk,china],.021)
  }
  p.box(-.206,1.093,-.068,.054,.081,.43,carbon)
  p.box(-.176,1.094,-.068,.023,.029,.381,glow)
  // Optical array on the starboard shoulder.
  p.box(-.611,.85,.362,.372,.298,.202,milk,.034)
  for(const [r,z,col] of [[.134,.471,blue],[.098,.492,slate],[.069,.508,jet],[.05,.511,glow]]){
    p.rod([-.6,.899,.43],[-.6,.899,z],r,col,r,10)
  }
  p.box(-.572,1.051,.361,.096,.171,.094,carbon,.012)
  p.rod([-.588,1.083,.354],[-.698,1.479,.354],.019,slate,.009)
  p.disc(-.698,1.478,.354,.019,.043,lamp,6)
  p.box(-.14,.808,.279,.228,.304,.219,ochre,.019)
  p.box(-.138,.81,.39,.144,.192,.023,blue)
  for(let j=0;j<3;j++)p.box(-.139,.757+j*.05,.403,.089,.024,.015,mint)
  // Port-side data mast, deliberately offset from the fins.
  p.box(-.906,.811,-.325,.173,.419,.197,carbon,.022)
  p.box(-.899,1.021,-.325,.169,.09,.195,ochre,.022)
  p.rod([-.891,1.045,-.325],[-.891,1.371,-.325],.039,milk,.016)
  const strip=new Part(p.root)
  strip.box(0,0,0,.097,.069,.427,blue,.016)
  strip.box(.051,0,0,.015,.041,.303,mint)
  strip.finish('scan',-.89,1.358,-.325)
  p.disc(-.891,1.407,-.325,.029,.046,glow)
}

const constructors={kazdel,ursus,kazimierz,columbia}
export function vessel(root,style,c) {
  const p=new Part(root)
  constructors[style](p,c)
  p.finish('chassis')
}
