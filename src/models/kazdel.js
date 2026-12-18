import {Part,pi,sides} from './mesh.js'

// local X points forward, +Z is the near arm. The regiments use their own
// metals, cloth bands and masks. Team identification stays on the tile ring.
const coal=0x141621,ink=0x252936,iron=0x494f5d,silver=0x999fa8,rim=0xd3d7de
const ash=0x87838a,ivory=0xeeeae3,snow=0xfff9ed,red=0xb5202c,ox=0x551b24,wine=0x320f20
const brass=0xb88040,gold=0xffc959,grey=0x6a7080,teal=0x049375
const amber='+#ffb82f',scarlet='+#ff3926',purple='+#b053ff',jade='+#13ce9d'
const line=(p,pts,rad,palette)=>{
  for(let i=1;i<pts.length;i++)p.rod(pts[i-1],pts[i],rad[i-1],palette[(i-1)%palette.length],rad[i],6)
}
function horn(p,s,x,y,z,style){
  const long=style==='spire',hook=style==='hook',flat=style==='sweep'
  const pts=[[x,y,z*s],[x-.027,y+.061,(z+.078)*s],
    [x-(hook?.128:.072),y+(flat?.058:.16),(z+(flat?.224:.126))*s],
    [x-(hook?.247:flat?.145:.019),y+(long?.366:flat?.048:hook?.119:.235),(z+(flat?.336:.182))*s]]
  line(p,pts,[.074,.066,.04,.002],flat?[iron,brass,grey]:[iron,long?red:grey,coal])
}
function hood(p,no,bulk){
  const h=bulk?.27:.32,w=bulk?.545:.5
  p.stack(-.047,0,0,[[-.055,w,.49],[.162,w+.045,.541],[h,w,.488,-.013],[h+.123,.215,.315,-.083],
    [h+.19,.05,.097,-.167]],[silver,ivory,snow,rim],.113)
  p.stack(bulk?.203:.159,.019,0,[[0,.128,.162],[.083,.184,.32],[.225,.161,.361],[.303,.101,.157,-.026]],[wine,ox,wine],.057)
  for(const s of sides){
    p.stack(.227,0,s*.166,[[-.12,.061,.056,-.001,-.027*s],[.087,.073,.071,.005,.013*s],
      [.263,.082,.079,-.011,-.016*s],[.384,.046,.062,-.092,-.124*s]],[ash,ivory,snow],.015)
    if(no!==7&&no!==11)horn(p,s,-.007,.195,.197,bulk?'sweep':'short')
    if(no===7||no===13)p.hull([[-.464,.175,.145*s,.009,.009],[-.243,.19,.183*s,.12,.28],[.073,.202,.208*s,.096,.25]],[rim,snow],.015)
  }
  if(no===4||no===7){
    for(const side of sides){
      p.rod([.249,.197,side*.121],[.256,.159,.036*side],.011,0xfb8749,.007)
      p.rod([-.185,.114,.203*side],[-.261,.254,.151*side],.018,brass)
    }
  }
  if(no===11||no===13){
    for(let i=-2;i<=2;i++){
      const end=(i%2===0?-.099:-.18)
      p.stack(.265,0,i*.062,[[end,.026,.014,.045],[.138,.053,.063],[.292,.051,.077,-.036]], [ivory,rim],.007)
      p.gem(.298,.107,.063*i,.017,.044,.027,no===13?purple:ox,4)
    }
  }
  if(no===10||no===11){
    for(const s of sides){
      const a=[.188,.103,s*.113],b=[.331,.22,s*.278],c=[.275,.139,s*.437],d=[.158,.133,s*.515]
      line(p,[a,b,c,d],[.052,.046,.033,.005],[ox,red,ox])
      p.gem(...b,.102,.09,.095,red,6)
    }
  }
  if(no===12){
    for(let i=-1;i<=1;i++)p.gem(.301,.14+i*.039,i*.056,.04,.078,.036,scarlet,4)
  }
}
function mask(p,no){
  const scout=no===1,cent=no===6||no===14,blade=no===8,lance=no===2
  const shell=lance?grey:cent?iron:ink
  const col=scout?scarlet:cent?rim:jade
  if(no===5){
    p.round(-.031,.013,0,[[-.019,.232,.255],[.138,.284,.269],[.338,.186,.21,-.047],[.436,.065,.074,-.097]], [coal,ink,iron],8)
    p.gem(.22,.166,0,.14,.3,.307,coal)
    p.stack(.269,.11,0,[[0,.047,.093],[.167,.069,.151],[.335,.036,.033,-.078]],[brass,gold],.015)
    p.gem(.316,.212,0,.051,.077,.062,amber,5)
    for(const s of sides){
      p.rod([.02,.145,.158*s],[-.163,.14,.439*s],.089,coal,.008)
      p.rod([.026,.218,.171*s],[-.073,.315,.315*s],.069,iron,.01)
    }
    return
  }
  p.stack(0,0,0,[[-.012,.353,.36],[.086,.448,.482],[.26,.481,.459],[.347,.39,.373,-.044],
    [.394,.22,.235,-.06]], [coal,shell,cent?grey:iron,shell],.094)
  p.hull([[.104,.162,0,.383,.324],[.231,.159,0,.355,.27],[.284,.15,0,.169,.212]],[ink,coal],.043)
  for(const s of sides){
    if(scout){
      horn(p,s,-.103,.208,.157,'spire')
      p.stack(.035,.018,.206*s,[[-.182,.163,.021,-.04],[.118,.285,.106],[.294,.253,.078,-.052]],[ink,iron],.02)
    }else horn(p,s,-.057,.224,.192,cent?'short':'hook')
    if(cent){
      p.rod([-.069,.202,s*.214],[.043,.358,s*.24],.101,ink,.036)
      for(let i=0;i<2;i++)p.gem(.283,.115+.092*i,s*(i?.077:.044),.032,.046,.038,rim,6)
    }else{
      p.rod([.23,.221,.154*s],[.287,.172,.036*s],.019,col,.029)
      p.rod([.057,.196,.233*s],[.237,.225,.159*s],.026,shell,.045)
    }
  }
  if(scout){
    p.rod([.218,.103,0],[.343,.081,0],.036,brass,.058)
    p.rod([.327,.081,0],[.389,.067,0],.061,gold,.089)
    p.rod([.385,.067,0],[.396,.065,0],.07,ox)
  }else if(cent){
    p.stack(.062,.261,0,[[0,.401,.439],[.057,.403,.375],[.114,.235,.283,-.047]], [iron,no===6?rim:grey],.072)
    p.box(.261,.3,0,.024,.082,.084,no===6?ox:coal)
  }else{
    // Split vertical faceplate of the sleeping Sarkaz and the charging lancer.
    const end=lance?.343:.237
    for(const s of sides)p.stack(.24,0,s*.079,[[-.233,.017,.044,-.081],[.09,.094,.128],[.286,.134,.174],
      [lance?.532:.354,.04,.043,end-.188,-.034*s]], [iron,lance?silver:iron,lance?grey:ink],.019)
    p.rod([.298,.024,0],[.32,.278,0],.018,blade?teal:jade,.026)
    p.gem(.313,.262,0,.036,.096,.075,jade,4)
  }
}
function torso(root,no,court,big,summoner){
  const p=new Part(root)
  const skin=court?ivory:no===6?grey:iron
  const sash=court?(summoner?0x836786:ox):[2,3,8].includes(no)?teal:no===5?brass:red
  const a=big?1.28:1
  p.stack(0,0,0,[[-.075,.278,.284*a],[.039,.307,.332*a],[.223,.41,.466*a],[.34,.31,.393*a]],
    [ink,skin,court?rim:ink],.061)
  p.stack(.175,.085,0,[[0,.068,.263],[.133,.123,.369*a],[.187,.093,.322*a]],[court?silver:coal,skin],.034)
  p.stack(0,.061,0,[[-.051,.344,.385*a],[.016,.354,.386*a]],court?ash:coal,.046)
  p.box(.191,.045,0,.044,.06,.116,court?brass:sash,.009)
  p.round(-.009,.339,0,[[-.081,.203,.247*a],[-.02,.255,.298*a],[.029,.238,.27*a]],
    [court?ash:coal,skin],8)
  if(court||summoner||big||no===1){
    p.stack(-.081,0,0,[[-.293,.436,.58*a,-.046],[-.252,.429,.57*a,-.041],[.038,.305,.377*a,.03]],
      [court?ash:sash,court?rim:ink],.087)
    for(const side of sides){
      p.stack(.137,0,.108*side,[[-.209,.057,.156,.065,.094*side],[.023,.05,.138],[.04,.076,.092]],
        [skin,sash],.016)
      p.box(-.183,.024,.156*side,.078,.079,.122,iron,.013)
    }
  }
  if(no===1){
    p.box(-.22,.107,0,.191,.327,.364,coal,.032)
    p.box(-.309,.14,0,.036,.127,.334,iron,.006)
    for(const s of sides)p.box(-.314,.112,.107*s,.049,.296,.035,ash)
    p.rod([-.298,-.255,-.213],[-.298,1.103,-.213],.022,iron)
    p.disc(-.298,1.053,-.213,.035,.05,brass)
    for(const s of sides)p.stack(.218,0,.098*s,[[-.349,.046,.078,.055],[.307,.053,.105]],
      s>0?red:teal,.009)
    const f=new Part(root)
    f.hull([[-.517,-.031,.118,.015,.19],[-.361,.043,.087,.029,.229],[-.157,-.012,-.047,.025,.246],[.012,0,0,.034,.232]],[ox,red,0xcf2530],.006)
    f.gem(-.184,.013,.001,.126,.165,.036,ink,4)
    f.finish('banner',-.298,1.283,-.213)
  }else if(no===2||no===3||no===8||no===14){
    for(const s of sides){
      const end=no===2?-.725:-.43
      p.hull([[end,.041,s*.238,.027,.019],[-.424,.172,s*.133,.105,.167],[-.235,.255,s*.156,.113,.225],
        [.037,.273,s*.167,.139,.136]], [iron,grey,ink])
      p.rod([-.212,.098,s*.183],[-.134,.355,s*.204],.064,coal,.09)
    }
    if(no===2)p.gem(-.198,.246,0,.225,.306,.305,ivory)
  }else if(no===5){
    for(const s of sides){
      p.stack(.146,0,s*.109,[[-.309,.091,.035,.051,.085*s],[.278,.086,.061]],[brass],.012)
      p.gem(-.105,.331,.254*s,.069,.155,.107,silver,4)
    }
  }else{
    p.stack(-.185,0,0,[[-.238,.075,.596,-.144],[.225,.095,.475],[.295,.127,.427,.019]], [court?ivory:ink,court?ash:iron],.024)
    p.gem(-.282,.133,0,.081,.226,.19,court?ash:ox,4)
    p.gem(-.321,.138,0,.027,.118,.076,court?ivory:iron,4)
    p.rod([.193,.085,-.191],[.203,.289,.166],.032,ash)
  }
  p.finish('chest',0,.404,0)
}
function relic(p,no){
  if(no===1){
    p.rod([0,-.046,0],[.038,.176,0],.021,brass)
    p.round(.042,.082,0,[[0,.089],[.047,.072],[.128,.047],[.165,.01]],[gold,brass,gold],8)
    p.gem(.041,.067,0,.055,.052,.054,amber)
  }else if(no===2||no===9){
    const c=no===9?brass:grey
    p.rod([-.62,0,0],[.484,0,0],.031,c)
    for(let i=0;i<3;i++)p.rod([.114+.047*i,0,0],[.14+.047*i,0,0],.044,ink)
    p.rod([.245,0,0],[.374,0,0],.046,c,.151,7)
    p.rod([.374,0,0],[.954,0,0],.15,no===9?gold:rim,.003,7)
    p.rod([.331,0,0],[.369,0,0],.152,c)
  }else if(no===4||no===6||no===8||no===12||no===14){
    const col=no===12?teal:no===8?purple:no===4?ivory:silver
    p.frame(0,0,0,0,0,no===4||no===6?-2.99:-.27,()=>{
      p.rod([-.158,0,0],[.154,0,0],.026,ink)
      p.rod([.077,-.105,0],[.113,.11,0],.031,no===8?teal:iron)
      p.hull([[.121,0,0,.084,.168],[.343,0,0,.077,.149],[.691,.031,0,.047,.102],[.866,.103,0,.004,.004]],[no===4?rim:iron,no===4?ivory:grey,col],.019)
      for(const s of sides)p.rod([.117,.009,.041*s],[.679,.046,.024*s],.017,col,.009,5)
      if(no===12)for(let i=0;i<3;i++)p.gem(.16+i*.122,.103,0,.082,.225,.095,[teal,jade],5)
    })
  }else if(no===10){
    p.frame(.08,.085,0,.07,.04,-.37,()=>{
      p.box(0,0,0,.105,.37,.257,wine,.021)
      p.box(.026,0,0,.082,.342,.228,ivory,.015)
      for(const s of sides)p.box(.074,s*.148,0,.02,.028,.251,brass)
      p.gem(.083,0,0,.038,.169,.137,gold,4)
    })
  }else if([5,7,11,13].includes(no)){
    const tint=no===5?brass:no===11?gold:no===13?jade:purple
    p.rod([0,-.429,0],[.084,.415,0],.025,no===5?coal:iron)
    p.rod([.064,.26,0],[.083,.357,0],.056,tint,.047,7)
    if(no===11){
      p.rod([.083,.353,0],[.13,.827,0],.069,brass,.008,4)
      for(const s of sides)line(p,[[.078,.375,0],[.082+.147*s,.508,0],[.106,.608,0]],[.034,.047,.026],[ox,red])
      p.rod([-.038,.375,0],[.211,.375,0],.047,brass,.018,4)
    }else{
      for(const s of sides)line(p,[[.077,.34,0],[.088+.131*s,.464,0],[.119+(no===5?.023:.163)*s,.628,0]],[.049,.042,.008],[ink,tint])
      p.gem(.106,.516,0,.114,.28,.12,no===5?amber:no===13?teal:purple,5)
    }
  }else{
    // The grudgebearer channels through a dark gauntlet.
    p.round(.048,.019,0,[[-.062,.108],[.046,.139],[.088,.145]],[iron,teal],6)
    p.gem(.086,.14,0,.148,.172,.16,[teal,jade],6)
  }
}
function soldier(root,no){
  const court=[4,7,10,11,12,13].includes(no),big=[6,12,14].includes(no),mage=[3,5,7,10,11,13].includes(no)
  const skin=court?ivory:big&&no===6?grey:iron
  const detail=court?ash:[2,3,8].includes(no)?teal:ox
  torso(root,no,court,big,mage)
  const p=new Part(root)
  if(court)hood(p,no,big)
  else mask(p,no)
  p.finish('head',no===2?.173:big?.084:.029,.731,0)
  for(const s of sides){
    const leg=new Part(root)
    leg.rod([0,0,0],[-.033*s,-.339,.017*s],big?.122:.089,ink,.081)
    leg.stack(0,-.403,0,[[0,.288,.194],[.049,.314,.202,.007],[.139,.225,.173,-.041],[.237,.164,.157,-.049]], [coal,iron,court?grey:ink],.049)
    leg.gem(.065,-.202,0,.116,.138,.13,skin,5)
    leg.finish(s>0?'legR':'legL',-.068*s,.407,(big?.151:.121)*s)
    const arm=new Part(root)
    const hand=s>0?[no===4?.32:.238,no===2?-.14:-.19,.098]:[.131,-.251,-.073]
    arm.rod([0,0,0],[.005,-.174,.06*s],.088,ink,.076)
    arm.rod([.005,-.174,.06*s],hand,big?.119:.093,skin,.068)
    arm.gem(...hand,big?.221:.185,big?.211:.177,big?.221:.174,no===6?rim:coal,7)
    const bulk=big||no===4
    arm.stack(0,0,0,[[-.118,.223,.161],[.006,.299,.258],[.083,.281,.233],
      [bulk?.172:.123,.124,.112,-.032]], [ink,detail,skin],.043)
    if(bulk||no===2)arm.rod([-.064,.079,.045*s],[-.189,.235,.164*s],.082,skin,.007,5)
    if(no===6)for(let i=0;i<3;i++)arm.rod([-.046,.033*i,.123*s],[-.208,.142+i*.051,.2*s],.07,coal,.006,4)
    if(no===8||no===3)arm.box(.016,.023,.134*s,.144,.043,.022,jade)
    if(s>0)arm.frame(...hand,0,0,0,()=>relic(arm,no))
    arm.finish(s>0?'armR':'armL',0,.663,s*(big?.304:.232))
  }
}
function wraith(root){
  const p=new Part(root)
  p.stack(-.061,.19,0,[[0,.478,.65],[.163,.457,.565],[.441,.377,.511],[.632,.337,.27]], [coal,iron,ink],.083)
  for(const s of sides){
    p.gem(-.108,.691,s*.206,.364,.445,.278,[iron,brass,amber])
    p.gem(.027,.776,s*.248,.171,.17,.176,amber)
    p.rod([-.055,.406,.147*s],[-.068,.075,.162*s],.091,ink,.073)
    p.box(-.002,.061,.164*s,.219,.119,.138,coal,.03)
    const fin=new Part(root)
    fin.hull([[-.562,-.184,.033*s,.011,.012],[-.283,-.144,.136*s,.106,.24],[-.096,.023,.084*s,.14,.311],[.07,.163,0,.053,.022]], [grey,iron,ink])
    fin.finish(s>0?'finR':'finL',-.064,.647,.263*s)
  }
  p.finish('chest')
  const h=new Part(root)
  h.gem(0,.132,0,.442,.53,.455,[brass,0xdca356,gold])
  for(const s of sides){
    horn(h,s,-.032,.186,.14,'hook')
    h.gem(.184,.113,s*.081,.071,.21,.037,amber)
  }
  h.finish('head',.044,.771,0)
  const a=new Part(root)
  a.rod([0,0,0],[.199,-.143,.074],.099,iron,.08)
  a.frame(.218,-.117,.075,0,0,-.17,()=>relic(a,9))
  a.finish('armR',.01,.653,.22)
}
function touch(root){
  const p=new Part(root)
  p.stack(0,.126,0,[[0,.952,.831],[.12,.813,.683],[.431,.532,.495,-.071],[.538,.307,.241,-.046]], [ash,ivory,rim],.128)
  for(let i=0;i<8;i++){
    const t=pi*i/4,flag=new Part(root)
    line(flag,[[0,0,0],[.171,.024,0],[.335,.112,0],[.367,.252,0],[.232,.324,0]],[.081,.068,.052,.036,.006],[ox,0x9f4c4f])
    const m=flag.finish('tendril'+i,.327*Math.cos(t),.107,.325*Math.sin(t))
    m.rotation.y=-t
  }
  p.finish('body')
}
export function kazdel(root,spec){
  if(spec.kind==='summon')touch(root)
  else if(spec.id==='kazdel_09')wraith(root)
  else soldier(root,Number(spec.id.slice(-2)))
}
