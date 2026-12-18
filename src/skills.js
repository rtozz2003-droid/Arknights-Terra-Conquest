// Battle hooks are deliberately free of UI and timers. A turn is the owner's
// seat activation, including the NPC seat in a 2v2 game.
import { SPECS } from './roster.js'
import { NERVE_LIMIT,NERVE_DAMAGE } from './rules/nerve.js'
import { bloodBonus,gainBlood } from './rules/blood.js'
import { tileAt,inRange,step,neighbors,dist } from './rules/hex.js'
import { effectSeat, owner, sideOf } from './rules/players.js'
import { castTactic } from './tactical-cards.js'

const trait = p => SPECS[p?.spec]?.passive?.code
const troop = p => !p?.fort && ['unit','summon'].includes(SPECS[p?.spec]?.kind)
const health = (ctx,p) => p.hp / ctx.spec(p).hp
const alive = p => p && p.hp > 0
const immunities={slow:1,root:2,stun:3}
const count = (p,k,d) => {
  if(trait(p)==='devour' && p.status.molt>=immunities[k])return
  if(k==='stealth'&&p.status.illuminated)return
  if(k==='stun'&&trait(p)==='wasp')p.status.broken=1
  p.status[k] = Math.max(p.status[k] || 0, d)
}
export const stun=p=>count(p,'stun',1)
const add = (p,k,n,max) => { if(n>0)p.status[k] = Math.min(max,(p.status[k] || 0) + n) }
const near = (ctx,t,r,team) => ctx.state.pieces.filter(q=>alive(q) && q.team===team && ctx.dist(t,q)<=r)
const friends = (ctx,p,r=1) => near(ctx,p,r,p.team).filter(q=>q!==p)
const enemies = (ctx,p,r=1) => near(ctx,p,r,1-p.team)
const byHealth = ctx => (a,b) => health(ctx,a)-health(ctx,b) || a.id-b.id
const dark = (ctx,p) => p.status.stealth || ctx.neighbors(p).some(t=>t.rock)
const water = (ctx,p) => p.status.trace || tileAt(ctx.state,p)?.river
const summon = (ctx,p,cell) => ctx.summon(p,cell,owner(ctx.state,p).faction+'_spawn')
const secondary = (ctx,from,to,n) => ctx.damage(from,to,n,'passive')
const permanent = new Set(['nerve','molt','blood','trance','shell','veil','echo','capacitor','upkeep','corrosion','corroded','broken'])
const control = new Set(['slow','root','stun','silence','haste'])

// A zone belongs to the team that created it, even after the caster falls.
// New occupants are evaluated at the pulse, not when the zone was laid.
export const ZONES = {
  ritual:['血契祭坛','对敌军造成9点伤害，可由护盾抵挡。治疗阵中生命比例最低的受伤友军18点。'],
  fog:['极夜黑雾','敌军陷入黑雾并迟缓，友军获得9护盾。'],
  arena:['荣光赛场','友军获得1层沸血，孤立的敌人破甲。'],
  grid:['谐振电网','友军充能1点，能量已满时改为获得1层储电。敌军损失1能量。'],
  tide:['活性溟痕','敌军附着溟痕，并累积1层神经损伤。友军回复9生命。']
}

function layField(ctx,p,cell,kind,effect,radius=1,turns=2) {
  const s=ctx.state, zones=s.fields ||= []
  const old=zones.find(z=>z.team===p.team && z.kind===kind && !ctx.dist(z,cell))
  const field={kind,team:p.team,seat:p.seat,id:p.id,spec:p.spec,effect:effect||p.spec,
    c:cell.c,r:cell.r,radius,round:s.round+1,remaining:turns}
  // Refreshing a due zone during upkeep must not suppress today's pulse.
  if(old) {
    const due=old.round<=s.round
    Object.assign(old,field,{round:due?s.round:field.round,remaining:Math.max(old.remaining,turns+Number(due))})
  }
  else zones.push(field)
}

export function pulseFields(ctx,teamId) {
  const s=ctx.state
  if(!s.fields?.length) return
  // Overlapping fields of the same type do not double their effects.
  const applied=new Set()
  for(const z of [...s.fields]) {
    if(z.team!==teamId || z.round>s.round || !ZONES[z.kind]) continue
    const {kind,team,radius,effect,c,r}=z
    const cue=ctx.event('skill',{c,r},0,ZONES[kind][0])
    Object.assign(cue,{kind,team,radius,effect})
    const here=(side)=>near(ctx,z,radius,side).filter(t=>{
      const key=kind+'_'+t.id
      if(applied.has(key))return false
      applied.add(key)
      return true
    })
    const allies=here(team),hostile=here(1-team)
    // Retain the owning team for the score without dispatching a living
    // caster's passives or reapplying its attack modifiers.
    const source={team,seat:effectSeat(s,z),c,r,hp:0,status:{}}
    if(kind==='ritual'){
      for(const q of hostile)ctx.damage(source,q,9,'hazard')
      ctx.heal(allies.filter(q=>alive(q)&&health(ctx,q)<1).sort(byHealth(ctx))[0],18)
    }else if(kind==='fog'){
      for(const q of hostile)applyEffects(ctx,null,q,{dread:2,slow:1})
      for(const q of allies)applyEffects(ctx,null,q,{shield:9})
    }else if(kind==='arena'){
      for(const q of allies)gainBlood(ctx,q,1)
      for(const q of hostile)if(!friends(ctx,q).length)count(q,'exposed',2)
    }else if(kind==='grid'){
      for(const q of allies)if(ctx.spec(q).maxEnergy){
        if(q.energy===ctx.spec(q).maxEnergy)add(q,'capacitor',1,3)
        else ctx.addEnergy(q,1)
      }
      for(const q of hostile)ctx.addEnergy(q,-1)
    }else if(kind==='tide'){
      for(const q of hostile)applyEffects(ctx,source,q,{trace:2,nerve:1})
      for(const q of allies)ctx.heal(q,9)
    }
    z.remaining--
    z.round=s.round+1
  }
  s.fields=s.fields.filter(z=>z.remaining>0)
}

