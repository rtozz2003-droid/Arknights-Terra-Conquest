import { dist, inRange, neighbors, reachable, tileAt } from './hex.js'
import { checkBeacon, draw, earn, rand, spec } from './economy.js'
import {protectedHeart,bishops} from '../raid.js'
import { owner,sideOf } from './players.js'
import * as effects from '../skills.js'

const same=(a,b)=>a.c===b.c && a.r===b.r
export const findAt=(s,t)=>s.pieces.find(p=>same(p,t) && p.hp>0)

export const attackRange=p=>p.submerged?0:p.released&&spec(p).releasedSkill?1:spec(p).range
export const attackPower=p=>p.status.broken?Math.floor(spec(p).atk/2):spec(p).atk
export const canTarget=(p,t)=>!spec(t).airborne||!['broodMother','injector'].includes(spec(p).passive?.code)
export const activeSkill=p=>p.released&&spec(p).releasedSkill||spec(p).skill

// A follow-up shot must obey the same range, visibility and protection
// checks as a player selecting the target directly.
function canAimPiece(ctx,p,skill,q) {
  if(q.hp<=0 || (q.team===p.team)!==(skill.target==='ally') || !canTarget(p,q))return false
  if(q.team!==p.team&&protectedHeart(ctx.state,q))return false
  if(skill.fx.chargeLane)return !q.status.stealth&&!!effects.chargeLane(ctx,p,q)
  if(q.team!==p.team&&q.status.stealth&&dist(p,q)>1)return false
  return inRange(ctx.state,p,q,skill.range)
}

export function canHit(s,source,target) {
  return source.bornRound!==s.round && source.team!==target.team && target.hp>0 && !protectedHeart(s,target) &&
    canTarget(source,target) && (!target.status.stealth || dist(source,target)<=1) &&
    inRange(s,source,target,attackRange(source))
}

export function legalMoves(ctx,p,parents) {
  if(p.bornRound===ctx.state.round || p.status.root || p.status.stun) return []
  const d=spec(p).move
  if(!d) return []
  const guards=spec(p).kind==='base'?[]:ctx.state.pieces.filter(q=>q.team!==p.team&&
    (q.spec==='kazimierz_15'||q.status.ambushReady)&&!q.status.stun&&q.bornRound!==ctx.state.round&&dist(p,q)>1)
  const stop=guards.length?t=>guards.some(q=>dist(q,t)===1):null
  return reachable(ctx.state,p,Math.max(1,d+(p.status.haste?1:0)-(p.status.slow?1:0)),ctx.empty,parents,stop)
}

function collectLoss(ctx,p,killer) {
  const s=ctx.state
  const i=s.pieces.indexOf(p)
  if(i<0) return
  s.pieces.splice(i,1)
  if(s.beacon?.carrier===p.id) {
    Object.assign(s.beacon,{c:p.c,r:p.r,carrier:null})
    ctx.event('beacon',p,0,'信标掉落')
  }
  if(spec(p).kind==='unit' || spec(p).kind==='summon') {
    if(killer && killer.team!==p.team) owner(s,killer).stats.kills++
    for(const f of s.pieces) if(f.spec==='furnace' && f.hp>0 && !f.status.stun && dist(f,p)<=2) {
      const n=Math.round(spec(p).cost*.4)
      if(n>0) {
        earn(owner(s,f),n)
        ctx.event('mine',f,n,'回收')
      }
    }
  }
  ctx.event('death',p,0,spec(p).name)
  ctx.log(spec(p).name+(spec(p).kind==='unit'?'阵亡':'被摧毁'))
  if(p.fort==='bishop'){
    const n=bishops(s).length
    ctx.log(n?'剩余 '+n+' 座分基地守护伊莎玛拉':'庇护解除，集中攻击伊莎玛拉！')
    if(!n)ctx.event('shield',s.pieces.find(q=>q.fort==='heart'),0,'庇护解除')
  }
  effects.onDeath(ctx,p,killer)
}

