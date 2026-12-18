import {Vector3} from 'three'
import {Part,pi,sides} from './mesh.js'

// Local sculpts for the Seaborn. +X is forward, +Y is up. Every moving
// shell, jaw, plume or tentacle is built around its actual attachment.
const ink=0x101326,navy=0x182347,abyss=0x0b1127,dusk=0x354770,deep=0x182e6c
const pearl=0xf9fbff,frost=0xd5e4f0,shade=0x99b2cb,bone=0xf9e6c4
const ruby=0xdc1b32,red=0x9c132b,wine=0x47132d,rose=0xff5264,lava='+#ff243a'
const bronze=0x87472c,gold=0xe3a653,honey=0xffdd8f,gleam='+#ffd371'
const cobalt=0x1944ba,azure=0x568eff,indigo=0x393581,blue='+#277dff'
const tau=pi*2,{sin,cos}=Math
const side=(name,s)=>name+(s<0?'L':'R')
const vec=a=>new Vector3(...a)
const shift=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])

export function part(root,name,[x,y,z],build){
  const p=new Part(root)
  p.frame(-x,-y,-z,0,0,0,()=>build(p))
  return p.finish(name,x,y,z)
}

// Sweep polygonal sections along a hand-placed 3D curve. Each station
// has its own width and thickness so a round stem can end in a blade.
export function flow(p,rows,colors,n=6,axis=[0,0,1]){
  let u=vec(axis)
  const path=rows.map(([x,y,z])=>new Vector3(x,y,z))
  const rings=rows.map((row,i)=>{
    const tangent=new Vector3().subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]).normalize()
    if(Math.abs(u.dot(tangent))>.98)u.set(0,1,0)
    if(Math.abs(u.dot(tangent))>.98)u.set(1,0,0)
    u.addScaledVector(tangent,-u.dot(tangent)).normalize()
    const v=u.clone().cross(tangent)
    return Array.from({length:n},(_,j)=>{
      const a=(j+.5)*tau/n
      return path[i].clone().addScaledVector(u,cos(a)*row[3]).addScaledVector(v,sin(a)*(row[4]??row[3])).toArray()
    })
  })
  p.loft(rings,colors)
}
function torus(p,center,r,t,col,n=10){
  const at=a=>[center[0]+r*cos(a),center[1]+r*sin(a),center[2]]
  for(let i=0;i<n;i++)p.rod(at(i*tau/n),at((i+1)*tau/n),t,col,t,5)
}
function coral(p,[x,y,z],s,h,hot=false,lean=0){
  const a=hot?red:deep,b=hot?ruby:cobalt,c=hot?rose:azure
  const stem=(dx,dz,k,w)=>p.stack(x+dx,y+k,z+dz,[[0,w,w],[h*.165,w,w,.005,.04*s],[h*.47,w*.94,w*.94,lean,.04*s],[h*.5,w*.94,w*.94,lean,.04*s]],[a,b,c],.012)
  const w=h*.145
  p.stack(x,y,z,[[0,w,w],[.28*h,w,w,lean,.075*s],[.96*h,w,w,lean*.88,.075*s],[h,w,w,lean*.88,.075*s]],[a,b,c],.012)
  for(const d of sides){
    const dx=d*h*.24,k=h*(d>0?.25:.37)
    p.rod([x+lean,y+k,z+.064*s],[x+dx,y+k+.081*h,z+.058*s],w*.57,b,w*.54,5)
    stem(dx,s*.03,k+.04*h,w*.8)
  }
}
function star(p,x,y,z,r){
  p.gem(x,y,z,r*.86,r*1.05,r*.5,[bronze,gold,honey],8)
  for(let i=0;i<8;i++){
    const a=i*pi/4,k=i%2?.73:i===2?1.35:1
    p.rod([x+r*.26*cos(a),y+r*.26*sin(a),z],[x+k*r*cos(a),y+k*r*sin(a),z],.136*r,i%2?gold:honey,.001,4)
  }
  for(const s of sides){
    p.gem(x,y,z+.18*r*s,r*.48,r*.77,.27*r,ink)
    p.gem(x,y,z+.30*r*s,.11*r,r*.48,.08*r,gleam)
  }
}
function flowerFace(o,axis,r){
  const f=vec(axis).normalize(),u=new Vector3(0,1,0).cross(f).normalize(),v=f.clone().cross(u)
  const radial=a=>u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a))
  const at=(d,b,a)=>vec(o).addScaledVector(f,d*r).addScaledVector(radial(a),b*r).toArray()
  return {at,radial}
}

