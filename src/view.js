import * as T from 'three'
import {eastStart} from './rules/starts.js'
import {RAID_MAP,fortSpec,bishops} from './raid.js'
import {Air} from './air.js'
import {makeBeacon} from './originium.js'
import {Batch,clearScenery,lighting,hangar} from './scenery.js'
import {tileKey as key,loc,elevation,makeLand,themes} from './terrain.js'
import {makeModel,animateModel,releaseModel,setReleased,setStance} from './models.js'
import {terrainNames} from './tactical-cards.js'
import {turnTo,turnFrame,planWalk,planRush,walkFrame} from './travel.js'
import {BattleFX} from './effects.js'
import {strikePhase} from './fx/signatures.js'
import {FieldFX} from './fieldfx.js'
import {sound} from './sound.js'
import {skinFor} from './coin-skin.js'
import {context,legalMoves} from './rules/combat.js'
import {rockHp} from './rules/rocks.js'
import {SPECS} from './roster.js'
import {BUILDINGS,MAPS,hazardInfo} from './rules.js'
export const spec=id=>SPECS[id]||BUILDINGS[id]
const clamp=(x,a,b)=>Math.min(Math.max(a,x),b)
const maxHealth=p=>p.maxHp||(p.fort?fortSpec(p).hp:spec(p.spec).hp)
const percent=(hp,max)=>clamp(100*hp/max,0,100)+'%'
const v3=(...a)=>new T.Vector3(...a)
const CAST_MS=870,ATTACK_MS=650,HURT_MS=210,EXIT_MS=340
const progress=(now,start,duration)=>clamp((now-start)/duration,0,1)
const pieceScale=fort=>fort==='heart'?1.23:fort?1.18:1
// Actions can overlap across different units, especially during automatic play.
// A later command may arrive before its actor has finished the previous move.
function current(queue,now){
  while(queue.length&&queue[0].end<=now)queue.shift()
  return queue[0]?.start<=now?queue[0]:null
}
function fitModel(m,desired){
  const b=new T.Box3().setFromObject(m)
  const size=b.getSize(v3()),s=desired/Math.max(size.x,size.y*1.18,size.z*1.08)
  const node=new T.Group()
  node.add(m);node.scale.setScalar(s)
  m.position.sub(v3((b.max.x+b.min.x)/2,b.min.y,(b.max.z+b.min.z)/2))
  return node
}
let thumb
const thumbs=new Map()
export function portrait(id){
  const skin=skinFor(id),key=skin?id+'/'+skin:id
  if(thumbs.has(key))return thumbs.get(key)
  if(!thumb){
    const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    r.setSize(236,190)
    const cam=new T.OrthographicCamera(-1.18,1.18,.95,-.95,.1,40)
    const scene=new T.Scene()
    lighting(scene,true)
    thumb={r,cam,scene}
  }
  const {r,cam,scene}=thumb
  const model=makeModel(spec(id),0,skin)
  const figurine=model.userData.figurine
  const m=fitModel(model,figurine?1.94:1.85)
  try{
    if(skin)cam.position.set(6,1.75,2.4)
    else if(figurine)cam.position.set(4.45,2.36,5)
    else cam.position.set(3,2.88,5)
    cam.lookAt(0,0,0)
    m.position.y=-new T.Box3().setFromObject(m).max.y/2
    scene.add(m)
    r.render(scene,cam)
    const src=r.domElement.toDataURL('image/webp',.92)
    thumbs.set(key,src)
    return src
  }finally{
    scene.remove(m)
    releaseModel(model)
  }
}
export class World {
  constructor(canvas,overlay){
    this.canvas=canvas;this.overlay=overlay
    this.r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
    this.r.shadowMap.enabled=true
    this.r.shadowMap.type=T.PCFSoftShadowMap
    this.r.shadowMap.autoUpdate=false
    this.r.shadowMap.needsUpdate=true
    this.hero=hangar()
    this.cam=new T.OrthographicCamera(-1,1,1,-1,.1,110)
    this.scene=new T.Scene()
    this.sun=lighting(this.scene)
    this.land=new T.Group();this.markers=new T.Group();this.beacon=new T.Group()
    this.scene.add(this.land,this.markers,this.beacon)
    this.objects=new Map();this.labels=[];this.fx=[]
    this.battleFX=new BattleFX(this.scene)
    this.cameraVersion=0
    this.keys=new Set();this.dragX=0;this.aim=0
    this.zoom=1;this.dx=this.dy=0
    const refresh=()=>{
      if(document.hidden)return
      this.resize()
      this.underlay=null
      this.r.shadowMap.needsUpdate=true
    }
    window.addEventListener('resize',refresh)
    window.addEventListener('pageshow',refresh)
    document.addEventListener('visibilitychange',refresh)
    if(typeof ResizeObserver!=='undefined'){
      this.observer=new ResizeObserver(refresh)
      this.observer.observe(canvas)
    }
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault()
      this.contextLost=true
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      this.contextLost=false
      this.r.resetState()
      refresh()
    })
    this.resize()
    this.loop(0)
  }
  resize(){
    // An embedded Toy can be collapsed while a save loads. Keep the last
    // valid camera until the canvas has a real layout again.
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    if(!(w>0&&h>0)){
      this.pendingSize=true
      this.w ||= 1
      this.h ||= 1
      return
    }
    this.pendingSize=false
    const ratio=Math.min(1.65,devicePixelRatio||1,Math.sqrt(2800000/(w*h)))
    const dirty=this.w!==w||this.h!==h||this.r.getPixelRatio()!==ratio||
      this.canvas.width!==Math.floor(w*ratio)||this.canvas.height!==Math.floor(h*ratio)
    this.w=w;this.h=h
    if(dirty)this.r.setDrawingBufferSize(w,h,ratio)
    this.project()
  }
  home(id){
    this.game=null;this.clearBattle()
    this.aim=0
    const skin=skinFor(id)
    if(this.hero.id!==id||this.hero.skin!==skin){
      this.r.shadowMap.needsUpdate=true
      if(this.hero.ship){
        this.hero.scene.remove(this.hero.ship)
        releaseModel(this.hero.m)
      }
      const m=makeModel(spec(id),0,skin)
      const ship=fitModel(m,skin?1.63:2.55)
      ship.position.y=.012
      this.hero.scene.add(ship)
      Object.assign(this.hero,{ship,m,id,skin})
    }
    this.project()
  }
  refreshSkin(){
    // Keep the piece's turns, animation queue, HP and label during rechecks.
    this.cameraVersion++
    for(const o of this.objects.values()){
      if(o.pSpec!=='seaborn_base'||o.model.userData.skin===skinFor(o.pSpec))continue
      o.node.remove(o.model)
      releaseModel(o.model)
      o.model=makeModel(spec(o.pSpec),o.team===this.team?0:1,skinFor(o.pSpec))
      o.node.add(o.model)
      o.updated=0
      this.r.shadowMap.needsUpdate=true
    }
  }
  removePiece(id,o){
    this.scene.remove(o.node)
    o.label?.el.remove()
    o.removed=true
    releaseModel(o.model)
    this.objects.delete(id)
    this.r.shadowMap.needsUpdate=true
  }
  clearBattle(){
    sound.clearBattle()
    this.overlay.replaceChildren()
    this.battleFX.clear()
    this.fieldFX?.clear()
    this.impactUntil=0
    for(const [id,o] of this.objects)this.removePiece(id,o)
    this.air?.dispose();this.air=null
    this.fx=[];this.labels=[]
    for(const g of [this.land,this.markers,this.beacon])clearScenery(g)
    this.lastTerrain=null
    this.beaconFrame=null;this.landDetails=null
  }
  setGame(game,team=0,seat=team,opening=game.round===1){
    this.seat=seat
    this.opening=opening
    this.startedAt=null
    this.clearBattle()
    this.game=game;this.team=team;this.map=game.mode==='raid'?RAID_MAP:MAPS.find(m=>m.id===game.map)
    this.reversed=game.mode!=='raid'&&eastStart(game,seat)
    this.air=new Air(this.scene,this.map,game.tiles)
    this.scene.background=new T.Color(themes[game.map][0])
    this.scene.fog=new T.Fog(themes[game.map][0],35,49)
    this.sun.color.set({shoal:0xd6f7ff,polar:0xd8f5ff,volcano:0xffc294,abyss:0xe1caff,storm:0xffe5b8,thunder:0xc6deff}[game.map]||0xffefd6)
    this.focus=null
    this.legal=[];this.selection=null;this.hover=null
    this.reset();this.sync(game,true)
  }
  reset(){
    this.zoom=1;this.dx=0;this.dy=0
    this.resize()
    this.r.setViewport(0,0,this.w,this.h)
    this.r.shadowMap.needsUpdate=true
    this.underlay=null
  }
  project(){
    this.cameraVersion++
    const {cam,w,h,map}=this
    const portrait=h>=w
    let d,ox,oy
    if(!this.game){
      d=portrait?Math.max(3.09*h/w,4.9):Math.max(2.95,5.15*h/w)
      ox=portrait?0:w*.172;oy=portrait?-h*.183:-h*.036
      cam.position.set(0,3.65,7.6);cam.lookAt(0,.58,0)
    }else{
      const top=portrait?90:Math.min(83,Math.max(49,h*.102))
      const bottom=portrait?192:Math.min(164,Math.max(86,h*.194))
      const available=Math.max(h*.44,h-bottom-top)
      const ratio=this.reversed?-1:1
      d=Math.max((map.cols*1.5+1.45)*h/(w*.96),(map.rows*1.732*.707+2.04)*h/available)/this.zoom
      ox=this.dx;oy=(top-bottom)/2+this.dy
      cam.position.set(0,24,24*ratio);cam.lookAt(0,0,0)
    }
    const k=d/h
    this.unit=1/k
    Object.assign(cam,{left:(-w/2-ox)*k,right:(w/2-ox)*k,top:(h/2+oy)*k,bottom:(-h/2+oy)*k})
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  zoomBy(f,x=this.w/2,y=this.h/2){
    if(!this.game)return
    const z=this.zoom
    this.zoom=clamp(z*f,.68,3.2)
    this.pan((x-this.w/2-this.dx)*(1-this.zoom/z),(y-this.h*.46-this.dy)*(1-this.zoom/z))
  }
  pan(x,y){
    if(!this.game){this.aim+=x*.009;this.r.shadowMap.needsUpdate=true;return}
    this.dx=clamp(this.dx+x,-this.w*.55*this.zoom,this.w*.55*this.zoom)
    this.dy=clamp(this.dy+y,-this.h*.44*this.zoom,this.h*.44*this.zoom)
    this.project()
  }
  screen(point){
    const p=point.clone().project(this.cam)
    return [(p.x+1)*this.w/2,(1-p.y)*this.h/2]
  }
  pick(x,y){
    if(!this.game)return
    let best=1e9,item
    for(const t of this.game.tiles){
      if(t.void)continue
      const [sx,sy]=this.screen(this.position(t))
      const dx=Math.abs(x-sx)/this.unit,dy=Math.abs(y-sy)/this.unit/.707
      if(dy<.877&&dx+dy/1.732<1.035&&dx*dx+dy*dy<best){item=t;best=dx*dx+dy*dy}
    }
    for(const piece of this.game.pieces){
      const [sx,sy]=this.screen(this.position(piece))
      if(Math.abs(x-sx)<this.unit*.45&&y<sy&&y>sy-this.unit*.95)return this.tiles.get(key(piece))
    }
    return item
  }
  position(t){return loc(this.tiles.get(key(t))||t,this.map)}
  label(t,h,html,cls,clearance,above){
    const el=document.createElement('div')
    el.className='tag '+cls;el.innerHTML=html
    this.overlay.append(el)
    const item={el,t,h,clearance,above}
    this.labels.push(item)
    return item
  }
  createPiece(p,now){
    const own=p.team===this.team,type=spec(p.spec)
    const model=makeModel(type,own?0:1,skinFor(type.id)),node=new T.Group()
    node.add(model);this.scene.add(node)
    node.position.copy(this.position(p));node.position.y+=.053
    const figurine=model.userData.figurine
    // Start in a three-quarter stance. After deployment the node turns in
    // world space, preserving the handedness of the sculpt and its equipment.
    const angle=figurine?.52:.21
    node.rotation.set(0,(this.reversed?Math.PI:0)+(own?-angle:Math.PI+angle),0,'YXZ')
    if(this.game.mode==='raid'){
      if(own&&eastStart(this.game,p.seat))node.rotation.y=Math.PI+angle
      if(p.fort==='bishop')node.rotation.y=p.c<7?-2.15:-1.06
    }
    const o={
      node,model,pSpec:p.spec,team:p.team,figurine,canTurn:type.kind!=='building'||type.id==='roller',
      spawn:now,ready:now,walks:[],turns:[],casts:[],changes:[],
      hp:p.fort?fortSpec(p).hp:type.hp,shield:0,info:p
    }
    this.objects.set(p.id,o)
    return o
  }
  healthBar(o){
    const p=o.info,base=!!p.fort||spec(o.pSpec).kind==='base',own=p.team===this.team
    const active=p.acted||p.moved,t=this.tiles.get(key(p))
    const carrying=this.game.beacon?.carrier===p.id,resting=p.bornRound===this.game.round
    const raid=this.game.mode==='raid'
    const partner=(raid||this.game.mode==='2v2')&&own&&p.seat!==this.seat
    const idleMine=base&&!p.fort&&!(t.mine&&t.stock>0)
    const fort=p.fort==='heart'?(bishops(this.game).length?'庇护':'核心'):p.fort?'主教':''
    o.marks=[fort||(!p.fort&&spec(p.spec).leader?'♛':''),raid&&own?'P'+(p.seat+1):partner?'友':(this.game.mode==='2v2'||this.game.mode==='1v2')&&base?'P'+(this.game.seats.indexOf(p.seat)+1):'',carrying?'◇':'',
      resting?'整备':p.ttl?'⌛'+p.ttl:'',p.cold?'❄'+p.cold:''].filter(Boolean)
    o.label=this.label(p,p.fort?2.25:base?1.94:carrying?2.18:1.47,
      (idleMine?'<span class="mine-alert"><u>!</u>未采矿</span>':'')+
      '<small></small>'+(base?'<b></b>':'')+'<div><i></i></div>'+
      (active&&own&&!resting?'<em>'+(p.acted?'✓':'↗')+'</em>':''),'life '+(base?'base ':'')+(own?'ally':'enemy')+(partner?' partner':'')+(p.fort?' fort':''),carrying?1.8:undefined)
    o.label.object=o
    this.updateHealth(o)
  }
  updateHealth(o){
    const el=o.label.el,extra=el.querySelector('small')
    extra.textContent=(o.shield?[...o.marks,'▰'+o.shield]:o.marks).join(' ')
    extra.hidden=!extra.textContent
    const numeral=el.querySelector('b')
    if(numeral)numeral.textContent=o.hp
    el.querySelector('i').style.width=percent(o.hp,maxHealth(o.info))
  }
  showLosses(losses=[]){
    for(const el of this.forecasts){
      el.querySelector('.forecast').remove()
      el.classList.remove('aimed','lethal')
      el.style.removeProperty('--remaining')
      el.style.removeProperty('--loss')
      if(el.classList.contains('rock'))el.hidden=true
    }
    this.forecasts=[]
    for(const {target,hp,damage,shield,revived} of losses){
      const rock=!!target.rock
      if(rock&&!this.rockBars.has(key(target))){
        const {el}=this.label(target,1.45,'<div><i></i></div>','life rock')
        this.rockBars.set(key(target),el)
      }
      const el=rock?this.rockBars.get(key(target)):this.objects.get(target.id)?.label.el
      if(!el)continue
      const max=rock?rockHp(this.game.map,target):maxHealth(target)
      const lethal=hp===0
      const structure=!rock&&(target.fort||['base','building'].includes(spec(target.spec).kind))
      const badge=document.createElement('span')
      badge.className='forecast'
      const end=rock?'击碎':structure?'摧毁':'击杀'
      badge.textContent=lethal?end+' −'+damage:revived?'复活 '+hp:
        damage?'−'+damage:shield?'盾 −'+shield:'抵挡'
      el.prepend(badge)
      el.classList.add('aimed')
      el.classList.toggle('lethal',lethal)
      el.style.setProperty('--remaining',percent(hp,max))
      el.style.setProperty('--loss',percent(damage,max))
      if(rock)el.hidden=false
      this.forecasts.push(el)
    }
  }
  sync(game,first=false){
    this.game=game
    this.r.shadowMap.needsUpdate=true
    this.tiles=new Map(game.tiles.map(t=>[key(t),t]))
    const occupied=new Set(game.pieces.map(key))
    // Plateau geometry is normally static. Uplift and high tide also change
    // the surface under units, so rebuild it only when those heights change.
    const relief=game.tiles.map(t=>t.high?'h':t.river?'r':'_').join('')
    if(this.landDetails&&this.lastRelief!==relief){
      clearScenery(this.land)
      this.landDetails=null
    }
    this.lastRelief=relief
    const sig=game.tiles.map(t=>t.rock+'-'+t.stock+(t.mine&&occupied.has(key(t))?'*':'')).join(',')+relief
    if(sig!==this.lastTerrain){
      if(!this.landDetails)this.landDetails=makeLand(this.land,this.map,game.tiles)
      this.landDetails(game.tiles,occupied)
      this.lastTerrain=sig
    }
    const now=performance.now()
    for(const {el} of this.labels)el.remove()
    this.labels=[]
    this.forecasts=[]
    this.rockBars=new Map()
    const live=new Set()
    for(const p of game.pieces){
      live.add(p.id)
      let o=this.objects.get(p.id)
      if(o&&(o.pSpec!==p.spec||o.team!==p.team)){
        this.removePiece(p.id,o)
        o=null
      }
      if(!o)o=this.createPiece(p,first?0:now)
      o.info=p
      if(p.spec==='columbia_15')setReleased(o.model,p.released)
      if(p.spec==='ursus_09'||(first&&p.spec==='ursus_14'))setStance(o.model,p)
      if(first&&p.spec==='ursus_14')o.broken=!!p.status.broken
    }
    if(!first)this.effects(game.events||[],now)
    const behindShip=new Map()
    for(const [id,o] of this.objects){
      // Keep a defeated piece until the strike lands, even across rapid syncs.
      if(!live.has(id)&&!o.death){
        this.removePiece(id,o)
        continue
      }
      if(!o.walks.length){
        o.node.position.copy(this.position(o.info))
        o.node.position.y+=.053
      }
      if(!o.changes.length&&!o.death){
        o.hp=o.info.hp
        o.shield=o.info.shield
      }
      this.healthBar(o)
      if(!o.death&&!o.info.fort&&spec(o.pSpec).kind==='base'){
        const {c,r}=o.info
        behindShip.set(key({c,r:r+(this.reversed?1:-1)}),o)
      }
    }
    for(const t of game.tiles){
      const temp=t.temporary
      if(temp&&!occupied.has(key(t))){
        this.label(t,t.rock?.82:.09,terrainNames[temp.kind]+' '+(temp.until-game.round),'ore terrain-tag '+temp.kind)
      }else if(t.mine&&!occupied.has(key(t))){
        // A ship one row nearer to the camera masks the foot of the crystal.
        // Project its health bar onto the mine's column at the 45° camera angle.
        const ship=behindShip.get(key(t))
        const bar=ship?ship.label.h+.053+elevation(this.tiles.get(key(ship.info)))-elevation(t)-Math.sqrt(3):0
        this.label(t,ship?bar+.9:.055,t.stock?['','Ⅰ','Ⅱ','Ⅲ'][t.mine]:'×','ore',ship?bar+.38:undefined,ship)
      }
    }
    const beacon=game.beacon
    clearScenery(this.beacon)
    this.beaconFrame=null
    if(beacon){
      const ready=game.round>=beacon.round,carried=beacon.carrier!=null
      const h=occupied.has(key(beacon))?2.16:this.tiles.get(key(beacon))?.stock?1.08:0
      this.beacon.rotation.y=this.reversed?Math.PI:0
      this.beaconFrame=makeBeacon(this.beacon,ready,carried,h)
      this.beacon.position.copy(this.position(beacon))
      if(!carried){
        // In a contested hex, keep the objective above its occupant.
        this.label(beacon,h+(ready?1.96:1.43),ready?'◇ 至纯源石':'◇ '+(beacon.round-game.round)+' 回合','supply',h+(ready?1.67:1.15))
      }
    }
    this.hazard=hazardInfo(game)
    this.fieldFX??=new FieldFX(this.scene)
    this.fieldFX.sync(this,now,first)
    this.mark([],null,null)
  }
  effects(events,now=performance.now()){
    const bursts=[],sounds=[]
    let cue,cast,at=now
    for(const e of events){
      if(e.c==null||e.r==null)continue
      const {type}=e
      const actor=this.objects.get(e.actor)
      const to=this.position(e)
      const from=e.fromC==null?to:this.position({c:e.fromC,r:e.fromR})
      const tile=key(e)
      if(type==='attack'||(type==='skill'&&e.source)){
        const skill=type==='skill'
        const duration=skill?CAST_MS:ATTACK_MS
        const windup=duration*(skill?.58:.5)
        let start=Math.max(now,actor?.ready||0)
        // A fast opponent can already target the destination while the piece
        // is still hopping. Overlap the wind-up, but never hit an empty tile.
        for(const o of this.objects.values()){
          const walk=o.walks.at(-1)
          if(o!==actor&&walk?.path.at(-1).equals(to))start=Math.max(start,walk.end-windup)
        }
        at=start+windup
        cue={
          type,start,duration,from,to,hit:at,spec:spec(e.effect||e.source),
          team:e.team===this.team?0:1,impact:!!e.impact,strikes:e.strikes,released:!!actor?.info?.released,
          actor:e.actor,primary:tile,targets:[],strikeStarts:e.strikeStarts,arrivals:new Map([[tile,at]]),counts:new Map()
        }
        bursts.push(cue)
        if(skill){
          cast=cue
          this.float(e,from,start)
        }
        for(const t of e.targets||[])this.extraTarget(cue,t)
        if(actor&&!e.impact){
          // Complete the turn in the wind-up, keeping sound, damage and
          // the original halfway contact frame in sync.
          turnTo(actor,from,to,start,skill&&cue.spec?.skill?.fx?.leap?90:220)
          actor.casts.push({type,start,end:start+duration,hit:at,from,to})
          actor.ready=start+duration
        }
        this.impactUntil=Math.max(this.impactUntil,at+160)
        continue
      }
      if(type==='move'&&actor){
        const fx=cue?.actor===e.actor&&cue.type==='skill'?cue.spec?.skill?.fx:null
        const leap=fx?.leap,rush=fx?.chargeLane||fx?.burrow
        const pushed=e.forced&&cast?.spec.skill?.fx.chargeLane&&e.actor!==cast.actor
        const path=[from,...(e.path||[]).slice(0,-1).map(t=>this.position(t)),to]
        // Knockback begins on impact. A pushed victim does not turn or take a step.
        let walk
        if(pushed)walk=planRush(path,cast.hit,cast.hit+235)
        else if(rush)walk=planRush(path,cue.start+220,cue.hit,!!fx.burrow)
        else{
          const start=leap?cue.start+90:Math.max(actor.ready,now,cast?.hit||0)
          walk=planWalk(actor,path,start,leap?cue.hit:null)
        }
        if(walk.hop){
          for(const [i,step] of walk.steps.entries()){
            const contact={type:'move',kind:'landing',step:i}
            sounds.push({e:contact,to:step.to,at:step.land})
            this.fieldFX?.trigger(contact,step.to,step.land,this.map.id)
          }
        }else if(!leap&&!walk.rush&&!walk.glide)sounds.push({e,to,at:walk.steps[0].depart})
        actor.walks.push(walk)
        actor.ready=Math.max(walk.end,actor.ready)
        this.impactUntil=Math.max(this.impactUntil,walk.end)
        if(!cast)cue=null
        at=walk.end
        continue
      }
      if(type==='turn'||type==='draw'||type==='mine'){
        sounds.push({e,to,at:now})
        continue
      }
      let o=this.objects.get(e.piece)
      if(type==='spawn'||type==='build'){
        // A summon can be removed before a single sync is seen.
        if(!o&&e.source&&e.piece!=null){
          o=this.createPiece({id:e.piece,spec:e.source,team:e.team,...e},now)
        }
        const start=cue?at:now
        sounds.push({e,to,at:start})
        if(o){
          o.spawn=start
          o.ready=start+200
          o.node.position.copy(to);o.node.position.y+=.053
        }
        this.float(e,to,start)
        continue
      }
      if(e.text==='破土震荡'&&o){
        const rise=Math.max(o.ready,now)
        o.casts.push({type:'emerge',start:rise,hit:rise+165,end:rise+340})
        o.ready=rise+340
        at=rise+165
        cue=cast=null
      }
      if(type==='hazard'||e.text==='衰减'||(type==='skill'&&e.kind&&!e.source)){
        cue=cast=null
        at=now
      }
      // Keep secondary targets anchored to the original area effect.
      const action=cast?.arrivals.has(tile)&&!cue?.arrivals.has(tile)?cast:cue
      if(action?.type==='attack'&&(type==='damage'||type==='shield')&&
        action.actor!==e.piece&&!e.text)this.extraTarget(action,e)
      let start=action?.arrivals.get(tile)??at
      if(type==='death'){
        if(o){
          o.death=Math.max(start,o.lastChange||0)
          this.impactUntil=Math.max(this.impactUntil,o.death+EXIT_MS)
        }
        sounds.push({e,to,at:o?.death||start})
        this.float(e,to,o?.death||start)
        continue
      }
      if(type==='damage'||type==='heal'||type==='shield'){
        if(action&&e.strike!=null){
          start=action.hit+strikePhase(e.strike,action.strikes)*(action.start+action.duration-action.hit)
        }else if(type==='damage'&&action){
          // Subsequent punches in a combo land a quarter of the way through
          // each successive impact phase, matching BattleFX's hit flashes.
          const repeat=action.counts.get(tile)||0
          action.counts.set(tile,repeat+1)
          start+=repeat*(action.start+action.duration-action.hit)*.25
        }
        if(o){
          start=Math.max(start,o.lastChange||0)
          o.lastChange=start
          const hp=type==='damage'?-e.value:type==='heal'?e.value:0
          const shield=type==='shield'?(e.text==='抵挡'?-e.value:e.value):0
          const hurt=hp<0&&e.text!=='消耗'&&e.text!=='衰减'
          o.changes.push({start,hp,shield,hurt})
          if(hurt)o.ready=Math.max(o.ready,start+145)
        }
        this.impactUntil=Math.max(this.impactUntil,start+135)
      }
      if(type!=='damage'||!action)sounds.push({e,to,at:start})
      this.fieldFX?.trigger(e,to,start,this.map.id)
      this.float(e,to,start)
    }
    for(const burst of bursts){
      this.fieldFX?.cue(burst)
      this.battleFX.burst(burst)
    }
    // The first stun snaps the lance at contact, including stuns that deal no damage.
    for(const o of this.objects.values()){
      if(o.pSpec!=='ursus_14'||o.broken||o.breakAt!=null||!o.info.status.broken)continue
      const to=this.position(o.info),e={type:'skill',text:'折刺'}
      o.breakAt=Math.max(now,o.lastChange||0,this.fieldFX?.arrivals.get(key(o.info))||0)
      this.fieldFX?.trigger(e,to,o.breakAt,this.map.id)
      sounds.push({e,to,at:o.breakAt})
    }
    sound.battle(bursts,sounds,this.cam)
  }
  extraTarget(cue,t){
    const id=key(t)
    if(cue.arrivals.has(id))return
    cue.targets.push(this.position(t))
    const first=cue.strikeStarts?.[cue.targets.length]
    const delay=first==null?Math.min(.16,cue.targets.length*.045)*cue.duration:
      strikePhase(first,cue.strikes)*(cue.start+cue.duration-cue.hit)
    cue.arrivals.set(id,cue.hit+delay)
  }
  float(e,position,start){
    const {type,value}=e
    const el=document.createElement('div')
    const danger=['damage','death','hazard'].includes(type)
    const support=['shield','heal','spawn','beacon','build'].includes(type)
    el.className='effect '+(danger?'hit':support?'boost':'cast')
    if(type==='shield')el.innerHTML='<b>'+(value?'▰'+value:'抵挡')+'</b>'
    else if(type==='damage'||type==='heal')el.innerHTML='<b>'+(danger?'−':'+')+value+'</b>'
    else if(type==='skill'){
      const text=document.createElement('strong')
      text.textContent=e.text
      el.append(text)
    }else if(type==='death'||type==='spawn'||type==='build'){
      el.innerHTML=Array.from({length:type==='death'?12:7},(_,i)=>'<i style="--a:'+(i*137)+'deg;--d:'+(1.4+i%4*.53)+'em"></i>').join('')
    }else if(type==='hazard')el.innerHTML='<span>'+({polar:'❄',thunder:'ϟ',volcano:'▲',storm:'≋',abyss:'◈'}[this.map.id]||'')+'</span>'
    else if(type!=='beacon')return
    const p=position.clone()
    p.y+=type==='skill'?1.64:type==='shield'?1.21:.67
    // Only attach on impact so CSS animations do not run during wind-up.
    const aside=type==='skill'&&this.objects.get(e.actor)?.model.userData.skin==='skadi'
    this.fx.push({el,p,start,aside})
  }
  mark(legal=this.legal,selection=this.selection,hover=this.hover){
    this.legal=legal;this.selection=selection;this.hover=hover
    if(!this.game)return
    clearScenery(this.markers)
    const chosen=hover?legal.find(a=>a.c===hover.c&&a.r===hover.r):
      legal.length===1&&['skill','play'].includes(legal[0].type)?legal[0]:null
    this.fieldFX?.aim(this,chosen)
    this.showLosses(this.fieldFX?.preview?.losses)
    const rings=new Batch(),fills=new Batch()
    const corners=(x,y,z,color,size)=>{
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3,r=.88
        rings.slab(x+r*Math.cos(a),y,z+r*Math.sin(a),size,.008,3,color,color,a+Math.PI)
      }
    }
    for(const p of this.game.pieces){
      const {x,y,z}=this.position(p)
      const ally=p.team===this.team,partner=ally&&(this.game.mode==='2v2'||this.game.mode==='raid')&&p.seat!==this.seat
      const ink=partner?0x80ffa5:ally?0x49f7fe:0xff6043
      rings.ring(x,y+.094,z,.827,.088,32,ally?0x164454:0x671c25)
      rings.ring(x,y+.098,z,.812,.053,32,ink)
      // Two lamps face the controlling seat, so side is legible even if
      // unit colors are very similar or terrain obscures part of the rim.
      const side=(ally?1:-1)*(this.reversed?-1:1)
      for(const dx of [-.1,.1])
        rings.box(x+dx,y+.103,z+.782*side,.12,.008,.085,ally?0xcfffff:0xffb499)
    }
    for(const a of legal){
      if(a.c==null)continue
      const {x,y,z}=this.position(a),color=({attack:0xff5327,move:0x49edff,skill:0xc584ff}[a.type]||0xffbf42)
      fills.slab(x,y+.112,z,.89,.002,6,color)
      rings.ring(x,y+.119,z,.914,.035,6,color)
      corners(x,y+.126,z,color,.064)
      if(a.type==='move')rings.ring(x,y+.134,z,.091,.044,6,0xbcfcff)
    }
    if(selection){
      const {x,y,z}=this.position(selection)
      rings.ring(x,y+.136,z,.961,.047,6,0xffffe1)
      corners(x,y+.154,z,0xffe8a1,.113)
    }
    if(hover){
      const {x,y,z}=this.position(hover)
      if(selection&&chosen?.type==='move'){
        const prev=new Map()
        legalMoves(context(this.game),selection,prev)
        for(let t=hover;prev.has(t);t=prev.get(t)){
          const p=this.position(t),q=this.position(prev.get(t))
          for(let j=0;j<6;j++){
            const m=p.clone().lerp(q,j/6)
            rings.slab(m.x,m.y+.18+Math.sin(Math.PI*j/6)*Math.abs(p.y-q.y)*.45,m.z,.057,.04,6,0xffffff)
          }
        }
      }
      rings.ring(x,y+.16,z,.969,.054,6,0xffffff)
    }
    if(rings.positions.length)rings.mesh(this.markers,true)
    if(fills.positions.length)fills.mesh(this.markers,true,.245)
  }
  pieceFrame(id,o,now){
    const {node,model}=o
    const exit=o.death?progress(now,o.death,EXIT_MS):0
    if(exit>=1){
      this.removePiece(id,o)
      return
    }
    node.visible=now>=o.spawn
    const hidden=!node.visible||exit>0
    if(o.label.el.hidden!==hidden)o.label.el.hidden=hidden
    if(!node.visible)return
    if(o.breakAt<=now){
      o.broken=true
      delete o.breakAt
      setStance(model,o.info)
      o.updated=0
    }
    if(o.changes[0]?.start<=now){
      do{
        const change=o.changes.shift()
        o.hp=Math.max(0,o.hp+change.hp)
        o.shield=Math.max(0,o.shield+change.shield)
        if(change.hurt)o.hurt=change.start
      }while(o.changes[0]?.start<=now)
      // The rules are authoritative, including revivals and passive shields.
      if(!o.changes.length&&!o.death){
        o.hp=o.info.hp
        o.shield=o.info.shield
      }
      this.updateHealth(o)
    }
    let pose
    const turning=turnFrame(o,now)
    node.rotation.z=0
    const walking=o.walks.length>0
    const walk=current(o.walks,now)
    const singer=model.userData.skin==='skadi'
    const travel=walk&&walkFrame(node,walk,now)
    if(travel?.type==='hop')pose=travel
    if(!walk&&walking){
      node.position.copy(o.walks[0]?.path[0]||this.position(o.info))
      node.position.y+=.053
    }
    if(walking)o.label.version=-1
    if((walking||turning)&&now-this.shadowTime>=31){
      this.refreshShadow=true
      this.shadowTime=now
    }
    const cast=current(o.casts,now)
    if(cast){
      pose={type:cast.type,progress:progress(now,cast.start,cast.end-cast.start)}
    }
    if(o.hurt&&now-o.hurt<HURT_MS&&(!cast||o.hurt>=cast.hit)){
      pose={type:'hurt',progress:progress(now,o.hurt,HURT_MS)}
    }
    let seconds=now*.001+id*.371
    if(singer){
      const intro=this.opening?model.userData.clips.entrance.duration:0
      const elapsed=Math.max(0,now-this.startedAt)*.001
      seconds=Math.max(0,elapsed-intro)
      // The game clock never waits for a cosmetic entrance. A real cast
      // can take over, and a later refresh must not restart the turn.
      if(elapsed<intro&&!o.interrupted){
        if(pose)o.interrupted=true
        else pose={type:'entrance',progress:elapsed/intro}
      }
      // Clear the crozier during the turn and lower the tag with the crown.
      const u=pose?.type==='entrance'?Math.min(1,pose.progress*6,(1-pose.progress)*3):0
      o.tagLift=.4*u*u*(3-2*u)
    }
    const rise=o.spawn?progress(now,o.spawn,230):1
    const size=Math.max(.002,(1-(1-rise)**3)*(1-exit*exit))
    node.scale.setScalar(size*pieceScale(o.info.fort))
    node.rotation.z+=exit*exit*.84
    const busy=turning||walk||pose||exit||rise<1
    if(busy||o.wasBusy||!o.updated||now-o.updated>=32){
      animateModel(model,seconds,travel?.type==='drive'?1:travel?.speed||0,pose)
      o.updated=now
      o.wasBusy=!!busy
    }
    if(busy)this.motion=true
  }
  frame(now){
    const t=now*.001
    this.refreshShadow=!this.shadowTime||now-this.shadowTime>450
    if(this.refreshShadow)this.shadowTime=now
    if(!this.game){
      const h=this.hero
      if(!h.ship)return
      h.ship.rotation.y=(h.skin?-1.21:h.m.userData.figurine?-.49:-.55)+Math.sin(t*.39)*.085+this.aim
      animateModel(h.m,t,0)
      h.sparks.position.x=Math.cos(t*.19)*.52
      h.sparks.position.y=Math.sin(t*.31)*.19
      if(this.refreshShadow){this.r.shadowMap.needsUpdate=true}
      this.r.render(h.scene,this.cam)
      return
    }
    if(this.keys.size){
      const k=key=>Number(this.keys.has(key))
      this.pan((k('a')-k('d'))*9,(k('w')-k('s'))*9)
    }
    this.startedAt??=now
    this.motion=false
    for(const [id,o] of this.objects)this.pieceFrame(id,o,now)
    this.fieldFX?.frame(now)
    this.battleFX.frame(now)
    this.landDetails?.frame?.(t)
    this.air.frame(t*(this.game.map==='thunder'?3:1),this.unit*this.r.getPixelRatio())
    if(this.beaconFrame){
      const o=this.objects.get(this.game.beacon?.carrier)
      if(o)this.beacon.position.copy(o.node.position)
      this.beaconFrame(t)
    }
    for(const label of this.labels){
      const {el,t,h,object}=label
      const base=object||label.above
      const singer=base?.model.userData.skin==='skadi'
      const lift=singer?base.tagLift||0:0
      if(object?.removed||label.version===this.cameraVersion&&label.lift===lift)continue
      label.version=this.cameraVersion
      label.lift=lift
      const p=object?object.node.position.clone():this.position(t)
      // Leave room for the fixed-size DOM tag above the moving stone at any zoom.
      p.y+=label.clearance==null?h:Math.max(h,label.clearance+13*Math.SQRT2/this.unit)
      // The halo scales with the model, but HP and mine tags scale with
      // viewport height. Reserve their screen space even when zoomed out.
      if(singer){
        const margin=clamp(this.h*.02,14,21)*Math.SQRT2/this.unit
        p.y+=(2.76+lift)*pieceScale(base.info.fort)-base.label.h+margin
      }
      const [x,y]=this.screen(p)
      el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)'
    }
    let kept=0
    for(const f of this.fx){
      if(now-f.start>1000){f.el.remove();continue}
      this.fx[kept++]=f
      if(now<f.start||f.version===this.cameraVersion)continue
      f.version=this.cameraVersion
      const [x,y]=this.screen(f.p)
      // A floating caster's face occupies the usual skill-name position.
      const offset=f.aside?(x>this.w/2?-1:1)*(.88*this.unit+36):0
      f.el.style.transform='translate('+(x+offset)+'px,'+y+'px)'
      if(!f.el.parentNode)this.overlay.append(f.el)
    }
    this.fx.length=kept
    if(this.motion&&now-this.shadowTime>=90){
      this.refreshShadow=true
      this.shadowTime=now
    }
    if(this.refreshShadow)this.r.shadowMap.needsUpdate=true
    this.r.render(this.scene,this.cam)
  }
  loop(now){
    requestAnimationFrame(n=>this.loop(n))
    const moving=this.game&&(this.motion||this.keys.size||this.battleFX.events.length)
    if(document.hidden||this.contextLost||now-this.time<(moving?16:31))return
    if(this.pendingSize||!this.canvas.width||!this.canvas.height){
      this.resize()
      if(this.pendingSize)return
    }
    // Draw one backdrop beneath a dialog, then let the browser composite it.
    // Keep rendering through the final impact and when the viewport resizes.
    const covered=document.querySelector('#modal')?.childElementCount&&now>=(this.impactUntil||0)
    if(covered&&this.underlay===this.cameraVersion)return
    this.underlay=covered?this.cameraVersion:null
    this.time=now;this.frame(now)
  }
}