function damage(ctx,source,target,amount,type,strike) {
  if(!target || target.hp<=0 || !Number.isFinite(amount) || amount<=0) return 0
  if(protectedHeart(ctx.state,target)){
    ctx.event('shield',target,0,'主教庇护')
    return 0
  }
  const fixed=type==='decay' || type==='collision'
  if(!fixed && type!=='hazard') {
    if(source && ctx.state.map==='abyss' && tileAt(ctx.state,source)?.hazard) amount*=1.3
    amount=effects.beforeDamage(ctx,source,target,amount,type)
  }
  amount=Math.max(0,Math.round(amount))
  const resisted=fixed?0:Math.min(amount,target.shield)
  target.shield-=resisted
  const actual=Math.min(amount-resisted,target.hp)
  target.hp-=actual
  const block=(resisted||!actual)&&ctx.event('shield',target,resisted,'抵挡')
  const loss=actual&&ctx.event('damage',target,actual,type==='decay'?'衰减':'')
  if(strike!=null){
    if(block)block.strike=strike
    if(loss)loss.strike=strike
  }
  if(!fixed) effects.afterDamage(ctx,source,target,actual,type)
  if(target.hp<=0) collectLoss(ctx,target,source)
  return actual
}

function heal(ctx,target,amount) {
  if(!target || target.hp<=0 || target.status.sealHeal) return 0
  const n=Math.min(spec(target).hp-target.hp,Math.max(0,Math.round(amount)))
  if(n) {
    target.hp+=n
    ctx.event('heal',target,n,'回复')
  }
  return n
}

function addEnergy(ctx,p,amount) {
  if(!p || p.hp<=0) return 0
  if(amount>0 && (p.status.wither || ctx.state.pieces.some(q=>q.spec==='jammer' && q.hp>0 &&
    !q.status.stun && q.team!==p.team && dist(q,p)<=3))) return 0
  const before=p.energy
  p.energy=Math.max(0,Math.min(spec(p).maxEnergy||0,p.energy+amount))
  if(p.energy>before)effects.onEnergyGain(ctx,p)
  return p.energy-before
}

export function spawnPiece(ctx,seat,id,t,ttl=0,fort=null) {
  const s=ctx.state
  if(!t || !ctx.empty(t)) return null
  const p={id:s.nextId++,spec:id,seat,team:sideOf(s,seat),c:t.c,r:t.r,hp:0,shield:0,energy:0,
    moved:false,acted:false,usedSkill:false,status:{}}
  if(fort)Object.assign(p,{fort,level:s.difficulty})
  const kind=spec(p).kind
  p.hp=spec(p).hp
  // Deployment and reinforcements share one rule, even during a different
  // seat's turn (e.g. a death-triggered summon before its owner's first turn).
  if(kind==='unit' || kind==='summon') {
    p.bornRound=s.round
    p.moved=p.acted=p.usedSkill=true
  }
  if(kind==='summon') p.ttl=ttl||3
  if(kind==='base') p.energy=Math.min(3,spec(p).maxEnergy)
  else if(spec(p).initialEnergy)p.energy=spec(p).initialEnergy
  s.pieces.push(p)
  ctx.event(kind==='building'?'build':'spawn',p,0,spec(p).name)
  effects.onSpawn(ctx,p)
  checkBeacon(ctx)
  return p
}

function move(ctx,p,t,parents,forced=false) {
  if(p.fort || p.hp<=0 || (!forced&&p.bornRound===ctx.state.round) || !ctx.empty(t)) return false
  const from=tileAt(ctx.state,p)
  if(!parents&&!forced&&!inRange(ctx.state,from,t,Infinity,true))return false
  // Both walking and autonomous movement use the same route for gameplay
  // and animation. Teleports and direct displacements do not have a route.
  let path
  if(parents) {
    path=[]
    let node=tileAt(ctx.state,t)
    while(parents.has(node)) {
      path.unshift({c:node.c,r:node.r})
      node=parents.get(node)
    }
    if(node!==from) return false
  }
  p.c=t.c
  p.r=t.r
  const cue=ctx.event('move',p,0,spec(p).name,from)
  if(forced)cue.forced=true
  if(path) cue.path=path
  if(!forced)effects.onMove(ctx,p,from,path?.length)
  checkBeacon(ctx)
  return true
}