// The calyx cups an exposed iris. Each petal coils independently around
// the centre, with serrated white tips on the reapers and bishop.
function flower(p,o,axis,r,n,eye,serrated=false,open=false){
  const {at,radial}=flowerFace(o,axis,r)
  p.gem(...o,r*1.72,r*1.71,r*1.72,[ink,abyss,navy],9)
  const core=at(.89,0,0)
  p.rod(at(.58,0,0),core,.4*r,ink,.42*r,10)
  p.gem(...core,.54*r,.64*r,.53*r,[eye[0],eye[1],eye[2]],8)
  p.gem(...at(1.108,.106,1.25),.12*r,.14*r,.115*r,'+#ffffff',5)
  for(let i=0;i<n;i++){
    const a=tau*i/n
    p.rod(at(.88,.45,a),at(1.04,.32,a),r*.082,pearl,.001,4)
    const row=(d,b,t,w,h)=>[...at(d,b,a+t),w*r,h*r]
    const rows=[row(-.88,.11,-.37,.135,.115),row(-.56,.64,-.27,.29,.19),
      row(.02,.88,-.06,.338,.226),row(.55,.78,.16,.261,.176),
      row(.84,.54,.29,.16,.1),row(.92,.466,.44,.016,.008)]
    flow(p,rows,[shade,frost,i%3===0?frost:pearl,pearl,frost],6,radial(a+pi/2-.36).toArray())
    if(serrated){
      for(const t of [-.075,.105]){
        p.rod(at(.65,.79,a+.21+t),at(.985,.52,a+.32+t),.086*r,t>0?pearl:frost,.001,4)
      }
    }
    if(open&&i%2===0){
      const tip=(i%4===0?1.62:1.48)
      flow(p,[row(-.36,.55,-.51,.20,.15),row(-.39,.97,-.40,.214,.165),
        row(-.15,1.28,-.31,.18,.121),row(.14,tip,-.26,.015,.012)],
      [shade,frost,pearl],6,radial(a+pi/2-.45).toArray())
      for(const d of sides)p.rod(at(-.16,1.27,a-.32),at(.1,tip-.07,a-.27+d*.09),r*.104,frost,.001,5)
    }else if(open){
      flow(p,[row(-.39,.58,.22,.14,.107),row(-.48,.89,.19,.16,.116),
        row(-.69,1.16,.12,.126,.115),row(-.96,1.21,.057,.005,.003)],
        [shade,frost,pearl],5,radial(a+pi/2+.17).toArray())
    }
  }
}
const garnet=[red,lava,'+#ff9097'],sapphire=[indigo,blue,'+#87faff']

// 01 · Five crimson runners, a bifurcated tip and ten closing ivory valves.
function slider(root){
  part(root,'body',[0,.18,0],p=>{
    p.round(0,0,0,[[.05,.11],[.13,.165],[.28,.07],[.49,.115]],[red,ruby,wine],8)
    p.gem(0,.45,0,.35,.25,.34,wine)
  })
  for(let i=0;i<5;i++){
    const a=tau*i/5+.16
    part(root,'tendril'+(i+1),[0,.15,0],p=>p.frame(0,0,0,0,a,0,()=>{
      const end=i===0?.78:.73
      flow(p,[[0,.2,0,.088],[.115,.085,0,.073],[.29,.052,.053,.058],[.453,.169,.099,.046],
        [.602,.124,.077,.033],[end,.059,.016,.007]],[red,ruby,rose,red,rose])
      if(i===0)flow(p,[[.425,.16,.09,.04],[.584,.224,.049,.041],[.728,.192,.015,.005]],[frost,rose])
    }))
  }
  const o=[0,.701,0]
  part(root,'head',[0,.43,0],p=>flower(p,o,[.66,.025,.82],.283,9,garnet))
  for(let j=0;j<8;j++){
    const a=tau*(j+.1)/8
    part(root,'petal'+(j+1),[0,j===7?.964:.483,0],p=>p.frame(0,0,0,0,a,0,()=>{
      if(j===7){
        flow(p,[[.019,.973,.05,.05,.057],[.129,1.054,.11,.077,.069],
          [.244,.961,.108,.071,.043],[.307,.836,.113,.004,.003]], [shade,pearl,frost])
        return
      }
      const w=j===6||j===0?.84:1
      flow(p,[[.043,.446,0,.078,.061],[.221,.532,-.035,.126*w,.085],
        [.304,.737,-.044,.121*w,.066],[.237,.95,.012,.109*w,.055],[.078,1.037,.066,.055,.053],
        [.013,1.016,.074,.003]],[shade,frost,pearl,pearl,frost])
    }))
  }
}

function cloak(p,colors,trim){
  p.round(0,0,0,[[.021,.379,.354,-.046],[.17,.31,.313,-.066],[.511,.197,.211,-.005],
    [.754,.173,.175,.019],[.84,.136,.14,.026]],colors,9)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    p.frame(0,0,0,0,a,0,()=>{
      flow(p,[[.135,.74,0,.092,.064],[.181,.43,0,.115,.037],[.285,.151,.036,.156,.057],
        [.43,.014,.093,.041,.011]],[colors[2],colors[1],colors[0]],5)
    })
  }
  for(const s of sides)flow(p,[[.11,.762,.105*s,.014],[.155,.46,.164*s,.018],[.223,.178,.247*s,.016],[.287,.025,.3*s,.012]],trim,5)
}

// 02 · A broken sun suspended above black scale armour.
function founder(root){
  part(root,'body',[0,.39,0],p=>{
    cloak(p,[abyss,ink,navy],bronze)
    for(const s of sides){
      for(let i=0;i<4;i++){
        p.frame(-.146+i*.03,.156+.151*i,(.288-.027*i)*s,.16*s,0,-.3,()=>{
          p.stack(0,0,0,[[-.1,.369,.086],[.086,.271,.087,.038],[.105,.206,.07,.05]],[navy,dusk],.022)
          p.box(-.036,.01,.047*s,.19,.031,.012,ink)
        })
      }
      coral(p,[-.133,.39,.205*s],s,.472,true,-.124)
      p.gem(.125,.753,.114*s,.118,.196,.122,[bronze,honey,gold])
    }
  })
  part(root,'head',[.02,.74,0],p=>{
    p.gem(.018,.931,0,.442,.415,.418,[navy,abyss,ink])
    p.round(.036,.974,0,[[-.092,.242,.262],[-.066,.303,.295],[.019,.267,.283],
      [.131,.179,.178,-.067]],[bronze,gold,honey],9)
    for(const s of sides){
      flow(p,[[-.044,.836,.139*s,.081],[.132,.897,.213*s,.06],[.254,1.026,.235*s,.047],
        [.241,1.172,.206*s,.056],[.132,1.298,.118*s,.005]],[bronze,gold,honey,gold])
      flow(p,[[-.006,.882,.112*s,.087],[-.195,.885,.146*s,.067],[-.34,1.016,.184*s,.047],
        [-.395,1.165,.183*s,.038],[-.286,1.352,.121*s,.004]],[gold,honey,bronze,gold])
      p.gem(.07,1.026,.242*s,.186,.17,.088,abyss)
      p.gem(.088,1.034,.28*s,.085,.093,.051,gold)
    }
    p.rod([.231,.786,0],[.28,1.005,0],.014,gleam,.031,4)
  })
}

