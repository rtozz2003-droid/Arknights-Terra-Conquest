import {Paint} from './effects.js'
import {dist,step,inRange} from './rules/hex.js'
import {previewImpact,playerId,sideOf} from './rules.js'
import {lanceLine} from './skills.js'
import {tileKey} from './terrain.js'
import {SPECS} from './roster.js'
import {BUILDINGS} from './rules/structures.js'
import {drawStatus,readStatus} from './statusfx.js'

const {sin,cos,PI}=Math
const turn=PI*2, sixth=PI/3
const worldPoint=(v,dy=.125)=>[v.x,v.y+dy,v.z]
const move=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
const up=(p,h)=>[p[0],p[1]+h,p[2]]
const rim=(p,r,angle,h=0)=>move(p,r*cos(angle),h,r*sin(angle))
const mix=(a,b,k,h=0)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k+h,a[2]+(b[2]-a[2])*k]
const clamp=x=>Math.max(0,Math.min(x,1))
const wave=x=>.5+.5*sin(x)
const phase=x=>x-Math.floor(x)
const ease=x=>1-(1-clamp(x))**3
const ivory=0xfffbe5,friend=0x58fbff,hostile=0xff6445
const inks={
  ritual:[0x6f091f,0xe5213b,0xffb65b],
  fog:[0x080c21,0x574187,0xc995ff],
  arena:[0x833a0e,0xffaf21,0xfff488],
  grid:[0x043e57,0x03c3b6,0x76fff8],
  tide:[0x221660,0x4647da,0x4bffed]
}

// Intersect every footprint with real tiles (odd-column hexes, cliffs,
// edited boards and map edges). Interior edges do not duplicate the frame.
function footprint(world,origin,radius,allowed=()=>true){
  const {game}=world,out=[]
  for(const tile of game.tiles){
    if(tile.void)continue
    const d=dist(origin,tile)
    if(d>radius||!allowed(tile))continue
    const p=worldPoint(world.position(tile),.113),edges=[]
    for(let i=0;i<6;i++){
      const n=step(game,tile,i)
      if(n&&dist(origin,n)<=radius&&allowed(n)&&tile.high===n.high&&tile.river===n.river)continue
      const a=i*sixth-PI/2
      edges.push([rim(p,.934,a-sixth*.5),rim(p,.934,a+sixth*.5),a])
    }
    out.push({p,edges,d,key:tileKey(tile),seed:tile.c*1.317+tile.r*3.418})
  }
  return out
}

function border(b,g,edges,t,c,accent,alpha,w=.032){
  for(const [a,z,dir] of edges){
    b.line(a,z,w,c,alpha)
    const m=phase(dir*.42+t*.63),h=sin(PI*m)
    g.line(mix(a,z,Math.max(0,m-.34)),mix(a,z,m),.002,accent,h*alpha,w)
  }
}

function ritual(b,g,p,t,core,c,light,a){
  const r=core?.66:.39,spin=t*.42
  b.ring(p,r,.059,c,a,3,spin)
  if(core)b.ring(p,.7,.047,c,a,24)
  for(let i=0;i<3;i++){
    const angle=i*turn/3+spin,tip=rim(p,r,angle)
    const k=phase(i*.31+t*.61)
    b.line(tip,rim(p,r*.4,angle),.053,c,a,.004)
    const slash=rim(p,r*1.1,angle+sixth)
    b.tri(slash,rim(p,r*.35,angle+.34),rim(p,r*.45,angle+sixth),0xff7449,a,a*.34,a)
    g.line(slash,rim(p,r*.57,angle+sixth+.44),.021,light,a,.006)
    b.gem(up(tip,.4*k),.073,.153,c,a*sin(k*PI),-.09,angle)
    g.gem(tip,.05,.09,light,a)
  }
  if(core){
    b.gem(up(p,.16),.179,.42,c,.74*a)
    g.gem(up(p,.167),.074,.23,light,.86*a)
  }else{
    b.gem(up(p,.07),.102,.17,c,.91*a)
  }
}

function fog(b,g,p,t,core,c,light,a){
  const n=core?7:4
  for(let i=0;i<n;i++){
    const angle=i*turn/n-t*.41
    const h=wave(t*2.21+i*1.28)
    const q=rim(p,.46+.09*sin(3*t+i),angle,.08+.11*h)
    b.gem(q,.3,.15+.16*h,0x0c0e1e,a*.67,.29,angle+PI/2)
    b.line(q,rim(p,.61,angle+.75,.27*h),.085,c,.67*a,0)
    g.gem(rim(p,.58,angle,.17+.3*h),.04,.081,light,a*h)
  }
  const r=core?.48:.25
  for(let i=0;i<6;i++){
    const angle=i*sixth
    const tip=rim(p,r,angle)
    b.line(p,tip,.047,light,a,.012)
    if(core)for(const sign of [-1,1])g.line(rim(p,r*.55,angle),rim(p,r*.86,angle+sign*.32),.022,light,.9*a)
  }
}