// Applied to a piece even after a move. A nerve burst consumes a full stack,
// carries over excess and cannot recursively set off another passive attack.
function nerve(ctx,p,t,n) {
  if (!alive(t) || !n) return
  const stacks=(t.status.nerve||0)+n
  if (stacks%NERVE_LIMIT) t.status.nerve=stacks%NERVE_LIMIT
  else delete t.status.nerve
  if (stacks<NERVE_LIMIT) return
  if (troop(t)) count(t,'stun',1)
  ctx.event('skill',t,NERVE_DAMAGE,'神经爆发')
  secondary(ctx,p,t,NERVE_DAMAGE)
}

function corrode(ctx,p,t) {
  if(!alive(t))return
  if(!t.status.corrosion){t.status.corrosion=1;return}
  delete t.status.corrosion
  ctx.event('skill',t,12,'侵蚀爆发')
  secondary(ctx,p,t,12)
  if(alive(t))add(t,'corroded',1,3)
}

export function broodBonus(ctx,p,t) {
  if(trait(p)!=='broodMother')return 0
  return near(ctx,t,1,p.team).filter(q=>q!==p).length*5
}

function dropInjector(ctx,p,t) {
  // Prefer an intersection with more ground targets. Keep direction order on ties.
  let cell,best=-Infinity
  for(const candidate of ctx.neighbors(t)){
    if(!ctx.empty(candidate))continue
    const targets=near(ctx,candidate,1,t.team).filter(q=>!ctx.spec(q).airborne)
    const score=targets.length*4+Number(candidate.high)-Number(candidate.hazard)
    if(score>best){cell=candidate;best=score}
  }
  if(!cell)return
  const child=ctx.summon(p,cell,'seaborn_injector')
  if(child)child.preyId=t.id
}

// Keep the six-direction order stable for network play and JSON replays.
function splitCollector(ctx,t) {
  if(!alive(t)||t.split||t.status.silence||health(ctx,t)>=.5)return
  const cell=ctx.neighbors(t).find(ctx.empty)
  if(!cell)return
  const copy=ctx.summon(t,cell,'seaborn_split')
  if(!copy)return
  copy.hp=t.hp
  copy.parentId=t.id
  t.split=true
  ctx.event('skill',t,0,'应激分裂')
}

function useHealth(ctx,p,n) {
  const cost=Math.min(p.hp-1,n)
  if (cost<=0) return
  p.hp-=cost
  ctx.event('damage',p,cost,'消耗')
}

function siphon(ctx,source,target,n) {
  const taken=-ctx.addEnergy(target,-n)
  if (taken>0) ctx.addEnergy(source,taken)
  return taken
}

function closest(ctx,origin,targets) {
  return targets.sort((a,b)=>ctx.dist(a,origin)-ctx.dist(b,origin)||byHealth(ctx)(a,b))[0]
}

// The first hop is player-selected. All other hops are stable even when the
// damage of an earlier hop releases a new unit or removes a target.
export function chainTargets(ctx,first,{chain:n,reach=2,network=false}) {
  if (!first) return []
  const list=[first]
  while (list.length<n) {
    const prev=list[list.length-1]
    const next=closest(ctx,prev,ctx.state.pieces.filter(q=>alive(q)&&q.team===prev.team&&
      !list.includes(q)&&inRange(ctx.state,prev,q,network&&q.status.trace?Infinity:reach,true)))
    if (!next) break
    list.push(next)
  }
  return list
}

function healOverflow(ctx,t,amount,cap) {
  const restored=ctx.heal(t,amount)
  if(cap&&restored<amount)applyEffects(ctx,null,t,{shield:Math.min(cap,amount-restored)})
}

function hasCharge(ctx,t) {
  return ctx.spec(t).maxEnergy>0 && ctx.spec(t).maxEnergy===t.energy
}