// 03 · Red mantle threaded through a fan of silver spines and four chains.
function sailer(root){
  part(root,'body',[0,.699,0],p=>{
    p.hull([[-.33,.729,0,.124,.151],[-.117,.724,0,.327,.322],[.197,.711,0,.216,.166],
      [.442,.681,0,.045,.036]],[red,ruby,rose],.067)
    p.gem(.066,.696,0,.284,.218,.419,garnet)
    for(const s of sides){
      p.gem(.082,.699,.205*s,.133,.123,.072,garnet)
      p.gem(.102,.717,.238*s,.061,.059,.036,gleam)
    }
    p.rod([-.107,.829,0],[.957,.625,0],.062,pearl,.001,5)
  })
  for(const s of sides)part(root,side('fin',s),[-.08,.72,.097*s],p=>{
    for(let i=0;i<4;i++){
      const x=-.274+i*.105
      const a=[x,.719,(.144-i*.006)*s]
      const b=[x-.104,.855,.233*s],d=[x+.044,.598,.186*s]
      p.rod(a,[x-.195,.991-i*.051,.289*s],.047,i%2?shade:frost,.002,5)
      p.rod(a,[x-.11,.508+i*.019,.23*s],.039,pearl,.002,5)
      p.rod(b,d,.025,pearl,.039,4)
    }
    p.rod([-.16,.776,.139*s],[.893,.597,.18*s],.042,shade,.003,5)
  })
  for(let i=0;i<4;i++){
    const a=tau*i/4+.36
    const origin=[-.203,.714+.086*cos(a),.101*sin(a)]
    part(root,'tendril'+(i+1),origin,p=>{
      const chain=[origin]
      for(let j=1;j<=9;j++){
        const t=j/9
        chain.push([-.203-t*(.741+i*.052),.716+cos(a)*(.104+t*.31)-.143*sin(t*3.4),
          (.115+.228*t)*sin(a)+.089*sin(5.5*t)])
      }
      for(let j=1;j<=9;j++){
        const u=chain[j-1],v=chain[j],r=.035-.0027*j
        p.rod(u,v,r*.79,ink,r*.69,5)
        p.rod(u,u.map((x,k)=>x*.19+v[k]*.81),r,j%2?frost:pearl,r*.87,5)
      }
    })
  }
}

// 04 · A high cobalt coral fan above a six-lobed umbrella hung with amber bells.
function surger(root){
  part(root,'body',[0,.356,0],p=>cloak(p,[indigo,deep,navy],[bronze,honey,gold]))
  part(root,'head',[0,.69,0],p=>{
    p.round(0,.86,0,[[-.169,.469,.475],[-.112,.571,.552],[.026,.375,.371],
      [.209,.198,.197],[.232,.155,.15]],[deep,indigo,0x8e98da,0xc2c7f7],12)
    for(let i=0;i<12;i++)p.frame(0,0,0,0,tau*i/12,0,()=>{
      p.hull([[.085,1.053,0,.116,.078],[.343,.9,0,.158,.064],[.524,.772,0,.148,.076],
        [.637,.679,0,.025,.013]],[0xc1ccff,0x939edd,indigo],.024)
      if(i%2===0){
        p.gem(.523,.688,0,.202,.213,.203,[bronze,0xb96b3a,0xefab56])
        p.gem(.61,.72,.007,.04,.043,.046,gleam)
      }
    })
    coral(p,[-.045,1.012,0],1,.408)
    coral(p,[.126,.917,.164],1,.326,false,-.061)
    coral(p,[-.188,.933,-.181],-1,.268,false,-.048)
  })
}

// 05 · Split gilt bill, angled jaw and scarlet reef growth along the back.
function predator(root){
  part(root,'body',[-.076,.461,0],p=>{
    cloak(p,[0x2c191e,0x351f20,0x1c1820],honey)
    flow(p,[[-.099,.413,0,.206],[.069,.695,0,.154],[.173,.83,0,.149],[.144,1.021,0,.116]],
      [0x24161b,0x452523,bronze],7)
    for(const s of sides){
      for(let i=0;i<3;i++){
        const a=-.177+i*.12,y=.347+.057*i
        p.rod([a,y,.215*s],[a-.177,y+.383,.318*s],.053,i===1?ruby:red,.041,5)
        p.rod([a-.169,y+.352,.314*s],[a-.192,y+.416,.328*s],.047,lava,.038,5)
      }
    }
  })
  part(root,'tail',[-.18,.206,0],p=>{
    for(const s of sides)flow(p,[[-.127,.185,0,.079],[-.303,.105,.169*s,.073],
      [-.539,.062,.133*s,.063],[-.646,.094,.194*s,.043],[-.756,.04,.286*s,.004]],
      [ink,0x321b23,wine,ink])
  })
  part(root,'head',[.111,.937,0],p=>{
    p.hull([[-.084,1.163,0,.012,.031],[.094,1.052,0,.234,.224],[.307,1.078,0,.239,.115],
      [.724,1.085,0,.126,.07],[1.114,1.13,0,.018,.009]],[bronze,gold,honey,gold],.041)
    for(const s of sides){
      flow(p,[[-.256,1.312,.138*s,.004],[.055,1.079,.173*s,.062],[.265,1.024,.159*s,.05],
        [.512,1.097,.101*s,.023],[.797,1.123,.079*s,.002]],[gold,honey,bronze,honey])
      p.gem(.191,1.084,.124*s,.145,.097,.061,ink)
      p.gem(.19,1.091,.145*s,.086,.032,.034,gleam)
      for(let i=0;i<4;i++)p.rod([.34+.147*i,1.06,(.068-i*.011)*s],
        [.29+.15*i,.964+i*.019,(.082-i*.012)*s],.036,i%2?honey:gold,.001,4)
    }
  })
  part(root,'jaw',[.13,.968,0],p=>{
    p.hull([[.075,.966,0,.192,.121],[.279,.882,0,.171,.086],[.929,.74,0,.01,.013]],
      [bronze,gold],.031)
    for(const s of sides){
      p.rod([.166,.946,.067*s],[.917,.754,.011*s],.024,honey,.002,4)
      for(let i=0;i<3;i++)p.rod([.377+i*.161,.882-i*.038,.054*s],[.352+i*.165,.944-i*.038,.047*s],.026,bone,.002,4)
    }
  })
}

