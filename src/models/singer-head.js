// Face and headpiece for the human form of the supplied enemy_2039_syskad.
// The face is painted in small runs of colour on the front of a solid head.
// Keeping it unlit preserves the pupils, lashes and blush under the crown.
import {MeshBasicMaterial} from 'three'
import {part} from './ocean.js'
import {sides,pi} from './mesh.js'

const paint=new MeshBasicMaterial({vertexColors:true})
const pearl=0xf8f8ff,snow=0xfffdf9,cloud=0xe2e7f3,silk=0xc3cde3
const dusk=0x9daac8,shade=0x7588ad,night=0x1b2543
const copper=0xab6546,gold=0xeab26b,light=0xffe2a3,aqua='+#6cfaf1'
const {sin,cos}=Math
const neck=.947,front=.255

function patch(p,x,y,z,h,w,color){
  const a=[x,y-h/2,z-w/2],b=[x,y+h/2,z-w/2]
  const c=[x,y+h/2,z+w/2],d=[x,y-h/2,z+w/2]
  p.tri(a,b,c,color)
  p.tri(a,c,d,color)
}
function cheeks(p){
  p.stack(0,0,0,[
    [.839,.263,.214,.056],[.865,.374,.373,.03],[.906,.464,.51,.023],
    [.949,.484,.557,.013],[1.115,.502,.565,.004],[1.23,.439,.508]
  ],[0xf8cebb,0xffdfce,0xffe5d5,0xffe9da,0xffdbca],.063)
  for(const s of sides){
    const spot=(layer,y,z,h,w,c)=>patch(p,front+.0007*layer,y,z*s,h,w,c)
    spot(1,.958,.147,.038,.103,0xffe2d3)
    spot(2,.96,.147,.025,.078,0xffdccc)
    spot(3,.962,.149,.016,.052,0xffd4c7)
    spot(1,1.107,.117,.009,.071,0xaa8385)
    spot(1,1.102,.162,.008,.021,0xc59b99)
  }
  patch(p,front+.001,.959,0,.006,.012,0xffcec3)
}

// From the inner corner out. Each contiguous same-colour run is a single quad.
const iris=[
  '     mmbbbbbb   b',
  '  bbbbbbbbbbbbbb ',
  'bbbbbbbbbbbbbbb  ',
  ' wwdkkkkkkdddb   ',
  ' wwdrkkkkrrdwm   ',
  ' wwdrkkkkrrdw    ',
  ' wwrrrkkrrrcw    ',
  ' wwcrrrrrrrcw    ',
  '  wccrrrrccw     ',
  '  wccccccccw     ',
  '   mffffffm      '
]
const palette={
  m:0x996968,b:0x281c2a,k:0x340c1a,d:0x6d091b,r:0xaa1020,c:0xd32228,
  f:0xee463f,w:0xfffdf7
}
function eyes(p){
  for(const s of sides){
    iris.forEach((row,i)=>{
      for(let j=0,k;j<row.length;j=k){
        k=j+1
        while(row[k]===row[j])k++
        if(row[j]!==' ')patch(p,front+.005,1.082-i*.01,s*(.035+(j+k)*.005),.01002,(k-j)*.01002,palette[row[j]])
      }
    })
    const z=.115*s
    patch(p,front+.006,1.038,z+.021,.012,.012,0xffebe5)
  }
}
function lashes(p){
  for(const s of sides){
    patch(p,front+.005,1.013,.115*s,.015,.103,0x4b2839)
    patch(p,front+.005,1.019,.178*s,.014,.025,0x4b2839)
    patch(p,front+.005,1.018,.054*s,.011,.02,0x4b2839)
    patch(p,front+.005,1.023,.195*s,.01,.01,0x633346)
  }
}
function resting(p){
  patch(p,front+.002,.921,0,.005,.029,0xa66668)
}
function singing(p){
  patch(p,front+.002,.921,0,.024,.022,0x9b5059)
  patch(p,front+.003,.921,0,.014,.032,0x9b5059)
  patch(p,front+.004,.915,0,.009,.016,0xf6a195)
}