function applyEffects(ctx,p,t,fx) {
  if (!alive(t)) return
  const status=t.status
  if(fx.badBlood&&troop(t)){
    // A second infection changes ownership but cannot postpone a lethal tick.
    if(!status.badBlood)status.badBlood=3
    t.infectedBy=p.seat
  }
  if(fx.sealFog&&status.dread&&troop(t))count(t,'silence',1)
  if(fx.jammed&&ctx.spec(t).kind==='building')count(t,'stun',1)
  if(fx.upkeep&&ctx.spec(t).kind==='building')count(t,'upkeep',1)
  if(fx.pinRock&&troop(t)&&[p,t].some(q=>ctx.neighbors(q).some(tile=>tile.rock)))count(t,'root',1)
  if(fx.spread&&status.trace)for(const q of friends(ctx,t))nerve(ctx,p,q,1)
  if(fx.convey&&p.status.alarm&&t.energy){
    const receiver=closest(ctx,p,friends(ctx,p,Infinity).filter(q=>q.energy<ctx.spec(q).maxEnergy))
    if(receiver)siphon(ctx,receiver,t,1)
  }
  // Conditional effects use the status before this card, including cleanses.
  const removed=['root','slow',fx.awaken?'stun':'silence'].filter(k=>status[k]).length
  if(fx.purify && removed)ctx.heal(t,removed*fx.purify)
  if(fx.refund && removed)add(t,'capacitor',removed,3)
  if(fx.pledge)useHealth(ctx,t,fx.pledge)
  if(fx.warCharge && status.alarm)ctx.addEnergy(t,1)
  if(fx.decimate && status.wither)ctx.addEnergy(t,-2)
  if(fx.bindSeal && status.slow && troop(t))count(t,'silence',2)
  if(fx.bindCurse && (status.slow||status.stun||status.root||status.silence))
    applyEffects(ctx,p,t,{wither:2})
  if(fx.pinHeavy && troop(t) && ctx.spec(t).hp>90)count(t,'root',1)
  if(fx.armoredMark && p.shield>0 || fx.huntLone && !friends(ctx,t).length)count(t,'bounty',2)
  if(fx.gridBreak && ctx.state.fields?.some(z=>z.team===p.team&&z.kind==='grid'&&ctx.dist(t,z)<=z.radius))
    count(t,'exposed',2)
  if(fx.fullBank && hasCharge(ctx,t))add(t,'capacitor',2,3)
  if(fx.convertVeil && status.veil)add(t,'capacitor',2,3)
  if(fx.recycle && status.shell)add(t,'capacitor',status.shell,3)
  if(fx.shadowCharge && ctx.neighbors(t).some(tile=>tile.rock))count(t,'trance',3)
  if(fx.entrant && ctx.state.pieces.some(q=>q.team===p.team&&q.bornRound===ctx.state.round&&ctx.spec(q).kind==='unit'))
    gainBlood(ctx,t,2)
  if(fx.shareShield && t.shield>0)for(const q of friends(ctx,t))
    applyEffects(ctx,p,q,{shield:fx.shareShield})
  if (fx.free) { delete status.root; delete status.slow }
  if (fx.unmute) delete status.silence
  if (fx.awaken) delete status.stun
  if (fx.energy) ctx.addEnergy(t,fx.energy)
  if (fx.tap) {
    const n=siphon(ctx,p,t,fx.tap)
    if(fx.bank && n)add(p,'capacitor',n,3)
    if(n>0 && !t.energy && fx.markEmpty)count(t,'bounty',2)
    if(n>0 && !t.energy && fx.muteEmpty && ctx.spec(t).kind!=='building')count(t,'silence',1)
  }
  if (fx.shield) {
    t.shield+=fx.shield
    ctx.event('shield',t,fx.shield,'护盾')
  }
  const def=ctx.spec(t)
  const healing=(fx.heal||0)+(def.kind==='base'?fx.baseHeal||0:0)+
    (def.kind==='building'?fx.structureHeal||0:0)+(def.model==='mech'?fx.mechHeal||0:0)
  if (healing) healOverflow(ctx,t,healing,fx.overflow)
  for (const key of ['weak','alarm','dread','armor','exposed','hope','blight','wither','trace','stealth','sealHeal','ambushReady',
                     'quick','veil','shell','trance','bounty','vow',...control]) {
    if (!fx[key] || (control.has(key) && !troop(t))) continue
    count(t,key,fx[key])
  }
  if (fx.wither && def.kind!=='building') count(t,'silence',fx.wither)
  if (fx.blood) gainBlood(ctx,t,fx.blood)
  if (fx.lastStand && health(ctx,t)<0.5) {count(t,'quick',2);count(t,'vow',2)}
  if (fx.bloom && (status.nerve||0)+fx.nerve>=NERVE_LIMIT)ctx.heal(p,fx.bloom)
  nerve(ctx,p,t,fx.nerve)
}

function power(ctx,p,t,fx,i,charge) {
  let n=fx.hit
  const spec=ctx.spec(t)
  const condition=(test,k)=>test?(fx[k]||0):0
  n+=condition(i===0||fx.fullFirst&&hasCharge(ctx,t),'first') + condition(ctx.dist(p,t)<=1,'near')
  n+=condition(t.status.trace,'tidal') + condition(t.status.exposed,'bypass') + condition(t.status.dread,'gloom')
  n+=condition(t.status.bounty,'hunted')
  n+=condition(spec.hp<=90,'light') + condition(health(ctx,p)<0.5,'low') + condition(health(ctx,p)<1,'injured')
  if (fx.shadow && dark(ctx,p)) n+=fx.shadow
  if (fx.lone && !friends(ctx,t).length) n+=fx.lone
  n+=(p.stride||0)*(fx.step||0) + (p.status.blood||0)*(fx.cheer||0)
  n+=Math.floor((spec.hp-t.hp)/10)*(fx.missing||0)
  return n+charge
}

// Follow an axial lane. At a two-hex diagonal both shortest routes are
// legal: choose the first clear lane in board order and stop at the target.
export function lanceLine(s,p,cell){
  cell=tileAt(s,cell)
  if(!cell)return []
  const d=stepIndex(s,p,cell)
  if(d===-1){
    const prior=neighbors(s,p).find(t=>!t.rock&&dist(t,cell)===1)
    return prior?[prior,cell]:[cell]
  }
  const tiles=[]
  let t=p
  for(let n=0;n<3;n++){
    t=step(s,t,d)
    if(!t||t.rock)break
    tiles.push(t)
  }
  return tiles
}

function stepIndex(s,p,cell){
  for(let d=0;d<6;d++){
    const t=step(s,p,d)
    if(!t||t.rock)continue
    const next=step(s,t,d)
    if(t===cell||next===cell)return d
  }
  return -1
}

// A charge ends immediately before the first occupied cell on a hex ray.
// Hand the same parent chain to movement that was checked during targeting.
export function chargeLane(ctx,p,cell) {
  const s=ctx.state,d=dist(p,cell)
  if(p.status.broken||p.status.root||d<2||d>ctx.spec(p).skill.range)return null
  for(let dir=0;dir<6;dir++){
    let here=tileAt(s,p)
    const parents=new Map()
    for(let i=1;i<d;i++){
      const next=step(s,here,dir)
      if(!next||!ctx.empty(next))break
      parents.set(next,here)
      here=next
    }
    if(parents.size===d-1&&step(s,here,dir)===tileAt(s,cell))return {here,parents,dir}
  }
  return null
}

function pierce(ctx,p,cell){
  return lanceLine(ctx.state,p,cell).map(ctx.at).filter(q=>q&&q.team!==p.team)
}