export function hit(ctx,p,t) {
  const s=ctx.state
  if(p.bornRound===s.round || p.submerged || !t || !inRange(s,p,t,Infinity,true)) return
  const target=ctx.at(t)
  if(target&&!canTarget(p,target))return
  const atk=attackPower(p)
  p.moved=p.acted=true
  ctx.event('attack',t,atk,spec(p).name,p)
  if(!target) {
    const rock=tileAt(s,t)
    const n=Math.min(rock.rock,atk)
    rock.rock-=n
    ctx.event('damage',rock,n,'岩障')
    if(!rock.rock) {
      if(rock.temporary?.kind==='wall')delete rock.temporary
      ctx.log('障碍已清除')
    }
    return
  }
  ctx.damage(p,target,atk,'attack')
}

// Reinforcements have three autonomous activations starting next round.
export function autoAct(ctx,p) {
  const s=ctx.state
  if(p.hp<=0 || p.bornRound===s.round || p.autoRound===s.round) return
  p.autoRound=s.round
  p.ttl--
  if(p.status.stun) return
  const enemies=s.pieces.filter(q=>q.team!==p.team && q.hp>0 && !protectedHeart(s,q))
  if(!enemies.length) return
  const closest=()=>enemies.filter(q=>canHit(s,p,q)).sort((a,b)=>{
    if(p.spec==='seaborn_injector'){
      const focus=t=>t.id===p.preyId?2:t.status.corrosion?1:0
      return focus(b)-focus(a)||a.hp-b.hp
    }
    return a.hp-b.hp
  })[0]
  if(!closest()) {
    const goal=enemies.sort((a,b)=>dist(p,a)-dist(p,b) || a.hp-b.hp)[0]
    const parents=new Map()
    const best=legalMoves(ctx,p,parents).sort((a,b)=>dist(a,goal)-dist(b,goal) || dist(a,p)-dist(b,p))[0]
    if(best && dist(best,goal)<=dist(p,goal)) ctx.move(p,best,parents)
  }
  const target=closest()
  if(p.hp>0 && target) hit(ctx,p,target)
}

export function withdraw(ctx,p) {
  const s=ctx.state
  const index=s.pieces.indexOf(p)
  if(index<0)return
  s.pieces.splice(index,1)
  if(s.beacon?.carrier===p.id) s.beacon.carrier=null
  ctx.event('death',p,0,'临时增援撤离')
}

// Only these operations are exposed to the faction effects. State contains
// plain data, so native saves and the authoritative server run the same code.
export function context(state) {
  const ctx={
    state, spec, dist, activeSkill, stun:effects.stun, rand:()=>rand(state),
    canAimPiece:(p,skill,q)=>canAimPiece(ctx,p,skill,q),
    at:t=>findAt(state,t), neighbors:t=>neighbors(state,t),
    empty:t=>!!t && tileAt(state,t)?.rock===0 && !findAt(state,t),
    draw:(seat,count)=>draw(state,seat,count),
    damage:(from,to,n,type='skill',strike)=>damage(ctx,from,to,n,type,strike),
    heal:(p,n)=>heal(ctx,p,n), addEnergy:(p,n)=>addEnergy(ctx,p,n),
    summon:(p,t,id,ttl=3)=>spawnPiece(ctx,p.seat,id,t,ttl),
    move:(p,t,parents)=>move(ctx,p,t,parents),
    // A shove cannot trigger a fresh landing or spend the target's action.
    shift:(p,t)=>move(ctx,p,t,null,true),
    withdraw:p=>withdraw(ctx,p),
    log:text=>{
      state.log.push('R'+state.round+' · '+text)
      if(state.log.length>40) state.log.shift()
    },
    event:(type,t,value=0,text='',from)=>{
      const event={type,c:t.c,r:t.r,value,text}
      // Keep identities even if death or displacement changes the board
      // before the renderer or a remote seat receives this action.
      if(t.id!=null && t.spec)event.piece=t.id
      if(from){event.fromC=from.c; event.fromR=from.r}
      if(t.fort)event.fort=t.fort
      const source=type==='move'?t:from
      if(source?.spec){
        event.actor=source.id
        event.source=source.spec
        event.team=source.team
      }
      if(type==='spawn'||type==='build'){
        event.source=t.spec
        event.team=t.team
      }
      state.events.push(event)
      return event
    }
  }
  return ctx
}