function hair(p){
  // A squared, bevelled cap. Short overlapping locks wrap the forehead,
  // with a second row under the temples so the silhouette holds in profile.
  p.stack(-.035,0,0,[
    [.895,.323,.462,-.088],[.987,.383,.604,-.073],[1.171,.546,.661],
    [1.304,.526,.646],[1.388,.402,.5],[1.417,.25,.343]
  ],[shade,dusk,silk,cloud,pearl],.098)
  // [height, centre X, centre Z, thickness, width] from tip towards crown.
  function lock(rows,colors,cut=.013){
    p.stack(0,0,0,rows.map(([y,x,z,t,w])=>[y,t,w,x,z]),colors,cut)
    // Narrow stepped highlights hug the front face of each separate lock.
    // They travel with the strand when seen from the side.
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      const at=(r,u)=>[r[1]+r[3]/2+.001,r[0],r[2]+(r[4]-2*cut)*u]
      const fill=(u,v,c)=>{
        p.tri(at(a,u),at(b,u),at(b,v),c)
        p.tri(at(a,u),at(b,v),at(a,v),c)
      }
      if(a[4]>.03&&b[4]>.03){
        fill(-.5,-.34,a[0]>1.1?silk:dusk)
        fill(.14,.31,a[0]>1.08?snow:cloud)
      }
    }
  }
  for(const s of sides){
    const strand=(rows,colors)=>lock(rows.map(([y,x,z,t,w])=>[y,x,z*s,t,w]),colors)
    strand([[.77,-.253,.293,.065,.063],[.881,-.213,.28,.125,.098],[1.11,-.148,.27,.141,.134],
      [1.26,-.111,.258,.151,.144],[1.366,-.063,.216,.12,.091]],[shade,dusk,silk,cloud])
    strand([[.81,.055,.298,.071,.044],[.885,.068,.303,.139,.087],[1.06,.065,.303,.163,.1],
      [1.227,.055,.295,.179,.11],[1.354,.033,.236,.175,.12]],[dusk,silk,cloud,pearl])
    strand([[.828,.193,.206,.064,.042],[.872,.197,.24,.093,.074],[.959,.179,.273,.138,.104],
      [1.144,.174,.278,.14,.118],[1.255,.156,.252,.134,.119],[1.342,.127,.213,.102,.106]],
    [shade,dusk,silk,pearl,cloud])
    strand([[.893,.235,.228,.041,.031],[.96,.227,.238,.077,.067],[1.097,.216,.239,.109,.093],
      [1.195,.207,.222,.106,.098],[1.32,.17,.169,.103,.104]],[dusk,silk,cloud,pearl])
    strand([[.757,.222,.17,.028,.026],[.789,.231,.215,.042,.049],
      [.829,.23,.222,.057,.063],[.875,.239,.201,.054,.053],
      [.926,.241,.224,.065,.066],[.991,.216,.254,.071,.068]],[dusk,cloud,silk,pearl,cloud])
    strand([[1.037,.248,.213,.049,.035],[1.11,.245,.19,.075,.091],[1.213,.225,.179,.111,.11],
      [1.312,.188,.15,.123,.129],[1.371,.13,.104,.086,.094]],[silk,cloud,snow,pearl])
    strand([[1.094,.263,.156,.037,.023],[1.132,.263,.136,.068,.067],
      [1.239,.244,.107,.1,.101],[1.337,.189,.079,.118,.099]],[silk,pearl,cloud])
  }
  lock([[1.073,.277,.056,.041,.029],[1.122,.272,.07,.065,.079],[1.206,.26,.054,.104,.101],
    [1.308,.217,.016,.117,.13],[1.371,.158,-.044,.083,.15]],[silk,pearl,snow,cloud])
  lock([[1.031,.278,-.021,.036,.039],[1.074,.281,-.008,.062,.084],[1.138,.279,-.018,.085,.127],
    [1.231,.262,-.036,.101,.145],[1.317,.21,-.068,.103,.143],[1.377,.148,-.072,.081,.131]],
  [dusk,silk,pearl,snow,cloud])
  lock([[1.089,.281,-.088,.029,.027],[1.151,.273,-.08,.065,.056],[1.282,.227,-.081,.095,.08]],
    [silk,pearl])
}