function displace(ctx,p,t,away){
  if(!alive(t)||!troop(t))return false
  const d=ctx.dist(t,p)
  const choices=ctx.neighbors(t).filter(q=>ctx.empty(q)&&ctx.dist(p,q)===d+(away?1:-1))
  const dir=stepIndex(ctx.state,p,tileAt(ctx.state,t))
  const straight=dir>=0&&step(ctx.state,t,away?dir:(dir+3)%6)
  const next=choices.find(q=>q===straight)||choices[0]
  return !!next&&ctx.shift(t,next)
}

function scatter(ctx,p,targets){
  // Resolve from the outside in. A retreating rear rank can leave a gap
  // for a front rank, but the same unit is never displaced twice.
  const troops=targets.filter(t=>troop(t)&&alive(t))
  troops.sort((a,b)=>ctx.dist(p,b)-ctx.dist(p,a)||a.id-b.id)
  for(const t of troops)if(!displace(ctx,p,t,true))count(t,'stun',1)
}

function infect(ctx,p,t){
  if(alive(t)&&troop(t))applyEffects(ctx,p,t,{badBlood:3})
}

function clearImmune(p){
  for(const [k,n] of Object.entries(immunities))if(p.status.molt>=n)delete p.status[k]
}

function consume(ctx,p,source){
  if(source)source.remains--
  add(p,'molt',1,3)
  if(trait(p)==='devour')clearImmune(p)
  ctx.heal(p,25)
  ctx.log(ctx.spec(p).name+'吸收一份遗骸，完成蜕变')
}

function maneuver(ctx,p,t,origin,fx){
  if(!troop(t))return
  if(fx.ramStep&&p.stride>=fx.ramStep)displace(ctx,p,t,true)
  if(fx.hook&&alive(t)){
    displace(ctx,p,t,false)
    if(health(ctx,p)<.5)count(t,'root',1)
  }
  if(fx.flank&&t.status.trace&&!p.status.root){
    const dir=stepIndex(ctx.state,p,origin)
    const behind=dir>=0&&step(ctx.state,origin,dir)
    if(behind&&ctx.empty(behind)&&ctx.shift(p,behind))count(p,'stealth',2)
  }
  if(fx.escape&&!alive(t)){
    p.moved=p.acted=false
    p.marchRound=ctx.state.round
  }
}

function energyVolley(ctx,p,skill,target,cue) {
  // Freeze the shot budget before any kill can return energy to the caster.
  const shots=p.energy
  p.energy=0
  if(cue)Object.assign(cue,{targets:[],strikeStarts:[],strikes:0})
  for(let i=0;i<shots&&alive(p);i++){
    if(!alive(target)){
      target=closest(ctx,p,ctx.state.pieces.filter(q=>ctx.canAimPiece(p,skill,q)))
      if(!target)break
    }
    if(cue){
      if(!i||ctx.dist(cue.targets.at(-1),target)){
        cue.targets.push({c:target.c,r:target.r})
        cue.strikeStarts.push(i)
      }
      cue.strikes=i+1
    }
    ctx.damage(p,target,skill.fx.hit,'skill',i)
  }
}