// 06 · Scissored arms, five spreading roots and the gilded cross on its mask.
function breaker(root){
  part(root,'body',[0,.458,0],p=>{
    flow(p,[[-.054,.116,0,.19],[-.017,.29,.014,.164],[-.206,.442,-.033,.125],
      [-.103,.604,0,.138],[.057,.782,0,.187],[.019,.949,0,.097]],[navy,abyss,dusk,ink,navy],8)
    p.gem(.004,.71,0,.323,.182,.485,[abyss,deep,navy])
    for(const s of sides){
      for(let i=0;i<3;i++)p.rod([.104,.847-i*.065,.039*s],[-.105,.731-i*.056,.172*s],.04,deep,.014,5)
      coral(p,[-.079,.698,.225*s],s,.417,false,-.127)
    }
    p.gem(.177,.746,0,.07,.105,.1,blue)
  })
  for(let i=0;i<5;i++){
    const a=tau*i/5+.43
    part(root,'tendril'+(i+1),[-.04,.18,0],p=>p.frame(0,0,0,0,a,0,()=>{
      flow(p,[[0,.236,0,.119],[.227,.139,-.024,.068],[.315,.12,.049,.083],
        [.525,.049,.084,.05],[.712,.081,.024,.005]],[navy,deep,ink,dusk],5)
    }))
  }
  for(const s of sides)part(root,side('arm',s),s>0?[-.138,.696,.029]:[-.058,.701,-.185],p=>p.frame(0,0,0,0,s>0?-1.43:0,0,()=>{
    flow(p,[[-.063,.735,.091*s,.093],[-.15,.647,.349*s,.069],[-.018,.514,.474*s,.067],
      [.196,.511,.437*s,.046],[.33,.507,.508*s,.113]],[deep,abyss,dusk,navy],6)
    p.gem(.356,.502,.496*s,.242,.165,.179,[ink,deep,dusk])
    for(let j=0;j<4;j++){
      const z=(.401+.062*j)*s
      flow(p,[[.363,.521,.47*s,.061],[.494,.583-j*.052,z,.048],
        [.63,.45-j*.054,z+.036*s,.042],[.603,.298-j*.048,z+.06*s,.026],[.543,.264-j*.045,z+.04*s,.002]],
      [ink,dusk,deep,ink],5)
    }
    p.rod([.241,.52,.47*s],[.324,.781,.536*s],.073,ink,.003,5)
  }))
  part(root,'head',[.039,.845,0],p=>{
    p.stack(.057,.971,0,[[-.136,.083,.072],[.044,.144,.139],[.192,.106,.156,-.044],
      [.313,.021,.054,-.119]],[ink,abyss,navy],.028)
    for(const s of sides){
      p.rod([.153,1.162,.067*s],[.116,.884,.027*s],.022,gold,.011,4)
      p.rod([.161,1.123,.056*s],[-.131,1.192,.231*s],.022,honey,.001,4)
      p.rod([.16,1.107,.057*s],[.097,1.29,.117*s],.02,honey,.003)
    }
    p.rod([.15,1.074,0],[.003,1.444,0],.031,gold,.002,5)
    p.gem(.163,1.112,0,.046,.057,.135,gleam)
  })
}

// 07 · Crimson double-ended thorn and white, forward-facing pinwheel.
function impaler(root){
  part(root,'body',[0,.36,0],p=>{
    flow(p,[[-.077,.109,0,.092],[.035,.222,-.036,.125],[-.04,.35,0,.137],[.044,.468,0,.108],[.013,.674,0,.161]],
      [ink,wine,0x591d30,red])
    for(let i=0;i<6;i++)p.frame(0,0,0,0,i*tau/6,0,()=>{
      p.hull([[0,.522,0,.068,.096],[.15,.465,0,.153,.121],[.319,.362,.071,.014,.026]],[red,ruby],.045)
    })
  })
  const o=[.031,.826,0]
  part(root,'head',[.03,.534,0],p=>flower(p,o,[.85,.09,.71],.367,10,garnet,true))
  part(root,'weapon',[.029,.823,-.133],p=>{
    p.rod([-.787,.53,-.154],[.797,1.17,-.154],.023,ruby,.022,6)
    p.rod([-.848,.506,-.154],[-.521,.64,-.155],.003,rose,.043,4)
    p.rod([.54,1.066,-.154],[.945,1.236,-.154],.053,red,.002,4)
    p.rod([.536,1.074,-.116],[.897,1.224,-.147],.016,pearl,.003,4)
    for(const s of sides)p.rod([-.574,.62,-.148],[-.724,.64+s*.143,-.118],.027,ruby,.001,4)
  })
  part(root,'tail',[-.014,.145,0],p=>flow(p,[[.02,.157,0,.088],[-.191,.15,.015,.07],
    [-.307,.335,.02,.064],[-.481,.414,.036,.056],[-.625,.29,.046,.048],
    [-.666,.109,.079,.035],[-.781,.043,.117,.024],[-.919,.196,.172,.001]],[wine,red,ruby,rose,red,ruby,red]))
  for(const s of sides)part(root,side('leg',s),[.024,.21,.049*s],p=>{
    flow(p,[[.021,.257,0,.083],[.133,.125,.112*s,.06],[.184,.095,.169*s,.038],[.238,.043,.214*s,.026]],[wine,ruby,rose])
    for(const d of sides)p.rod([.181,.077,.169*s],[.323,.021,.211*s+.049*d],.044,red,.002,4)
  })
}