function arena(b,g,p,t,core,c,light,a,seat){
  const r=core?.63:.4
  b.ring(p,r,.054,c,a,20)
  for(let i=0;i<(core?10:4);i++){
    const sign=i%2?1:-1
    const angle=seat*PI/2+sign*(.38+Math.floor(i/2)*(core?.46:1.37))
    const peak=rim(p,r+.185,angle+sign*.18,.09)
    b.tri(rim(p,r,angle),rim(p,r+.13,angle),peak,light,.87*a)
    g.line(rim(p,r-.055,angle),peak,.021,c,a*wave(t*3-i*.42))
  }
  if(!core){
    b.ring(p,.18,.068,light,a,4)
    return
  }
  // A three-pointed crown over the laurels.
  for(let i=-1;i<=1;i++){
    const foot=move(p,i*.18,0,.15*seat),tip=move(p,i*.35,.055,(i?-.19:-.35)*seat)
    b.tri(move(foot,-.118,0,0),move(foot,.118,0,0),tip,c,a)
    g.gem(tip,.057,.09,light,.86*a)
  }
  b.line(move(p,-.3,0,.22*seat),move(p,.3,0,.22*seat),.046,light,a)
}

function grid(b,g,p,t,core,c,light,a){
  b.ring(p,core?.34:.185,.047,light,a,6)
  for(let i=0;i<(core?6:3);i++){
    const dir=i*(core?1:2)*sixth
    const start=rim(p,core?.34:.185,dir),bend=rim(p,.52,dir),end=rim(p,.731,dir+.29)
    b.line(start,bend,.032,c,a)
    b.line(bend,end,.032,c,a)
    b.ring(end,.078,.057,light,a,4)
    const k=phase(.86*t-i*.43)
    const bead=k<.5?mix(start,bend,k*2):mix(bend,end,k*2-1)
    g.gem(bead,.071,.094,light,a*sin(PI*k))
  }
  if(core){
    for(let j=0;j<3;j++){
      const x=(j-1)*.12,h=.15+.18*wave(4*t-j)
      const q=move(p,x,0,0)
      b.line(q,up(q,h),.05,c,.77*a)
      g.line(q,up(q,h),.018,light,.95*a)
    }
  }
}

function tide(b,g,p,t,core,c,light,a){
  for(let i=0;i<3;i++){
    const angle=i*turn/3+t*.6
    const d=(core?.62:.51)+.07*sin(3*t+i)
    let prev=p
    for(let k=1;k<=7;k++){
      const u=k/7
      const pt=rim(p,d*u,angle-1.71*(1-u),.01+.09*u)
      b.line(prev,pt,.133-.08*u,c,.91*a,.128-.08*u)
      if(k>=3)g.line(prev,pt,.017,light,.59*a,.024)
      prev=pt
    }
    const h=.12+.19*wave(3*t+i)
    b.gem(prev,.087,h,0x39b7e6,a,.116,angle)
    g.gem(up(prev,h*.6),.055,.109,light,.85*a,.06,angle)
  }
  if(core){
    b.ring(p,.75,.061,c,a,18,t)
    g.ring(p,.74,.026,light,.72*a,18,t)
  }
}

const glyphs={ritual,fog,arena,grid,tide}
function drawField(b,g,zone,now,seat){
  if(now<zone.begin)return
  const {kind,cells,remaining,own}=zone
  const [base,ink,accent]=inks[kind]
  const t=now*.001
  const teamInk=own?friend:hostile
  for(const {p,d,edges,seed} of cells){
    const alpha=ease((now-zone.begin-92*d)/460)
    if(!alpha)continue
    const core=d===0
    const clock=t+(core?0:seed)
    const centered=core?.84:kind==='fog'?.76:.56
    b.wash(p,.93,base,alpha*centered,alpha*(core?.54:.31))
    g.wash(p,.93,ink,0,alpha*(.095+.11*wave(3.12*clock)))
    if(core)g.wash(p,.49,accent,alpha*(.14+.135*wave(2.6*t)))
    border(b,g,edges,t,ink,accent,.98*alpha,.049)
    for(const [, ,angle] of edges){
      const m=rim(p,.74,angle),r=own?.84:.64
      b.tri(rim(m,.094,angle-PI/2),rim(m,.094,angle+PI/2),rim(p,r,angle),teamInk,.94*alpha)
    }
    glyphs[kind](b,g,p,clock,core,ink,accent,alpha*(core?1:.82),seat)
    if(core){
      const n=Math.min(6,remaining)
      for(let i=0;i<n;i++){
        const q=move(p,(i-(n-1)/2)*.19,.174,.665*seat)
        b.gem(q,.1,.12,0x132234,alpha)
        g.gem(q,.078,.11,teamInk,alpha)
      }
    }
  }
}