export function cast(ctx,p,skill,cell,cue) {
  if(!tileAt(ctx.state,cell))return
  if(castTactic(ctx,p,skill,cell,cue,nerve)){
    // Positional tactics assign control directly, outside applyEffects.
    for(const q of ctx.state.pieces)if(trait(q)==='devour')clearImmune(q)
    return
  }
  const {fx,target,radius}=skill
  let run=0,pushTile
  if(fx.chargeLane){
    const lane=chargeLane(ctx,p,cell)
    if(!lane||!ctx.move(p,lane.here,lane.parents))return
    run=lane.parents.size-1
    if(run+2===skill.range)pushTile=step(ctx.state,cell,lane.dir)
  }
  if(fx.burrow){
    if(cue)cue.targets=[]
    if(!p.status.root&&ctx.shift(p,cell)){
      submerge(p)
      p.aftershock=true
    }
    return
  }
  const own=p.team, opposing=1-own
  const chosen=ctx.at(cell)
  if(fx.energyVolley)return energyVolley(ctx,p,skill,chosen,cue)
  let targets
  if (fx.pierce) targets=pierce(ctx,p,cell)
  else if (fx.chain) targets=chainTargets(ctx,chosen,fx)
  else if (fx.echoAlarm && chosen?.status.alarm) targets=near(ctx,cell,1,own)
  else if (fx.enemies) targets=enemies(ctx,p,fx.enemies)
  else if (target==='self') targets=near(ctx,p,fx.allies||0,own)
  else if (target==='empty') targets=[]
  else targets=near(ctx,cell,radius,target==='ally'||fx.allies?own:opposing)

  // The list comes from the real target selection, not a second proximity test.
  if(cue) {
    const resolved=new Set(targets)
    if(fx.snare)for(const q of near(ctx,cell,1,opposing).filter(troop))resolved.add(q)
    if(fx.relay||fx.arrivalHeal||(fx.shareShield&&chosen?.shield))for(const q of near(ctx,cell,1,own))resolved.add(q)
    if(fx.burst||fx.ambush){
      const victims=near(ctx,cell,1,opposing).sort(byHealth(ctx))
      for(const q of fx.ambush?victims.slice(0,1):victims)resolved.add(q)
    }
    cue.targets=[...resolved].map(({c,r})=>({c,r}))
  }
  if (fx.reveal) delete p.status.stealth
  if (fx.field && (!fx.runup || p.stride>=fx.runup))
    layField(ctx,p,fx.atSelf?p:cell,fx.field,cue?.effect)
  if (fx.markZone)for(const q of near(ctx,cell,1,opposing))count(q,'bounty',2)
  if (fx.delay) {
    if(fx.grounded)for(const q of targets)if(ctx.spec(q).kind==='base'&&
      (q.blockedRound??-3)+3<=ctx.state.round){
      q.blockedRound=ctx.state.round
      count(q,'grounded',fx.grounded)
      ctx.event('skill',q,0,'部署封锁')
    }
    if(fx.flare)for(const q of near(ctx,cell,1,opposing)){
      delete q.status.stealth
      count(q,'illuminated',2)
    }
    const focused=fx.soloDelay&&targets.length===1
    if(focused&&troop(chosen))count(chosen,'root',1)
    for (const t of fx.chain?targets:[cell]) {
      ctx.state.shells.push({id:p.id,spec:p.spec,...(cue?.effect?{effect:cue.effect}:{}),c:t.c,r:t.r,team:own,seat:p.seat,round:ctx.state.round+1,
        fromC:p.c,fromR:p.r,damage:focused?fx.soloDelay:fx.delay,radius})
    }
    return
  }

  const charge=run*(fx.chargeGain||0)+(fx.discharge||0)*p.energy+(fx.spend||0)*(p.status.capacitor||0)+(fx.resound||0)*(p.status.echo||0)
  if (fx.spend) delete p.status.capacitor
  if (fx.resound) delete p.status.echo
  if (fx.discharge) p.energy=0
  if (fx.pay) useHealth(ctx,p,fx.pay)
  const spawned=fx.spawn?summon(ctx,p,cell):null
  if(fx.snare&&spawned)for(const q of near(ctx,cell,1,opposing).filter(troop))
    applyEffects(ctx,p,q,{root:1,nerve:1})
  if(fx.chorus){
    const tile=ctx.neighbors(cell).find(ctx.empty)
    if(tile)summon(ctx,p,tile)
  }
  if (fx.leap) ctx.move(p,cell)
  if (fx.burst || fx.ambush) {
    const victims=near(ctx,cell,1,opposing).sort(byHealth(ctx))
    const extra=(fx.harvestShield||0)*victims.length+(fx.traceShield||0)*victims.filter(t=>t.status.trace).length
    if(extra&&spawned)applyEffects(ctx,p,spawned,{shield:extra})
    for (const t of fx.ambush?victims.slice(0,1):victims) {
      ctx.damage(p,t,fx.ambush||fx.burst)
      nerve(ctx,p,t,fx.nerve)
    }
  }
  if (fx.arrivalHeal) for (const t of near(ctx,cell,1,own)) if(ctx.dist(t,cell)===1)healOverflow(ctx,t,fx.arrivalHeal,fx.overflow)
  if (fx.relay) for (const t of near(ctx,cell,1,own)) if (ctx.dist(t,cell)===1) {
    if(fx.overload && hasCharge(ctx,t))add(t,'capacitor',1,3)
    else ctx.addEnergy(t,fx.relay)
  }
  let total=0
  for (const [i,t] of targets.entries()) {
    if (!alive(t)) continue
    if(fx.stripShield&&t.shield){
      const salvage=Math.min(fx.salvage||0,Math.floor(t.shield/2))
      ctx.event('shield',t,t.shield,'抵挡')
      t.shield=0
      if(salvage)applyEffects(ctx,p,p,{shield:salvage})
    }
    if (fx.hit) {
      const n=power(ctx,p,t,fx,i,charge)
      for (let j=0;j<(fx.repeat||1) && alive(t);j++){
        // A lethal hit ends a flurry early. Resolve the timing once for both
        // the shield and health portions of each strike.
        if(fx.repeat&&cue)cue.strikes=j+1
        total+=ctx.damage(p,t,n,'skill',fx.repeat?j:undefined)
      }
    }
    if(fx.soloTap&&targets.length===1&&alive(t))siphon(ctx,p,t,fx.soloTap)
    applyEffects(ctx,p,t,fx.soloNerve&&targets.length===1?{...fx,nerve:fx.soloNerve}:fx)
    if(fx.centerEnergy&&t===chosen)ctx.addEnergy(t,fx.centerEnergy)
    if(fx.sample && !alive(t) && troop(t))p.remains=(p.remains||0)+1
  }
  if (fx.draw) ctx.draw(p.seat,fx.draw)
  if (!alive(p)) return
  if(fx.injector&&chosen)dropInjector(ctx,p,chosen)
  if(chosen&&(fx.ramStep||fx.hook||fx.flank||fx.escape))
    maneuver(ctx,p,chosen,tileAt(ctx.state,cell),fx)
  if(pushTile&&alive(chosen)&&troop(chosen)&&!ctx.spec(chosen).airborne&&ctx.empty(pushTile))
    ctx.shift(chosen,pushTile)
  if(fx.fear)scatter(ctx,p,targets)
  if(fx.chorus&&chosen){
    for(const q of [...ctx.state.pieces])if(q.seat===p.seat&&q.spec==='kazdel_spawn'&&alive(chosen))
      secondary(ctx,p,chosen,12)
  }
  if(fx.devour){
    const base=ctx.state.pieces.find(q=>q.seat===p.seat&&q.spec==='seaborn_base')
    if(chosen&&troop(chosen)&&!alive(chosen))consume(ctx,p)
    else if(base?.remains)consume(ctx,p,base)
  }
  if(fx.drain){
    const recovery=total*fx.drain
    ctx.heal(p,recovery)
    if(fx.shareDrain)for(const copy of ctx.state.pieces)
      if(copy.spec==='seaborn_split'&&copy.parentId===p.id)ctx.heal(copy,recovery)
  }
  if (fx.warLeech && p.status.alarm)ctx.heal(p,total*.5)
  if (fx.desperation && health(ctx,p)<.5)for(const t of friends(ctx,p))count(t,'alarm',2)
  if (fx.crowd)gainBlood(ctx,p,friends(ctx,p).length)
  if (fx.champion) {
    const ally=friends(ctx,p,2).sort(byHealth(ctx))[0]
    if(ally)count(ally,'vow',2)
  }
  if (fx.twins) {
    const sister=friends(ctx,p,2).find(t=>trait(t)==='sister')
    if(sister)for(const t of [p,sister])applyEffects(ctx,p,t,{shield:16})
  }
  if (fx.speed) count(p,'haste',fx.speed)
  if (fx.guard) count(p,'armor',fx.guard)
  if (fx.steal) count(p,'hope',2)
  if (fx.raise) gainBlood(ctx,p,fx.raise)
  if (fx.dive) { count(p,'trace',2); count(p,'stealth',2) }
  if (fx.sprout) {
    const t=ctx.neighbors(p).find(ctx.empty)
    if (t) summon(ctx,p,t)
  }
  if (fx.evolve && p.remains) {
    consume(ctx,p,p)
    if(fx.adapt)for(const q of friends(ctx,p,2))add(q,'shell',1,3)
  }
}