// 08 and 14 · The reapers share an open flower, but have different animal
// bodies, colours, talons, crest lengths and flower growth.
function reaper(root,hot){
  const skin=hot?0x40201b:0x221f43,vein=hot?ruby:cobalt,ray=hot?lava:blue
  part(root,'body',[-.039,.282,0],p=>{
    flow(p,[[-.107,.127,0,.171],[-.157,.24,0,.161],[-.069,.39,0,.13],[.013,.603,0,.148]],
      [navy,skin,ink],8)
    for(let i=0;i<3;i++)p.round(-.119+i*.041,.269+i*.076,0,
      [[-.05,.157,.166],[0,.178,.168],[.021,.159,.149]], [skin,i===1?vein:shade],7)
  })
  for(const s of sides){
    part(root,side('leg',s),[-.107,.208,.102*s],p=>{
      flow(p,[[-.104,.224,.081*s,.067],[-.195,.131,.185*s,.093],[-.303,.076,.218*s,.069]],
        [skin,vein],6)
      for(let j=0;j<3;j++)flow(p,[[-.238,.086,.199*s,.04],[-.373,.065,(.154+.074*j)*s,.049],
        [-.537-.03*j,.027,(.171+.061*j)*s,.005]],[vein,ray],5)
    })
    part(root,side('fin',s),[-.138,.167,.086*s],p=>{
      flow(p,[[-.169,.154,.081*s,.045],[-.329,.136,.236*s,.039],[-.381,.253,.308*s,.031],
        [-.352,.356,.373*s,.008]],[skin,vein,ray])
    })
  }
  part(root,'tail',[-.076,.199,0],p=>{
    for(const s of sides){
      flow(p,[[-.164,.18,.042*s,.057],[.013,.069,.117*s,.056],[.227,.047,.153*s,.051],
        [.44,.15,.194*s,.046],[.51,.26,.161*s,.027],[.479,.326,.113*s,.005]],[skin,vein,skin,vein,ray])
      if(hot)p.rod([.311,.086,.167*s],[.392,.191,.223*s],.027,lava,.002,5)
    }
  })
  part(root,'head',[0,.415,0],p=>flower(p,[.033,.719,0],[.872,-.125,.71],hot?.37:.347,
    hot?12:10,hot?garnet:sapphire,true,true))
}

// 09 · A pink sea urchin in black spur-like legs.
function crawler(root){
  part(root,'body',[0,.471,0],p=>{
    p.round(0,.611,0,[[-.351,.189,.194],[-.222,.324,.319],[.032,.376,.35],[.241,.261,.267],
      [.33,.141,.156]],[red,0xd46e7d,0xffbece,pearl],10)
    for(let i=0;i<9;i++)p.frame(0,0,0,0,i*tau/9,0,()=>{
      const y=.534+(i%2)*.217
      p.rod([.251,y,0],[.512,y+.142,0],.122,i%2?frost:0xf0afc2,.001,5)
      p.rod([.255,.432,0],[.359,.635,0],.032,red,.023,4)
    })
    p.rod([-.02,.852,0],[-.145,1.181,.01],.133,0xffc4d5,.003,5)
  })
  part(root,'head',[.149,.443,.192],p=>{
    p.frame(.166,.488,.254,0,-1.01,0,()=>{
      p.gem(.038,0,0,.192,.224,.278,[wine,ink,indigo],7)
      p.gem(.132,-.017,0,.064,.113,.149,'+#f718a9',6)
      for(let i=-2;i<=2;i++)p.rod([.109,.032,.03*i],[.164,.31-.071*Math.abs(i),.077*i],
        .034,i%2?deep:cobalt,.026,4)
    })
  })
  for(const s of sides)part(root,side('leg',s),[.026,.327,.192*s],p=>{
    for(let i=0;i<3;i++){
      const x=(i-1)*.254,z=(i===1?.433:.34)*s
      flow(p,[[x*.53,.408,.163*s,.07],[x,.274,z,.093],[x+.04,.056,z+.013*s,.056],[x+.109,.017,z,.019]],
        [ink,abyss,red],5)
      p.rod([x,.139,z],[x+.156,.484,z+.162*s],.073,ink,.002,5)
      p.gem(x,.227,z+.057*s,.089,.147,.061,i===1?pearl:red,5)
      p.gem(x+.035,.208,z+.081*s,.046,.079,.04,lava,5)
    }
  })
}