// Stacked zones share a segmented outer rim. Keep visible allegiance ticks
// for both owners even when one sigil is directly above the other.
function overlap(b,g,cell,now){
  const visible=cell.layers.filter(z=>now>=z.begin)
  if(visible.length<2)return
  const n=visible.length,arc=turn/n
  const p=up(cell.p,.064)
  for(let i=0;i<n;i++){
    const {kind,own}=visible[i]
    const dir=i*arc+PI*.5
    const m=Math.max(2,Math.ceil(24/n))
    b.ring(p,.849,.077,0x192037,.84,m,dir-arc*.49,arc*.98)
    b.ring(p,.842,.064,inks[kind][1],.98,m,dir-arc*.447,arc*.894)
    g.gem(rim(p,.803,dir,.072),.059,.102,own?friend:hostile,.93)
  }
}

function drawShell(b,g,s,now){
  if(now<s.begin)return
  const t=now*.001,p=s.at,flame=0xff3d24
  const c=s.own?0xff922a:flame
  const pulse=wave(t*5)
  for(const {p,edges} of s.cells){
    b.wash(p,.9,c,.072,.22+.125*pulse)
    border(b,g,edges,t,c,0xff9641,.78,.057)
  }
  b.ring(p,.66,.093,0x400e1d,.85,24)
  b.ring(p,.645,.057,c,.96,24)
  b.ring(p,.61-.41*pulse,.048,0xff7c37,.85-pulse*.57,18)
  // Occupants can hide the floor target. Paired floating sights stay
  // legible on both sides of the silhouette without covering its face.
  for(const sign of [-1,1]){
    const q=move(p,sign*(.82-.08*pulse),.62+.053*pulse,0)
    const inward=move(q,-sign*.18,0,0)
    for(const side of [-1,1]){
      const wing=up(q,.21*side)
      b.line(inward,wing,.065,0x581925,.96)
      b.line(inward,wing,.04,c,.96)
      g.line(inward,wing,.017,ivory,.7)
    }
  }
  for(let i=0;i<4;i++){
    const a=i*PI/2+.5*sin(.86*t)
    const q=rim(p,.84,a)
    b.line(q,rim(p,.23,a),.056,c,.99,.021)
    g.line(q,rim(p,.35,a),.021,ivory,.76,.006)
    b.tri(rim(p,.74,a-.14,.15),rim(p,.74,a+.14,.15),rim(p,.55,a,.07),c,.92)
  }
  if(!s.from)return
  const link=k=>mix(s.from,p,k,.28+1.21*sin(k*PI))
  // A travelling bead indicates the direction of the delayed shot.
  for(let i=0;i<21;i++){
    const k=(i+phase(.81*t))/21
    b.line(link(k),link(k+.017),.026,c,.77)
  }
  const pos=phase(.63*t)
  g.gem(link(pos),.099,.137,s.own?friend:0xffb680,.93)
}

const buildingInks={
  charger:[0x18a9c9,0x77ffe9],jammer:[0x773397,0xe384ff],furnace:[0xea502b,0xffcc68],
  mine:[0xff8a32,0xffea9b],turret:[0xf2471b,0xffcf38],mortar:[0xee571d,0xffb04c],
  roller:[0xe77925,0xffef52],factory:[0x53d28d,0xb2ffc9]
}
function structure(b,g,s,t){
  const {object,at,cells,targets,id}=s
  if(!object.node.visible||object.death)return
  const q=object.info
  const [ink,accent]=buildingInks[id]
  const k=t+q.id*.38
  if(cells){
    for(const {edges,seed} of cells){
      if(!edges.length)continue
      border(b,g,edges,t*.67,ink,accent,.42+.26*wave(t+seed*.29),.034)
    }
    for(const target of targets){
      if(!target?.node.visible)continue
      const dest=worldPoint(target.node.position,.214)
      const phaseT=phase(t*.65+target.info.id*.42)
      const p=mix(at,dest,phaseT,.17+.34*sin(PI*phaseT))
      const tail=mix(at,dest,Math.max(0,phaseT-.16),.19+.21*sin(PI*phaseT))
      b.line(p,tail,.052,ink,.88*sin(PI*phaseT),.001)
      g.gem(p,.058,.091,accent,sin(PI*phaseT))
      if(id==='jammer')b.ring(dest,.65,.054,ink,.68,4,-k)
    }
  }
  const pivot=worldPoint(object.node.position,.087)
  const n=id==='turret'?Math.max(1,q.chain||0):id==='factory'?q.age%2?2:1:3
  for(let i=0;i<n;i++){
    const angle=k*1.13+i*turn/n
    const pt=rim(pivot,.69,angle,.09)
    const h=.09+.13*wave(t*4+i)
    b.ring(pivot,.72,.056,ink,.88,5,angle,.73,.08)
    g.gem(pt,.077,h,accent,.81)
  }
}