function submerge(p) {
  p.submerged=true
  count(p,'stealth',2)
}

export function onSpawn(ctx,p) {
  switch (trait(p)) {
    case 'freed': case 'liberate': p.unbound=false; break
    case 'drill': submerge(p);break
    case 'air': {
      const q=enemies(ctx,p,2).sort(byHealth(ctx))[0]
      if (q) count(q,'bounty',2)
      break
    }
    case 'siphon': p.shield+=24; break
    case 'round': {
      p.shield+=20; count(p,'armor',2)
      const ally=[...ctx.state.pieces].reverse().find(q=>q!==p&&q.team===p.team&&q.bornRound===p.bornRound&&ctx.spec(q).kind==='unit')
      if(ally)for(const q of [ally,p])gainBlood(ctx,q,1)
      break
    }
    case 'security': count(p,'veil',1); break
    case 'mirror': count(p,'shell',3); break
    case 'offspring': case 'hide': count(p,'stealth',2); break
  }
}

export function onEnergyGain(ctx,p) {
  if(p.energy<2||p.unbound)return
  const code=trait(p)
  if(code!=='freed'&&code!=='liberate')return
  p.unbound=true
  ctx.event('status',p,0,'解放')
  if(code==='liberate')for(const q of ctx.state.pieces)
    if(q.team===p.team&&alive(q)&&troop(q))count(q,'hope',2)
}

export function onMove(ctx,p,from,steps=ctx.dist(p,from)) {
  if(troop(p)){
    const guard=enemies(ctx,p).find(q=>q.status.ambushReady&&!q.status.stun&&ctx.dist(q,from)>1)
    if(guard){
      delete guard.status.stealth
      delete guard.status.ambushReady
      gainBlood(ctx,guard,1)
      count(p,'silence',1)
      ctx.event('skill',guard,0,'伏击截停')
    }
  }
  if (['momentum','inertia','flight','tail','hound'].includes(trait(p))) p.stride=steps
  switch (trait(p)) {
    case 'inertia': useHealth(ctx,p,steps*2); break
    case 'contact': for (const q of friends(ctx,p)) if (troop(q)) ctx.addEnergy(q,1); break
    case 'tide':
      for (const q of enemies(ctx,p)) count(q,'trace',2)
      layField(ctx,p,from,'tide',p.spec,1,1)
      break
  }
}

export function onStart(ctx,p) {
  if(p.submerged){
    delete p.submerged
    delete p.status.stealth
    count(p,'surfaced',1)
    if(p.aftershock){
      delete p.aftershock
      ctx.event('skill',p,0,'破土震荡')
      for(const q of enemies(ctx,p))if(troop(q)&&!ctx.spec(q).airborne)count(q,'slow',1)
    }
  }
  if(trait(p)==='injector')ctx.damage(null,p,8,'decay')
  if(p.status.badBlood){
    const seat=p.infectedBy
    ctx.damage({team:sideOf(ctx.state,seat),seat,hp:0,status:{}},p,6*(4-p.status.badBlood),'hazard')
  }
  if (p.status.wither) ctx.damage(null,p,10,'hazard')
  if (p.status.blight) ctx.damage(null,p,12,'hazard')
  if (!alive(p) || p.status.stun) return
  switch (trait(p)) {
    case 'bough': case 'bladelet': {
      const target=friends(ctx,p).sort(byHealth(ctx))[0]
      if (target) ctx.heal(target,trait(p)==='bough'?14:11)
      break
    }
    case 'breakout': if (enemies(ctx,p).length<=1) count(p,'haste',1); break
    case 'swim': if (water(ctx,p)) count(p,'haste',1); break
    case 'shade': if (ctx.neighbors(p).some(t=>t.rock)) { count(p,'haste',1); count(p,'stealth',2) }; break
    case 'lurk': if (!enemies(ctx,p,2).length) gainBlood(ctx,p,1); break
    case 'hide': if (!enemies(ctx,p).length) count(p,'stealth',2); break
    case 'outlet': {
      const ally=friends(ctx,p).filter(q=>q.energy<ctx.spec(q).maxEnergy).sort((a,b)=>a.energy-b.energy)[0]
      if (ally) ctx.addEnergy(ally,1)
      else add(p,'capacitor',1,3)
      break
    }
    case 'battery': for (const q of friends(ctx,p)) if (troop(q)) ctx.addEnergy(q,1); break
    case 'charge': if (!p.primed) { p.primed=true; ctx.addEnergy(p,2) }; break
    case 'stealer': {
      const enemy=enemies(ctx,p).filter(troop).sort((a,b)=>b.energy-a.energy)[0]
      if (enemy) siphon(ctx,p,enemy,1)
      break
    }
    case 'pulse': for (const t of enemies(ctx,p)) {
      if (!alive(p)) break
      secondary(ctx,p,t,6)
      nerve(ctx,p,t,1)
    } break
  }
}

export function onEnd(ctx,p) {
  for (const key of Object.keys(p.status)) {
    if (!permanent.has(key) && --p.status[key]<=0) delete p.status[key]
  }
  if (trait(p)==='stalk' && !p.struck) add(p,'trance',1,3)
  if (trait(p)==='shred' && !p.struck) delete p.status.echo
  delete p.struck
  delete p.stride
  if(!p.status.badBlood)delete p.infectedBy
}