// 10 · The hunched tide guide carries a gilded sun staff.
function guide(root){
  part(root,'body',[-.132,.427,0],p=>{
    flow(p,[[-.105,.133,0,.106],[-.261,.247,0,.158],[-.355,.381,0,.186],
      [-.314,.562,0,.228],[-.123,.731,0,.22],[.015,.727,0,.141]],[navy,dusk,abyss,deep,navy],8)
    for(let i=0;i<3;i++)for(const s of sides)flow(p,[[-.369,.526-i*.071,.167*s,.04],[-.229,.389-i*.064,.203*s,.032],
      [-.049,.283-i*.051,.162*s,.012]],[dusk,ink],5)
    for(const s of sides){
      coral(p,[-.218,.693,.112*s],s,s===1?.382:.312,false,-.068)
      torus(p,[-.173,.561,.239*s],.067,.016,gold)
      torus(p,[-.295,.478,.21*s],.052,.013,honey)
    }
  })
  part(root,'head',[-.118,.691,0],p=>{
    p.hull([[-.271,.698,0,.225,.181],[-.026,.739,0,.439,.176],[.238,.689,0,.371,.146],
      [.393,.642,0,.118,.11]],[frost,shade,dusk],.053)
    for(const s of sides){
      p.rod([-.192,.772,.157*s],[.297,.718,.141*s],.026,pearl,.014)
      p.gem(.248,.683,.16*s,.087,.053,.038,abyss)
      p.gem(.262,.686,.181*s,.03,.024,.024,blue)
      coral(p,[.128,.766,.072*s],s,.207)
      for(let j=0;j<3;j++){
        const x=.011+j*.098
        flow(p,[[x,.661,.164*s,.038],[x-.034,.554,.196*s,.043],[x-.043,.395+.04*j,.141*s,.027],
          [x-.081,.304+.042*j,.142*s,.003]],[dusk,shade,frost],5)
      }
    }
  })
  for(const s of sides)part(root,side('leg',s),[-.174,.239,.064*s],p=>{
    flow(p,[[-.174,.228,.064*s,.07],[-.093,.121,.141*s,.067],[-.187,.061,.175*s,.044],
      [-.361,.036,.165*s,.038],[-.441,.098,.173*s,.005]],[ink,navy,dusk,shade])
  })
  part(root,'weapon',[-.068,.54,-.144],p=>{
    flow(p,[[-.132,.501,-.102,.066],[.147,.417,-.173,.039],[.397,.546,-.063,.047],
      [.493,.52,.036,.058]],[navy,deep,ink])
    p.rod([.519,.015,.027],[.431,1.202,.024],.031,bronze,.032,7)
    p.rod([.495,.085,.05],[.42,1.147,.047],.012,gold,.008)
    for(let i=0;i<3;i++)p.rod([.474,.447+i*.047,.027],[.508,.475+i*.047,.053],.031,navy,.02)
    star(p,.439,1.116,.026,.204)
  })
}

// 11 and 13 · Armoured pods. The silver one has scarlet ramification and
// triangular flukes. The bronze one has a blue crown and broader fins.
function spitter(root,hot){
  const shell=hot?0x817778:0xb3643a
  const light=hot?bone:honey,trim=hot?0x423e4b:bronze,skin=hot?0x2f3849:deep
  const tip=hot?0xbec8db:0x939ddb
  part(root,'body',[0,.437,0],p=>{
    p.round(0,.5,0,[[-.381,.137,.147],[-.259,.273,.277],[.198,.28,.282],[.286,.221,.223]],
      [skin,skin,navy],10)
    for(const s of sides){
      p.stack(-.103,.502,.183*s,[[-.306,.294,.181],[-.193,.458,.275],[.244,.461,.252],
        [.306,.363,.179]], [trim,shell,light],.069)
      p.rod([.081,.301,.303*s],[.073,.742,.294*s],.022,light,.027,5)
      p.rod([.064,.727,.291*s],[-.08,.774,.291*s],.026,light,.021,5)
      for(let i=0;i<3;i++){
        const y=.34+i*.181
        p.rod([-.221,y,.25*s],[-.478-(i%2)*.146,y+.055*i,.348*s],.085,shell,.002,5)
        p.rod([-.201,y+.044,.256*s],[-.45-(i%2)*.15,y+.063*i,.35*s],.027,light,.002,4)
        p.rod([-.127,y,.309*s],[-.29,y+.038,.39*s],.042,light,.002,4)
      }
      p.box(.189,.459,.18*s,.117,.465,.148,shell,.043)
      p.rod([.208,.478,.162*s],[.498,.601,.246*s],.075,light,.003,5)
      p.rod([.206,.677,.151*s],[.524,.787,.241*s],.087,shell,.003,5)
      p.box(.173,.306,.237*s,.092,.083,.04,light,.009)
      p.box(.173,.306,.259*s,.061,.057,.022,skin)
    }
  })
  part(root,'crest',[0,.744,0],p=>{
    coral(p,[-.103,.705,.012],1,.484,hot,-.059)
    coral(p,[.114,.661,-.123],-1,.339,hot,.026)
    coral(p,[.085,.662,.151],1,.37,hot,.011)
  })
  for(let i=0;i<6;i++){
    const a=tau*i/6+.10
    part(root,'tendril'+(i+1),[0,.15,0],p=>p.frame(0,0,0,0,a,0,()=>{
      flow(p,[[0,.201,0,.073],[.141,.076,.028,.072],[.325,.038,.031,.091,.032],
        [.502,i%2?.119:.08,.11,hot?.041:.061,.022],[.618,i%2?.288:.144,.14,.003]],
      [skin,dusk,tip,hot?frost:indigo],6)
    }))
  }
}