const weather={
  volcano:[0xff4b17,0xffed61],storm:[0xee6931,0xfff1aa],thunder:[0x357eff,0xa1fcff],
  polar:[0x2383e7,0xc6ffff],abyss:[0x7e25cc,0xf196ff]
}
function drawWeather(b,g,item,t){
  const {p,kind,seed,warning,direction,center}=item
  const [ink,light]=weather[kind]
  const u=wave(t*2.1+seed)
  if(warning){
    const k=wave(t*5.2)
    b.ring(p,.932,.117,0xff4419,.47+.46*k,6)
    b.wash(p,.816,0xff4e15,.08,.21+.16*k)
    g.ring(p,.918,.035,light,.1+.65*k,6)
    if(kind==='thunder'){
      const size=center?.54:.31
      const a=move(p,.41*size,0,-size),m=move(p,-.49*size,0,.053),x=move(p,.42*size,0,-.04),z=move(p,-.32*size,0,size)
      b.tri(a,m,x,ink,.96)
      b.tri(m,x,z,ink,.96)
      g.line(m,a,.064,light,.94,.01)
      g.line(x,z,.064,light,.94,.01)
      if(center)b.ring(p,.67-.19*k,.065,0xff6328,.94,16)
    }else if(kind==='storm'){
      const q=rim(p,.6*(phase(.8*t)-.5),direction,.1)
      for(let j=0;j<2;j++){
        const tip=rim(q,.22-j*.29,direction)
        for(const sign of [-1,1]){
          const tail=rim(tip,.43,direction+PI+sign*.79)
          b.line(tail,tip,.064,ink,.96)
          g.line(tail,tip,.028,light,.96)
        }
      }
    }else{
      for(let i=0;i<3;i++){
        const a=i*turn/3+seed
        b.gem(rim(p,.29,a,.03),.084,.181+.29*wave(t*4+i+seed),ink,.96,.12,a)
        g.gem(rim(p,.31,a,.56*u),.053,.132,light,.88)
      }
    }
  }else if(kind==='abyss'){
    for(let i=0;i<2;i++){
      const a=seed-t*.62+PI*i
      b.ring(p,.43+.12*u,.06,ink,.65,6,a,1.44,.07)
      g.gem(rim(p,.46,a,.07+u*.28),.036,.096,light,.62)
    }
  }else if(kind==='polar'){
    const a=seed+t*.4
    b.gem(rim(p,.58,a,.06+.21*u),.057,.12,ink,.6)
    g.gem(rim(p,.58,a,.09+.21*u),.043,.08,light,.85)
  }
}