function attackBonus(ctx,p,t) {
  const s=p.status
  const fixed=bloodBonus(p) + (s.molt||0)*5 + (s.trance||0)*10 + (s.echo||0)*6 +
    (s.quick?12:0)+(s.capacitor||0)*8+(t.status.bounty?12:0)
  let bonus=0
  switch (trait(p)) {
    case 'drill': if(s.surfaced)bonus=12; break
    case 'hound': bonus=Math.min(5,p.stride||0)*2; break
    case 'momentum': bonus=(p.stride||0)*4; break
    case 'inertia': bonus=(p.stride||0)*5; break
    case 'chain': if (t.status.root || t.status.stun || t.status.slow) bonus=9; break
    case 'awake': if (s.alarm && ctx.dist(p,t)===1) bonus=6; break
    case 'carrion': bonus=(p.fed||0)*5; break
    case 'tear': if (friends(ctx,p).length) bonus=5; break
    case 'pack': if (enemies(ctx,t).some(q=>q!==p)) bonus=7; break
    case 'anger': if (health(ctx,p)<0.5) bonus=18; break
    case 'hunt': if (ctx.spec(t).hp<=90) bonus=6; break
    case 'flight': if (p.stride) bonus=6; break
    case 'dark': if (dark(ctx,p)) bonus=9; break
    case 'third': if ((p.hits||0)%3===2) bonus=19; break
    case 'night': if (!friends(ctx,t).length) bonus=10; break
    case 'cross': if (ctx.dist(p,t)===1) bonus=11; break
    case 'servo': if (p.energy>=3) bonus=11; break
    case 'cap': if (p.energy===ctx.spec(p).maxEnergy) bonus=14; break
    case 'freed': if (p.unbound) bonus=12; break
    case 'tail': if (p.stride) bonus=3; break
    case 'prey': if (!enemies(ctx,p,ctx.spec(p).range).some(q=>health(ctx,q)<health(ctx,t))) bonus=10; break
  }
  return fixed+bonus
}

// Read-only helper also used for deterministic action previews.
export function beforeDamage(ctx,p,t,amount,type) {
  const d=t.status
  const range=p?ctx.dist(p,t):0
  let n=amount
  if (p && (type==='attack'||type==='skill')) {
    const s=p.status
    n+=(s.alarm?8:0)+(s.hope?10:0)-(s.weak?10:0)-(s.dread?8:0)
    if (type==='attack') n+=attackBonus(ctx,p,t)
    n+=broodBonus(ctx,p,t)
    if (trait(p)==='funeral' && (d.silence || d.wither)) n+=10
  }
  n+=(d.exposed?7:0)-(d.armor?7:0)-(d.alarm?5:0)-(d.shell||0)*4+(d.corroded||0)*4
  switch (trait(t)) {
    case 'hound': if(type==='attack')n-=4; break
    case 'spawnHide': n-=4; break
    case 'bunker': if (range===1 && type==='attack') n-=9; break
    case 'iron': if (type==='attack') n-=t.shield?10:6; break
    case 'bloodArmor': if (range>1) n-=12; break
    case 'cap': if (t.energy===ctx.spec(t).maxEnergy) n-=7; break
    case 'swim': if (water(ctx,t)) n-=12; break
    case 'tide': if (health(ctx,t)<0.5) n-=11; break
  }
  // Attrition remains possible even under stacked defensive auras.
  return Math.max(0,Math.max(1,n)-(d.veil?35:0))
}

function basicHit(ctx,p,t,amount) {
  p.struck=true
  p.hits=(p.hits||0)+1
  delete p.status.trance
  delete p.status.capacitor
  const hunted=t.status.bounty
  delete t.status.bounty
  const fan=(n,limit=1,r=2)=>{
    const targets=near(ctx,t,r,t.team).filter(q=>q!==t)
      .sort((a,b)=>ctx.dist(t,a)-ctx.dist(t,b)||a.hp-b.hp)
    for (const q of targets.slice(0,limit)) {
      if (!alive(p)) break
      secondary(ctx,p,q,n)
    }
  }
  switch (trait(p)) {
    case 'crusher':
      if(p.hits%3===0&&troop(t)&&alive(t)&&!p.status.silence){
        stun(t)
        if(t.status.stun)ctx.event('skill',t,0,'眩晕打击')
      }
      break
    case 'daughter': {
      const parent=ctx.state.pieces.find(q=>q.id===p.parentId&&q.spec==='seaborn_14')
      if(parent&&amount>0)ctx.heal(parent,amount*.5)
      break
    }
    case 'injector': corrode(ctx,p,t);break
    case 'warden': if(p.released)secondary(ctx,p,t,20); break
    case 'crimson': infect(ctx,p,t); break
    case 'consume':
      for(const q of friends(ctx,p,2).filter(q=>health(ctx,q)<1).sort(byHealth(ctx)).slice(0,3))ctx.heal(q,9)
      break
    case 'echo': if (p.status.alarm) fan(12); break
    case 'drain':
      if(t.status.wither)siphon(ctx,p,t,1)
      else ctx.addEnergy(t,-1)
      break
    case 'cross': {
      const skill=ctx.activeSkill(t)
      if(skill&&t.energy>=skill.cost)siphon(ctx,p,t,1)
      break
    }
    case 'hunt': if(hunted)ctx.addEnergy(p,1); break
    case 'panic': if(p.startled){nerve(ctx,p,t,1);delete p.startled} break
    case 'burst': delete p.status.echo; break
    case 'chain': if (troop(t)) count(t,'slow',1); break
    case 'leech': ctx.heal(p,amount/3); break
    case 'jump': fan(11); break
    case 'charge': if (ctx.dist(p,t)>1) fan(8,6,1); break
    case 'siphon': fan(8,6,1); break
    case 'brother': fan(12,6,1); break
    case 'sister': fan(14); break
    case 'many': if (ctx.dist(p,t)>1) fan(9,3); break
    case 'tail': case 'nerve': nerve(ctx,p,t,1); break
    case 'shred': add(p,'echo',1,3); break
    case 'spore': {
      const distant=ctx.state.pieces.filter(q=>q!==t && q.team!==p.team && alive(q) && q.status.trace)
      for (const q of distant.slice(0,2)) secondary(ctx,p,q,10)
      break
    }
    case 'parent': nerve(ctx,p,t,1); fan(9); break
  }
}