function bishop(root){
  const flesh=0x33284d,orchid=0x6d5c8a
  part(root,'body',[0,.261,0],p=>{
    p.gem(-.056,.293,0,.723,.549,.583,[ink,flesh,navy],9)
    for(const s of sides){
      const x=s*.245
      flow(p,[[0,.278,.044*s,.134],[x*.85,.481,.068*s,.153],[x*1.19,.589,.095*s,.126],
        [x,.754,.113*s,.103],[x*1.15,.842,.121*s,.131]],[flesh,ink,orchid,flesh],8)
      for(let i=0;i<4;i++){
        const y=.36+i*.086
        p.rod([x-.089*s,y,.128*s],[x+.052*s,y+.069,.164*s],.027,i===2?shade:orchid,.014,5)
      }
    }
  })
  for(const s of sides){
    const o=[s*.298,.812+.084*s,.134*s]
    part(root,side('head',s),[.246*s,.539,.1*s],p=>{
      const axis=[s===1?.44:-.28,.13,1]
      flower(p,o,axis,.337,10,[indigo,'+#8b4bff','+#61faff'],true)
      for(let i=0;i<6;i++){
        const a=tau*i/6
        p.rod([o[0]+.186*cos(a),o[1]+.161*sin(a),o[2]-.161],
          [o[0]+.285*cos(a),o[1]+.251*sin(a),o[2]-.204],.048,shade,.004,4)
      }
    })
  }
  // Hooked, toothed loops are separate limbs, each bending at the base.
  for(let i=0;i<5;i++){
    const a=tau*i/5-.17,long=i===0||i===2
    part(root,'tendril'+(i+1),[0,.258,0],p=>p.frame(0,0,0,0,a,0,()=>{
      const profile=long?
        [[0,.329,0,.136],[.289,.121,.044,.126],[.574,.108,.042,.105],
          [.741,.269,.012,.095],[.711,.452,-.011,.068],[.584,.491,-.062,.049],[.53,.367,-.058,.031],[.602,.321,-.049,.004]]:
        [[0,.252,0,.147],[.258,.129,.072,.108],[.459,.189,.136,.083],
          [.631,.372,.127,.06],[.713,.36,.191,.039],[.788,.271,.251,.004]]
      flow(p,profile,[flesh,ink,navy,flesh,orchid,navy,shade],7)
      for(let j=1;j<profile.length-2;j++){
        const [x,y,z,w]=profile[j]
        p.rod([x,y+w*.63,z],[x-.072,y+w*1.38,z+.04],w*.431,pearl,.002,4)
      }
    }))
  }
}

function offspring(root){
  part(root,'body',[0,.144,0],p=>p.round(0,0,0,[[.046,.13],[.142,.254],[.383,.269],[.556,.146],[.765,.019]],
    [indigo,navy,frost,pearl],9))
  for(let i=0;i<6;i++){
    const a=tau*i/6
    part(root,'petal'+(i+1),[0,.105,0],p=>p.frame(0,0,0,0,a,0,()=>{
      flow(p,[[0,.122,0,.127,.051],[.198,.22,0,.143,.08],[.264,.343,-.031,.142,.087],
        [.153,.562,-.057,.098,.053],[.015,.791,-.031,.009,.008]],
      [shade,frost,pearl,pearl],6)
      flow(p,[[0,.094,0,.118,.066],[.212,.063,.101,.117,.047],[.416,.051,.128,.016,.004]],
        [indigo,0x675ade],5)
    }))
  }
}