// One-shot pulses do not depend on a living caster. Final ticks, heals,
// blight damage and impacts survive removal of the source and the field.
const recruitPulses={
  '破土震荡':'quake','眩晕打击':'concussion','折刺':'snap','应激分裂':'fission','侵蚀爆发':'corrode'
}
function hitFlash(b,g,event,now){
  const {at:p,kind,cells,start,style}=event
  const k=(now-start)/event.duration
  if(k<0||k>=1)return
  const a=1-k*k,peak=sin(PI*k)
  if(kind==='quake'){
    g.ring(p,.36+1.54*ease(k),.073,0xff9a5f,a,18)
    for(let i=0;i<6;i++){
      const angle=i*sixth
      const q=rim(p,.4+.94*ease(k),angle)
      b.gem(q,.141,.51*peak,0xa23024,a,.144,angle)
      g.line(p,q,.047,0xff7d51,a,.011)
    }
    return
  }
  if(kind==='snap'){
    for(let i=0;i<6;i++){
      const theta=i*sixth+.23
      const shard=rim(p,.33+.53*ease(k),theta,.67*(1-k)+peak*(.19+.095*(i%3)))
      b.gem(shard,.067,.187,0xc82b2c,a,.142,theta+k*4)
      g.line(shard,up(shard,.13),.021,0xffb052,a,.004)
    }
    return
  }
  if(kind==='concussion'){
    for(let i=0;i<3;i++){
      const angle=i*turn/3+k*4
      b.ring(up(p,1.43+.22*k),.57,.066,0xffb429,a,9,angle,1.54)
      g.gem(rim(p,.58,angle,1.46+.22*k),.134,.221,0xfff6a1,a)
    }
    return
  }
  if(kind==='fission'||kind==='corrode'){
    const split=kind==='fission'
    const ink=split?0xe51e57:0xff8833,edge=split?0x8affea:0xffeba8
    for(let i=0;i<6;i++){
      const theta=i*sixth+k*.56
      const tip=rim(p,.39+.41*peak,theta,.24+.67*peak)
      b.line(up(p,.36),tip,.086,ink,a,.012)
      g.gem(tip,.064,.19,edge,a,.12,theta)
    }
    b.ring(p,.74,.081,ink,a,12)
    g.wash(p,.78,edge,.48*peak)
    return
  }
  if(kind==='landing'){
    b.ring(p,.23+.37*ease(k),.055*(1-k),0xffedc6,.62*(1-k),18)
    return
  }
  if(cells){
    const [,ink,accent]=inks[kind]
    for(const cell of cells){
      const q=cell.p,m=clamp((k-.098*cell.d)*1.29)
      const h=sin(PI*m)
      b.ring(q,.28+.64*ease(m),.13,ink,h*.89,6,0,turn,.18*h)
      g.ring(q,.27+.64*ease(m),.047,accent,h*.86,6)
      for(let i=0;i<3;i++){
        const x=rim(q,.49,i*turn/3+m)
        g.line(x,up(x,.9*h),.04,accent,h*.83,.004)
      }
    }
    return
  }
  if(style==='weather'){
    const [ink,bright]=weather[kind]
    b.ring(p,.21+.71*ease(k),.16,ink,a,12,0,turn,peak*.26)
    if(kind==='thunder'){
      let q=p
      for(let i=1;i<=9;i++){
        const r=rim(p,.16,i*2.343+Math.floor(k*12),.42*i)
        b.line(q,r,.086,ink,a)
        g.line(q,r,.035,bright,a)
        q=r
      }
    }
    for(let i=0;i<6;i++){
      const angle=i*sixth+3*k
      const q=rim(p,.64*ease(k),angle,.14+.63*peak)
      if(kind==='storm'){
        b.line(q,rim(p,.84,angle+.69,.7*peak+.18),.108,bright,.85*a,.01)
      }else{
        b.gem(q,.098,.32*peak,ink,a,.17,angle)
        g.gem(q,.067,.23*peak,bright,a,.13,angle)
      }
    }
    return
  }
  if(kind==='vow'){
    const h=1.17*peak
    for(let i=0;i<6;i++){
      const angle=i*sixth+.42*k
      const x=rim(p,.732,angle-.41),y=rim(p,.732,angle+.41)
      const top=rim(p,.732,angle,h)
      b.tri(x,y,top,0x16d897,.34*a,.34*a,a)
      g.line(x,top,.054,0xffeb82,a,.017)
      g.line(y,top,.054,0xffeb82,a,.017)
    }
    g.wash(p,.87,0x78ffb4,a*.71)
    return
  }
  const good=kind==='heal',shield=kind==='shield'
  const ink=good?0x32dea4:shield?0x3dc8fa:kind==='nerve'?0xad4ee3:0xe32e43
  b.ring(p,.57+.19*k,.068,ink,a*.82,14)
  for(let i=0;i<(good?3:6);i++){
    const theta=i*turn/(good?3:6)+k
    const q=rim(p,.55,theta,.11+k*.91)
    if(good){
      b.line(move(q,-.121,0,0),move(q,.121,0,0),.057,ink,a)
      b.line(up(q,-.17),up(q,.17),.041,ink,a)
      g.gem(q,.047,.091,ivory,a)
    }else{
      b.gem(q,.084,.21,ink,.84*a,.12,theta)
      g.gem(q,.047,.13,ivory,.74*a)
    }
  }
}

const zoneKey=z=>z.kind+'/'+z.team+'/'+tileKey(z)
function sameState(a,b){
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length&&keys.every(k=>a[k]===b[k])
}