function crown(p){
  const rim=(a,r,x)=>[x,1.082+sin(a)*r,cos(a)*r]
  for(let i=0;i<18;i++){
    const a=i*pi/18,b=a+pi/18
    const edge=rim(a,.411,-.114),next=rim(b,.411,-.114)
    const back=rim(a,.411,-.15),end=rim(b,.411,-.15)
    p.tri([-.202,1.082,0],next,edge,i%2?cloud:pearl)
    p.tri([-.23,1.082,0],back,end,i%2?0x42597c:night)
    p.tri(edge,next,end,gold)
    p.tri(edge,end,back,copper)
    p.rod(edge,next,.014,gold,.014,5)
    p.rod(back,end,.016,copper,.016,5)
    if(i%3===0)p.rod(rim(a,.214,-.15),edge,.007,copper,.008,5)
  }
  for(const s of sides){
    const v=(x,y,z)=>[x,y,s*z]
    const band=[v(.303,1.259,0),v(.281,1.256,.118),v(.282,1.222,.217),
      v(.233,1.181,.319),v(.091,1.118,.359)]
    for(let i=1;i<band.length;i++){
      p.rod(band[i-1],band[i],.02,i===4?copper:gold,.019,5)
      p.gem(...band[i],.052,.074,.048,[copper,light,gold],4)
    }
    p.rod(v(.274,1.25,.108),v(.216,1.492,0),.015,gold,.006,5)
    p.rod(v(.252,1.23,.16),v(.202,1.398,.386),.032,copper,.003,5)
    p.rod(v(.27,1.242,.168),v(.202,1.398,.386),.021,light,.002,5)
    p.rod(v(.26,1.202,.249),v(.18,1.273,.402),.018,gold,.002,4)
    p.gem(...v(.294,1.257,.118),.04,.109,.082,[copper,light,gold],4)
    p.gem(...v(.31,1.259,.118),.023,.054,.041,[night,0x187890,aqua],4)
    p.rod(v(.078,1.118,.345),v(-.114,1.092,.468),.024,night,.004,5)
    p.gem(...v(.098,1.112,.354),.061,.106,.054,[copper,gold,light],4)
    p.gem(...v(.111,1.113,.373),.034,.066,.044,[night,0x137e94,aqua],4)
    p.rod(v(.007,1.099,.383),v(.007,.973,.379),.005,gold)
    p.gem(...v(.007,.949,.379),.038,.085,.037,[copper,light,gold],5)
  }
  p.gem(.301,1.266,0,.061,.184,.122,[copper,gold,light],4)
  p.gem(.328,1.268,0,.044,.104,.073,[night,0x1388a3,aqua],5)
}

export function singerHead(root){
  const head=part(root,'head',[0,neck,0],p=>{hair(p);crown(p)})
  head.rotation.z=.093
  function detail(name,y,draw){
    const mesh=part(head,name,[0,y,0],draw)
    mesh.position.y-=neck
    mesh.material=paint
    mesh.castShadow=mesh.receiveShadow=false
    return mesh
  }
  detail('face',neck,cheeks)
  const open=detail('eyes',1.014,eyes),shut=detail('lashes',1.014,lashes)
  const lips=detail('resting',.921,resting),song=detail('singing',.921,singing)

  // Clip time, including when scrubbing backwards, is the only clock.
  function express(aperture,note){
    open.visible=aperture>.18
    open.scale.y=Math.max(.1,aperture)*.84
    shut.visible=!open.visible
    song.visible=note>.12
    song.scale.z=.68+.32*note
    song.scale.y=.16+.83*note
    lips.visible=!song.visible
  }
  express(1,0)
  return {head,express}
}