// Swept white dorsal feathers, a porcelain brow,
// indigo vertebrae and a split golden reliquary under the throat.
function devourer(root){
  const lilac=0xbac3f7,ice=0xf3f6ff,slate=0x617fbc,night=0x111b42
  part(root,'body',[0,.58,0],p=>{
    p.hull([[-.761,.443,0,.144,.138],[-.519,.517,0,.38,.346],
      [-.162,.671,0,.535,.584],[.143,.724,0,.593,.551],[.457,.701,0,.392,.372]],
    [navy,night,indigo,deep],.141)
    for(const s of sides){
      for(let i=0;i<5;i++){
        const x=-.482+i*.147,y=.596+i*.054,z=(.169+.022*i)*s
        flow(p,[[x-.238,y-.142,z+.019*s,.004],[x-.115,y-.099,z,.056,.093],
          [x+.031,y+.066,z,.076,.125],[x+.093,y+.148,z-.081*s,.059,.064]],
        [navy,i%2?dusk:deep,i%2?slate:indigo],6)
        p.rod([x-.146,y-.106,z+.055*s],[x+.069,y+.086,z+.074*s],.014,slate,.024,5)
      }
      p.gem(.169,.674,.261*s,.191,.196,.084,[deep,cobalt,lilac])
      p.gem(.194,.661,.303*s,.059,.077,.034,blue)
    }
  })
  part(root,'head',[.214,.808,0],p=>{
    p.hull([[.053,.936,0,.286,.263],[.304,.924,0,.522,.551],[.588,.796,0,.449,.419],
      [.737,.702,0,.294,.238],[.894,.691,0,.119,.062]],[indigo,deep,navy,ink],.113)
    p.hull([[.016,1.183,0,.116,.027],[.223,1.122,0,.49,.181],[.462,1.009,0,.648,.312],
      [.649,.881,0,.584,.291],[.76,.793,0,.393,.143],[.884,.742,0,.202,.067]],[ice,lilac,0xdbe1ff,lilac,slate],.079)
    p.hull([[.408,.657,0,.32,.208],[.692,.582,0,.359,.12],[.849,.651,0,.133,.069]],
      [slate,ice],.045)
    for(const s of sides){
      flow(p,[[.139,1.195,.092*s,.011],[.312,1.067,.238*s,.072],
        [.487,.958,.286*s,.065],[.607,.827,.278*s,.054],[.754,.735,.181*s,.012]],[ice,pearl,lilac,ice])
      p.gem(.586,.775,.242*s,.186,.114,.084,night)
      p.gem(.614,.786,.281*s,.103,.031,.022,'+#66f7ff',5)
      flow(p,[[.573,.639,.181*s,.043],[.388,.615,.228*s,.054],[.225,.688,.311*s,.073],
        [.164,.801,.319*s,.041],[.269,.889,.297*s,.008]],[slate,indigo,cobalt,lilac])
      for(let j=0;j<3;j++)p.rod([.719-j*.047,.719,(.146+j*.024)*s],
        [.692-j*.049,.631,(.137+j*.017)*s],.024,pearl,.002,4)
    }
  })
  for(const s of sides){
    part(root,side('fin',s),[.096,1.039,.132*s],p=>{
      const z=.132*s
      flow(p,[[.262,1.013,z,.113,.088],[.061,1.144,.192*s,.089,.091],
        [-.146,1.262,.257*s,.065,.082],[-.344,1.466,.373*s,.034,.048],
        [-.442,1.664,.492*s,.006,.009]],[slate,lilac,frost,ice])
      for(let i=0;i<6;i++){
        const t=i/6,x=.102-.404*t,y=1.116+.292*t,z=(.201+.172*t)*s
        flow(p,[[x+.056,y+.042,z,.029],[x-.051,y-.008,z+.052*s,.047,.061],
          [x-.183,y+.007,z+.105*s,.034,.045],[x-.318+t*.147,y+.109,z+.116*s,.006]],
          [indigo,lilac,ice])
      }
    })
    part(root,side('leg',s),[-.161,.564,.172*s],p=>{
      const x=s*.12
      flow(p,[[-.163,.554,.148*s,.128],[-.069+x,.412,.218*s,.106],
        [-.319+x,.239,.247*s,.068],[-.293+x,.083,.261*s,.047]],
        [navy,slate,night],7)
      p.gem(-.106+x,.434,.218*s,.227,.278,.164,[ink,navy,cobalt])
      p.rod([-.311+x,.135,.261*s],[-.291+x,.081,.265*s],.052,gold,.061)
      for(const d of sides)p.rod([-.298+x,.082,.265*s],[-.132+x,.017,.243*s+d*.055],.048,ink,.002,5)
    })
    part(root,side('arm',s),[.209,.666,.219*s],p=>{
      flow(p,[[.179,.709,.198*s,.101],[.316,.442,.314*s,.078],[.298,.237,.389*s,.045],
        [.371,.108,.406*s,.041]],[indigo,deep,ink])
      p.rod([.311,.262,.387*s],[.321,.212,.396*s],.06,gold,.063)
      for(let i=0;i<3;i++)p.rod([.348,.148,.401*s],[.494,.023,(.335+.062*i)*s],.035,navy,.005)
      flow(p,[[.264,.651,.196*s,.057],[.551,.524,.336*s,.062,.089],
        [.749,.479,.437*s,.048,.076],[.929,.312,.469*s,.029,.047],
        [.942,.142,.437*s,.019],[.857,.083,.391*s,.003]],[slate,ice,frost,slate,lilac])
    })
    part(root,side('tendril',s),[.053,.844,.209*s],p=>{
      flow(p,[[.215,.867,.178*s,.112],[.019,.892,.304*s,.092,.162],[-.197,.709,.395*s,.076,.099],
        [-.45,.647,.432*s,.057,.077],[-.759,.789,.522*s,.063,.084],
        [-.943,.648,.581*s,.049],[-1.03,.591,.539*s,.013]], [slate,lilac,ice,lilac,frost,slate])
      flow(p,[[.163,.784,.197*s,.087],[.076,.592,.405*s,.088,.121],
        [-.146,.533,.479*s,.065,.087],[-.327,.324,.467*s,.031,.061],
        [-.551,.247,.499*s,.047],[-.816,.314,.611*s,.039],[-.926,.221,.577*s,.004]],
      [slate,ice,lilac,ice,slate,night])
    })
  }
  part(root,'tail',[-.458,.502,0],p=>{
    flow(p,[[-.35,.552,0,.161],[-.622,.384,0,.124],[-.801,.157,.069,.098],
      [-1.04,.118,.103,.067],[-1.209,.223,.117,.053],[-1.451,.09,.084,.025],[-1.572,.118,.078,.004]],
    [navy,indigo,night,dusk,ink,deep],7)
    for(const s of sides){
      flow(p,[[-.456,.512,.077*s,.064],[-.581,.325,.166*s,.067,.087],
        [-.804,.298,.235*s,.058,.054],[-1.017,.161,.279*s,.042,.062],
        [-1.177,.189,.254*s,.029],[-1.276,.166,.232*s,.006]],[slate,lilac,ice,frost,slate])
    }
  })
  part(root,'crest',[.461,.616,0],p=>{
    // Two sides of a filigree frame with a dark blue jewel.
    for(const s of sides){
      p.rod([.425,.642,.121*s],[.514,.463,.092*s],.014,honey,.018,5)
      p.rod([.514,.463,.092*s],[.552,.193,.082*s],.016,gold,.009,4)
      p.rod([.514,.463,.092*s],[.622,.168,.069*s],.016,gold,.009,4)
      p.rod([.552,.193,.082*s],[.622,.168,.069*s],.009,honey,.009,4)
      p.gem(.55,.357,.091*s,.051,.083,.048,indigo)
    }
  })
}

const oceanRoster={
  seaborn_01:slider,seaborn_02:founder,seaborn_03:sailer,seaborn_04:surger,
  seaborn_05:predator,seaborn_06:breaker,seaborn_07:impaler,seaborn_08:r=>reaper(r,false),
  seaborn_09:crawler,seaborn_10:guide,seaborn_11:r=>spitter(r,false),seaborn_12:bishop,
  seaborn_15:devourer,seaborn_spawn:offspring
}

export function ocean(root,c,model,isBase,spec){
  const sculpt=oceanRoster[spec.id]
  if(!sculpt)throw new Error('未知海嗣模型 '+spec.id)
  sculpt(root)
}