// Simulate one *legal* command on a private snapshot only when the hovered
// cell changes. In particular, branching shots are never guessed from a
// circle: their order follows the skill's real chain, mark and health rules.
function preview(world,action){
  const {game}=world
  const owner=sideOf(game,game.turn),side=game.teams[playerId(game,game.turn)]
  const actor=game.pieces.find(p=>p.id===action.id)
  const at=worldPoint(world.position(action),.178)
  const dots=[],areas=[]
  const target=t=>{
    const q=game.pieces.find(p=>!dist(p,t))
    if(q&&!dots.some(d=>d.id===q.id))dots.push({id:q.id,p:worldPoint(world.position(q),.242),ally:q.team===owner})
  }
  const summons=events=>{
    for(const e of events)if(e.type==='spawn'&&['seaborn_injector','seaborn_split'].includes(e.source))
      areas.push({cells:footprint(world,e,0),color:e.team===owner?0xffd479:0xff795f})
  }
  if(action.type==='build'){
    const def=BUILDINGS[side.buildings[action.index]]
    if(!def?.range||def.id==='roller')return null
    const color=buildingInks[def.id][1]
    const cells=footprint(world,action,def.range,t=>
      !['turret','mortar'].includes(def.id)||inRange(game,action,t,def.range,def.id==='mortar'))
    areas.push({cells,color})
    return {at,dots,areas,color}
  }
  const def=action.type==='play'?SPECS[side.hand[action.index]]:SPECS[actor?.spec]
  if(action.type==='play'&&def?.kind!=='spell')return null
  const impact=previewImpact(game,action)
  if(!impact)return null
  const {projected,losses}=impact
  if(action.type==='attack'){
    target(action)
    summons(projected.events)
    return {at,dots,areas,losses,color:0xff472c}
  }
  if(!def?.skill)return null
  const cue=projected.events.find(e=>e.type==='skill'&&e.source)
  if(!cue)return null
  const {fx,radius,target:which}=actor?.released&&def.releasedSkill||def.skill
  const field=fx.field&&(!fx.runup||actor?.stride>=fx.runup)?fx.field:null
  const color=inks[field]?.[1]||(fx.delay?0xff6238:which==='ally'||fx.allies||fx.relay||fx.arrivalHeal?0x25edbc:0xdb85ff)
  // Damage and death passives can leave a second zone at a different hex.
  // Include them while keeping already active unrelated fields distinct.
  for(const z of projected.fields||[]){
    const direct=field===z.kind&&z.team===owner&&!dist(z,fx.atSelf?actor:action)
    if(!direct&&game.fields?.some(old=>zoneKey(old)===zoneKey(z)&&old.remaining===z.remaining&&old.round===z.round))continue
    areas.push({cells:footprint(world,z,z.radius),color:inks[z.kind]?.[1]||color})
  }
  if(fx.pierce){
    const lane=new Set(lanceLine(game,actor,action))
    areas.push({cells:footprint(world,actor,3,t=>lane.has(t)),color:0xbfeaff})
  }else if(['wall','raise','freeze','flood'].includes(fx.tactic)){
    const changed=new Set(projected.tiles.filter((t,i)=>t.temporary&&!game.tiles[i].temporary).map(tileKey))
    const ink={wall:0xfc596b,raise:0xb0e8ff,freeze:0x65dfff,flood:0x3ef6dc}[fx.tactic]
    areas.push({cells:footprint(world,action,radius,t=>changed.has(tileKey(t))),color:ink})
  }else if(fx.delay){
    for(const shell of projected.shells.slice(game.shells.length)){
      areas.push({cells:footprint(world,shell,shell.radius??0),color:0xff6531})
    }
  }else{
    const chosen=game.pieces.find(p=>!dist(p,action))
    const splash=fx.relay||fx.ambush||fx.echoAlarm&&chosen?.status.alarm||fx.shareShield&&chosen?.shield
    const reach=Math.max(radius,splash?1:0)
    if(reach&&(!field||fx.atSelf||reach>1))areas.push({cells:footprint(world,action,reach,
      fx.enemies?t=>dist(t,action)>0:undefined),color})
  }
  if(fx.burrow)areas.push({cells:footprint(world,action,1,t=>dist(t,action)===1),color:0xff7551})
  for(const t of cue.targets||[])target(t)
  summons(projected.events)
  // Show the rush lane and the actual destination of displacements on hover.
  for(const e of projected.events)if(e.type==='move'){
    if(fx.chargeLane&&e.actor===actor.id&&e.path){
      const path=new Set(e.path.map(tileKey))
      areas.push({cells:footprint(world,actor,4,t=>path.has(tileKey(t))),color:0xff795f})
    }
    areas.push({cells:footprint(world,e,0),color:e.team===owner?0x55ffca:0xffba60})
  }
  return {at,dots,areas,losses,color,chain:!!fx.chain}
}

function drawPreview(b,g,{at,dots,areas,color,chain},t){
  for(const {cells,color:accent} of areas)for(const {p,edges} of cells){
    b.wash(p,.852,accent,.089,.26+.079*sin(t*4.3))
    border(b,g,edges,t,accent,ivory,.98,.059)
    for(const [start,end] of edges){
      const mid=mix(start,end,.5)
      const endcap=mix(mid,p,.13)
      g.tri(mix(start,end,.39),mix(start,end,.61),endcap,ivory,.92)
    }
  }
  for(let i=0;i<4;i++){
    const a=t*.68+i*PI/2
    b.ring(at,.661,.082,0x0c1632,.9,6,a,.98)
    g.ring(at,.642,.048,color,.96,6,a,.98)
  }
  let previous
  for(const {p,ally} of dots){
    const c=ally?0x46ffbf:0xff542e
    for(let i=0;i<3;i++){
      const a=i*turn/3+PI/2,r=.86-.064*wave(t*5)
      const u=rim(p,r,a-.14,.09),v=rim(p,r,a+.14,.09)
      const tip=rim(p,r-.22,a,.09)
      b.tri(u,v,tip,c,.95)
      g.line(u,v,.028,ivory,.88)
    }
    if(chain&&previous){
      const bridge=k=>mix(previous,p,k,.38+.81*sin(k*PI))
      for(let i=0;i<12;i++){
        const k=(i+phase(t*2.4))/12
        const start=bridge(k),end=bridge(Math.min(1,k+.058))
        b.line(start,end,.045,0x492069,.84)
        g.line(start,end,.024,color,.98)
      }
      g.gem(bridge(phase(t)),.084,.114,ivory,.94)
    }
    previous=p
  }
}