function rise(ctx,t,code){
  if(t.revived||t.released||alive(t))return
  let hp,caption
  if(code==='warden'){
    hp=75
    caption='破枷再起'
    t.released=true
    for(const key of ['stun','root','slow','silence','wither'])delete t.status[key]
  }else if(code==='mimic'||code==='bloodArmor'){
    const mirror=code==='mimic',id=mirror?'kazdel_spawn':'kazimierz_spawn'
    const donor=closest(ctx,t,ctx.state.pieces.filter(q=>alive(q)&&q.seat===t.seat&&
      q.spec===id&&(mirror||ctx.dist(q,t)<=2)))
    if(!donor)return
    ctx.withdraw(donor)
    donor.hp=0
    t.revived=true
    t.hp=1
    if(mirror)ctx.shift(t,donor)
    hp=mirror?60:72
    caption=mirror?'移形换影':'凝血归来'
  }else return
  t.hp=hp
  ctx.event('skill',t,0,caption)
  ctx.event('heal',t,hp,'复苏')
  if(code==='warden')for(const q of ctx.state.pieces)if(q.team===t.team)ctx.addEnergy(q,1)
  ctx.log(ctx.spec(t).name+' · '+caption)
}

export function afterDamage(ctx,p,t,amount,type) {
  const defend=trait(t)
  if (type!=='hazard') {
    delete t.status.veil
    if (t.status.shell && --t.status.shell<=0) delete t.status.shell
    if(t.status.vow && amount>0 && health(ctx,t)<=.4) {
      delete t.status.vow
      t.hp=Math.max(1,t.hp)
      ctx.event('skill',t,0,'誓约守护')
      ctx.heal(t,22)
    }
    if (defend==='revive' && !alive(t) && !t.revived) {
      t.revived=true
      t.hp=1
      ctx.heal(t,32)
      ctx.log(ctx.spec(t).name+'重新起身')
    }
  }
  if(!alive(t))rise(ctx,t,defend)
  if (amount>0) {
    const quarterHP=ctx.spec(t).hp/4
    const crossed=Math.ceil((t.hp+amount)/quarterHP)-Math.ceil(t.hp/quarterHP)
    switch (defend) {
      case 'collector': splitCollector(ctx,t);break
      case 'pilgrim':
        if(alive(t)&&!t.panicked&&health(ctx,t)<=.5){
          t.panicked=true
          ctx.event('skill',t,0,'惊惧扩散')
          scatter(ctx,t,enemies(ctx,t,2))
          layField(ctx,t,t,'fog',t.spec,1,1)
        }
        break
      case 'echo': case 'awake': count(t,'alarm',2); break
      case 'signal': if (!t.warned) {
        t.warned=true
        for (const q of friends(ctx,t,2)) count(q,'alarm',2)
        ctx.log('哨探预警，友军进入临战')
      } break
      case 'mist': if (crossed)layField(ctx,t,t,'fog',t.spec,1,1); break
      case 'panic':
        count(t,'haste',2)
        t.startled=true
        break
      case 'burst':
        add(t,'echo',crossed,3)
        break
    }
  }
  if (type==='attack' && alive(p)) basicHit(ctx,p,t,amount)
}

export function onDeath(ctx,p,killer) {
  if(trait(killer)==='recharge'&&alive(killer)&&killer.team!==p.team)
    ctx.addEnergy(killer,1+p.energy)
  if (!troop(p)) return
  if (trait(killer)==='carrion' && alive(killer) && killer.team!==p.team)
    killer.fed=Math.min(4,(killer.fed||0)+1)
  // One casualty yields one specimen even in a two-commander match.
  if (ctx.spec(p).kind==='unit') {
    if(p.status.badBlood&&p.infectedBy!=null&&ctx.empty(p)){
      ctx.summon({seat:p.infectedBy},p,'kazdel_spawn')
      ctx.log('坏血转生 · 大君之触')
    }
    const hosts=ctx.state.pieces.filter(q=>alive(q) && q.team===p.team && trait(q)==='consume')
    const shared=ctx.state.mode==='raid'||(ctx.state.mode==='1v2'&&ctx.state.teams.length===2)
    const host=hosts.find(q=>q.seat===p.seat) || (shared&&hosts[0])
    if (host) {
      host.remains=(host.remains||0)+1
      ctx.log(ctx.spec(host).name+'保留遗骸 ×'+host.remains)
    }
  }
  for (const q of [...ctx.state.pieces]) {
    if (!alive(q)) continue
    const code=trait(q)
    if (code==='crowd') gainBlood(ctx,q,1)
    if (code==='soul' && ctx.dist(p,q)<=2) {
      ctx.addEnergy(q,1)
      if(q.team!==p.team){
        const ally=friends(ctx,q,2).filter(t=>t.energy<ctx.spec(t).maxEnergy).sort((a,b)=>a.energy-b.energy||a.id-b.id)[0]
        if(ally)ctx.addEnergy(ally,1)
      }
    }
    if (q.team!==p.team) continue
    if ((code==='brother' && trait(p)==='sister') || (code==='sister' && trait(p)==='brother')) {
      gainBlood(ctx,q,3)
      count(q,'haste',2)
    }
  }
  switch (trait(p)) {
    case 'reborn': if (ctx.empty(p)) summon(ctx,p,p); break
    case 'sponsor':
      ctx.draw(p.seat,1)
      for(const t of friends(ctx,p))gainBlood(ctx,t,1)
      break
    case 'reef': layField(ctx,p,p,'tide',p.spec); break
  }
}