// A moving pearl follows each surviving link to the central barrier.
function drawPact(b,g,{heart,nests},t){
  const aqua=0x79ffee,coral=0xff8f8c
  for(const nest of nests){
    const point=k=>mix(nest,heart,k,.09+.35*sin(k*PI))
    for(let i=1;i<16;i++){
      const a=point(i/18),z=point((i+1)/18)
      b.line(a,z,.075,0x162753,.72)
      g.line(a,z,.034,aqua,.65)
    }
    const bead=point(.08+.79*phase(t*.47))
    g.gem(bead,.11,.17,aqua,.94)
    b.ring(nest,.95,.07,coral,.96,6)
    for(let j=0;j<6;j++)g.gem(rim(nest,.9,j*sixth,.095),.062,.14,coral,.88)
  }
  const pulse=wave(t*2.4)
  for(let i=0;i<12;i++){
    const a=i*PI/6+t*.26
    const u=rim(heart,.99,a),v=rim(heart,.99,a+PI/6)
    const tip=rim(heart,.94,a+PI/12,.64+.29*pulse)
    b.tri(u,v,tip,0x50f4f0,.33,.33,.03)
    g.line(u,v,.061,aqua,.9)
    if(i%2===0)g.gem(tip,.047,.113,aqua,.63)
  }
}

// Two draw calls for every persistent hazard, piece status and passive
// together. Geometry follows animated world positions rather than logical
// destinations. A sync can be a fresh object after loading or reconnecting.
export class FieldFX {
  constructor(parent){
    this.parent=parent
    this.clear()
  }
  clear(){
    this.body?.dispose()
    this.glow?.dispose()
    this.body=this.glow=null
    this.zones=[]
    this.overlaps=[]
    this.shells=[]
    this.pulses=[]
    this.stations=[]
    this.pact=null
    this.weather=[]
    this.units=new Map()
    this.arrivals=new Map()
    this.hits=new Map()
    this.resolve=[]
    this.preview=null
  }
  aim(world,action){
    this.preview=action&&action.type!=='move'?preview(world,action):null
  }
  cue({actor,hit,arrivals,spec}){
    if(actor!=null)this.hits.set(actor,Math.max(hit,this.hits.get(actor)||0))
    for(const [key,time] of arrivals){
      this.arrivals.set(key,Math.max(time,this.arrivals.get(key)||0))
    }
    this.resolve.push({effect:spec?.id,hit})
  }
  trigger(e,to,start,map){
    const at=worldPoint(to)
    if(e.kind==='landing'){
      this.pulses.push({kind:'landing',at:worldPoint(to,.146),start,duration:185})
    }else if(e.type==='skill'&&recruitPulses[e.text]){
      this.pulses.push({kind:recruitPulses[e.text],at,start,duration:630})
    }else if(e.type==='skill'&&glyphs[e.kind]){
      this.pulses.push({kind:e.kind,origin:e,at,start,duration:740})
    }else if(e.type==='hazard'&&weather[map]){
      this.pulses.push({kind:map,at,start,style:'weather',duration:660})
    }else if(e.type==='heal'||e.type==='shield'){
      this.pulses.push({kind:e.type,at,start,duration:487})
    }else if(e.type==='skill'&&e.text==='神经爆发'){
      this.pulses.push({kind:'nerve',at,start,duration:580})
    }else if(e.type==='skill'&&e.text==='誓约守护'){
      this.pulses.push({kind:'vow',at,start,duration:640})
    }else if(e.type==='damage'&&e.text!=='衰减'){
      // Most attacks already supply their own contact animation. This
      // covers unaccompanied damage on turn start (e.g. wither) instead.
      this.pulses.push({kind:'damage',at,start,key:tileKey(e),duration:390})
    }
  }
  sync(world,now,first=false){
    const {game,team,objects,hazard}=world
    this.seat=(world.reversed??team)?-1:1
    this.pulses=this.pulses.filter(e=>!e.key||e.ready||!this.arrivals.has(e.key))
    for(const e of this.pulses){
      if(e.origin&&!e.cells)e.cells=footprint(world,e.origin,e.origin.radius??0)
      e.ready=true
    }

    const previous=new Map(this.zones.map(z=>[z.key,z.begin]))
    const startTime=z=>first?now-1500:
      this.arrivals.get(tileKey(z))??this.resolve.find(e=>e.effect===(z.effect||z.spec))?.hit??now
    this.zones=[]
    const layers=new Map()
    for(const z of game.fields||[]){
      if(!glyphs[z.kind]||!z.remaining)continue
      const key=zoneKey(z)
      const zone={key,kind:z.kind,cells:footprint(world,z,z.radius??0),
        begin:previous.get(key)??startTime(z),own:z.team===team,remaining:z.remaining}
      this.zones.push(zone)
      for(const cell of zone.cells){
        if(!layers.has(cell.key))layers.set(cell.key,{p:cell.p,layers:[]})
        const slots=layers.get(cell.key).layers
        if(!slots.some(s=>s.kind===zone.kind&&s.own===zone.own))slots.push(zone)
      }
    }
    this.overlaps=[...layers.values()].filter(cell=>cell.layers.length>1)
    const earlier=new Map(this.shells.map(s=>[s.key,s.begin]))
    this.shells=(game.shells||[]).map(s=>{
      const key=s.id+'/'+s.round+'/'+tileKey(s)
      const from=s.fromC==null?null:worldPoint(world.position({c:s.fromC,r:s.fromR}))
      return {key,own:s.team===team,at:worldPoint(world.position(s),.164),from,
        cells:footprint(world,s,s.radius??0),begin:earlier.get(key)??startTime(s)}
    })
    this.weather=[]
    const kind=game.map
    if(weather[kind]&&(hazard.warning||kind==='abyss'||kind==='polar')){
      // Forecast direction denotes the side the wind comes from.
      const direction=(Math.floor(game.round/4)+2)%6*sixth+PI/2
      this.weather=hazard.tiles.map(t=>({
        p:worldPoint(world.position(t),.108),kind,direction,warning:hazard.warning,
        seed:t.c*2.713+t.r*4.18,center:game.strike&&dist(game.strike,t)===0
      }))
    }

    const heart=game.pieces.find(p=>p.fort==='heart')
    const nests=heart&&game.pieces.filter(p=>p.fort==='bishop')
    this.pact=nests?.length?{heart:worldPoint(world.position(heart),.18),
      nests:nests.map(n=>worldPoint(world.position(n),.169))}:null
    const live=new Map()
    this.stations=[]
    for(const p of game.pieces){
      const object=objects.get(p.id)
      if(!object)continue
      const def=BUILDINGS[p.spec]||SPECS[p.spec]
      if(def?.kind==='building'&&buildingInks[p.spec]&&!p.status.stun){
        const radius=['charger','jammer','furnace'].includes(p.spec)?def.range:0
        const cells=radius?footprint(world,p,radius):null
        const targets=[]
        if(radius&&p.spec!=='furnace')for(const q of game.pieces){
          if((q.team===p.team)===(p.spec==='charger')&&SPECS[q.spec]?.maxEnergy&&dist(p,q)<=radius){
            targets.push(objects.get(q.id))
          }
        }
        this.stations.push({object,id:p.spec,cells,targets,at:worldPoint(world.position(p),.41)})
      }
      const previous=this.units.get(p.id)
      const next=readStatus(p)
      const unit=previous?.object===object?previous:{
        object,shown:{},queue:[],height:def?.kind==='base'?1.48:def?.kind==='summon'?.92:1.19
      }
      const last=unit.queue.at(-1)
      if(!sameState(last?.next||unit.shown,next)){
        const time=first?now:Math.max(now,object.spawn||0,object.lastChange||0,last?.time||0,
          this.arrivals.get(tileKey(p))||0,this.hits.get(p.id)||0)
        unit.queue.push({time,next})
      }
      live.set(p.id,unit)
    }
    this.units=live
    this.hits.clear()
    this.arrivals.clear()
    this.resolve.length=0
  }
  frame(now){
    const active=this.pact||this.preview||this.zones.length||this.weather.length||this.shells.length||this.stations.length||this.pulses.length
    if(!active&&!this.body){
      let any=false
      for(const {object,shown,queue} of this.units.values()){
        if(object.shield||queue.length||Object.keys(shown).length){any=true;break}
      }
      if(!any)return
    }
    if(!this.body){
      this.body=new Paint(this.parent,false,8192)
      this.glow=new Paint(this.parent,true,4096)
      this.body.mesh.name='Persistent effects'
      this.glow.mesh.name='Persistent glints'
      this.body.mesh.renderOrder=18
      this.glow.mesh.renderOrder=19
    }
    const b=this.body,g=this.glow,t=now*.001
    b.count=g.count=0
    if(this.pact)drawPact(b,g,this.pact,t)
    for(const station of this.stations)structure(b,g,station,t)
    for(const zone of this.zones)drawField(b,g,zone,now,this.seat)
    for(const cell of this.overlaps)overlap(b,g,cell,now)
    for(const item of this.weather)drawWeather(b,g,item,t)
    for(const shell of this.shells)drawShell(b,g,shell,now)
    if(this.preview)drawPreview(b,g,this.preview,t)
    for(const [id,unit] of this.units){
      const {object:o,queue}=unit
      while(queue.length&&queue[0].time<=now){
        unit.shown=queue.shift().next
        unit.active=!!Object.keys(unit.shown).length
      }
      if((!unit.active&&!o.shield)||!o.node.visible||o.removed)continue
      drawStatus(b,g,worldPoint(o.node.position,.087),t+id*.57,unit.shown,o.shield,unit.height)
    }
    let n=0
    for(const event of this.pulses){
      if(now>=event.start+event.duration)continue
      this.pulses[n++]=event
      if(!event.origin||event.cells)hitFlash(b,g,event,now)
    }
    this.pulses.length=n
    b.flush()
    g.flush()
  }
  dispose(){this.clear()}
}
