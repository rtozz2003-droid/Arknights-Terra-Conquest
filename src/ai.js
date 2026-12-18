import {protectedHeart,BROOD,SEA} from './raid.js'
import { actions,sideOf,dist,hazardInfo,neighbors,playerId,attackRange,activeSkill } from './rules.js'
import { scoreTactic } from './tactical-cards.js'
import { SPECS } from './roster.js'
import { NERVE_LIMIT } from './rules/nerve.js'
import { BLOOD_LIMIT,bloodBonus } from './rules/blood.js'
import { spec } from './rules/economy.js'
import { budget,unitPriority,spellPriority,barrage } from './ai/cards.js'
import { counterplay,volley,commandPiece,placement,facility } from './ai/commander.js'
import { context,findAt,attackPower } from './rules/combat.js'
import { tileAt, inRange } from './rules/hex.js'
import { broodBonus,chainTargets,lanceLine } from './skills.js'

const isBase=p=>spec(p).kind==='base'
const isUnit=p=>spec(p).kind==='unit'
const health=p=>p.hp/spec(p).hp
const nearest=(t,list)=>list.reduce((n,q)=>Math.min(n,dist(t,q)),999)
const maxBy=(list,score)=>list.reduce((best,q)=>!best || score(q)>score(best)?q:best,null)

// Estimate the next field pulse for an occupant at its prospective position.
// Positive values favour the owner, negative ones encourage leaving a trap.
function pulseValue(s,kind,owner,q,t) {
  const ally=owner===q.team
  const missing=spec(q).hp-q.hp
  switch(kind) {
    case 'ritual': return ally?Math.min(18,missing):q.hp+q.shield<=9?-58:-18
    case 'fog': return ally?9:-16
    case 'arena': return ally?((q.status.blood||0)<BLOOD_LIMIT?9:0)+bloodBonus(q,1)*.8:
      s.pieces.some(p=>p!==q && p.team===q.team && dist(p,t)===1)?0:-14
    case 'grid': return ally?(spec(q).maxEnergy?10:0):q.energy?-12:0
    case 'tide': return ally?Math.min(9,missing):q.status.nerve>=NERVE_LIMIT-1?-50:-13
    default: return 0
  }
}

function fieldScore(s,q,t) {
  if(!s.fields?.length) return 0
  let value=0
  const covered=new Set()
  for(const z of s.fields) {
    if(dist(z,t)>z.radius) continue
    const key=z.team+z.kind
    if(covered.has(key)) continue
    covered.add(key)
    value+=pulseValue(s,z.kind,z.team,q,t)
  }
  return value
}

function newFieldScore(s,source,t,fx) {
  if(!fx.field || (fx.runup && (source.stride||0)<fx.runup)) return 0
  const center=fx.atSelf?source:t
  const similar=s.fields?.filter(z=>z.kind===fx.field && z.team===source.team) || []
  let n=0,healing=0
  for(const q of s.pieces) {
    if(dist(q,center)>1 || similar.some(z=>dist(q,z)<=z.radius)) continue
    const value=Math.abs(pulseValue(s,fx.field,source.team,q,q))
    if(fx.field==='ritual' && q.team===source.team) healing=Math.max(healing,value)
    else n+=value
  }
  return n+healing
}

// Reuse each piece's path for moves, basic attacks and the demolition card.
// Occupied tiles slow a route but temporary traffic never calls for demolition.
function route(view,actor) {
  if(view.routes.has(actor))return view.routes.get(actor)
  const {s}=view,goal=heading(view,actor)
  if(!goal)return null
  const start=tileAt(s,goal)
  const from=tileAt(s,actor)
  const costs=new Map([[start,0]])
  const queue=[start]
  function flood(next) {
    for(const t of queue) {
      for(const q of neighbors(s,t)) {
        if(q.rock && !next) continue
        const other=findAt(s,q)
        // Each point of durability costs more than any rock-free detour.
        const n=costs.get(t)+1+(t.high && !q.high ? 0.5 : 0)+(other && other!==actor?2:0)+
          (q.rock?q.rock*s.tiles.length*4:0)
        if((costs.get(q)??Infinity)<=n) continue
        costs.set(q,n)
        next?.set(q,t)
        queue.push(q)
      }
    }
  }
  flood()
  let blocker
  if(!costs.has(from)) {
    // Only a disconnected goal justifies breaking the first rock on a path.
    const next=new Map()
    flood(next)
    blocker=from
    while(blocker && !blocker.rock)blocker=next.get(blocker)
  }
  const plan={goal,blocker,cost:t=>costs.get(tileAt(s,t))??(40+dist(t,goal))}
  view.routes.set(actor,plan)
  return plan
}

function blockers(view) {
  if(view.blockers)return view.blockers
  const rocks=new Set()
  for(const p of view.allies) {
    if(p.seat!==view.s.turn || !(isUnit(p)||isBase(p)) || !spec(p).move)continue
    const rock=route(view,p)?.blocker
    if(rock)rocks.add(rock)
  }
  view.blockers=rocks
  return rocks
}

function skillValue(view,source,skill,t,isSpell) {
  const {enemy,allies,s,hard,team}=view
  const {target,radius}=skill, fx=skill.fx||{}
  if(isSpell) {
    const value=scoreTactic(s,source,skill,t,fx.tactic==='break'?blockers(view):null)
    if(value!=null)return value
  }
  if(fx.delay&&!view.easy)return barrage(view,source,skill,t,isSpell)
  const around=fx.pierce?lanceLine(s,source,t).map(q=>findAt(s,q)).filter(q=>q&&q.team!==source.team)
    :fx.chain?chainTargets(view.ctx,findAt(s,t),fx)
    :enemy.filter(q=>dist(q,t)<=radius)
  const friendly=allies.filter(q=>dist(q,t)<=radius)
  const zone=newFieldScore(s,source,t,fx)
  if(target==='ally' || fx.allies || (target==='self' && !fx.hit && !fx.delay)) {
    let n=zone
    for(const q of friendly) {
      if(spec(q).kind==='building') {
        if(fx.upkeep&&!q.status.upkeep)n+=Math.min(q.hp,Math.round(spec(q).hp*.15))+6
        if(fx.structureHeal)n+=Math.min(fx.structureHeal+fx.heal,spec(q).hp-q.hp)
        continue
      }
      if(fx.baseHeal&&isBase(q))n+=Math.min(fx.baseHeal,spec(q).hp-q.hp)
      if(fx.heal) n+=Math.min(fx.heal,spec(q).hp-q.hp)
      if(fx.energy&&!q.status.wither){
        const gain=Math.min(fx.energy+(!dist(q,t)?fx.centerEnergy||0:0),spec(q).maxEnergy-q.energy)
        n+=8*gain
        if(gain&&q.unbound===false&&q.energy+gain>=2)n+=spec(q).passive.code==='liberate'?22:12
        if(fx.centerEnergy&&gain&&!q.acted&&q.energy<activeSkill(q)?.cost&&q.energy+gain>=activeSkill(q).cost)n+=14
      }
      if(fx.refund)n+=['root','slow','silence'].filter(key=>q.status[key]).length*15
      if(fx.awaken&&q.status.stun)n+=40
      if(fx.mechHeal&&spec(q).model==='mech')n+=Math.min(fx.mechHeal,spec(q).hp-q.hp)
      if(fx.fullBank&&q.energy===spec(q).maxEnergy&&(q.status.capacitor||0)<3)n+=16
      if(fx.shield && q.shield<fx.shield) n+=fx.shield*.8
      if(fx.blood)n+=Math.min(fx.blood,BLOOD_LIMIT-(q.status.blood||0))*6+bloodBonus(q,fx.blood)*.8
      if(fx.alarm&&!q.status.alarm&&nearest(q,enemy)<=spec(q).move+attackRange(q)+1)n+=16
      if(!fx.heal&&!fx.energy&&!fx.shield&&!fx.blood&&!fx.alarm&&nearest(q,enemy)<5)n+=20
    }
    if(fx.draw && team.hand.length<=5) n+=20*fx.draw
    if(fx.spawn) n+=40
    if(n<=0 || (isSpell && enemy.length===1 && nearest(source,enemy)>4 && !fx.draw && !fx.spawn)) return -1
    return 48+n
  }
  if(target==='empty') {
    const d=nearest(t,enemy)
    if(fx.spawn&&s.beacon&&!s.beacon.carrier&&s.beacon.round<=s.round&&!dist(t,s.beacon))return 192
    if(fx.burrow){
      const advance=nearest(source,enemy)-d
      const ambush=enemy.filter(q=>isUnit(q)&&!spec(q).airborne&&dist(t,q)===1).length
      return advance>0&&d<=2?66+advance*5+ambush*14:-1
    }
    if(fx.leap && !fx.spawn && d>1) return -1
    return 78+zone+enemy.filter(q=>dist(q,t)<=1).length*(fx.snare?36:20)-d*3
  }
  if(!around.length) return zone>=20?48+zone:-1
  if(radius>0 && around.length<2 && !hard && !zone && !fx.grounded && !fx.fear && !fx.soloDelay && !fx.soloNerve && !fx.soloTap) return -1
  if(fx.energyVolley&&!view.tactical&&source.resetRound!==s.round&&source.energy*fx.hit<=attackPower(source))return -1
  let n=zone
  if(fx.chorus)n+=24+allies.filter(q=>q.seat===source.seat&&q.spec==='kazdel_spawn').length*12
  if(fx.devour&&(source.status.molt||0)<3&&allies.some(q=>q.seat===source.seat&&q.remains))n+=19
  for(const q of around) {
    const focused=around.length===1
    const boosted=q===around[0]||fx.fullFirst&&spec(q).maxEnergy>0&&q.energy===spec(q).maxEnergy
    const damage=(focused&&fx.soloDelay||fx.hit||fx.delay||fx.burst||18)*(fx.energyVolley?source.energy:fx.repeat||1)+(boosted?fx.first||0:0)+
      (fx.chargeGain||0)*Math.max(0,dist(source,q)-2)+(fx.step||0)*(source.stride||0)+broodBonus(view.ctx,source,q)
    if(focused&&fx.soloTap)n+=Math.min(q.energy,fx.soloTap)*12
    if((q.status.nerve||0)+(focused&&fx.soloNerve||fx.nerve||0)>=NERVE_LIMIT)n+=38
    if(fx.grounded&&isBase(q)&&(q.blockedRound??-3)+3<=s.round)n+=38
    if(fx.jammed&&spec(q).kind==='building'&&!q.status.stun)n+=26
    if(fx.stripShield)n+=Math.min(q.shield,60)+Math.min(fx.salvage||0,Math.floor(q.shield/2))
    if(fx.shareDrain)n+=Math.min(spec(source).hp-source.hp,damage*fx.drain)
    if(fx.injector&&neighbors(s,q).some(t=>!t.rock&&!findAt(s,t)))n+=21
    if(isUnit(q)){
      if(fx.badBlood&&!q.status.badBlood)n+=q.hp>damage&&q.hp<=damage+36?45:18
      if(fx.devour&&q.hp+q.shield<=damage)n+=24
      if(fx.escape&&q.hp+q.shield<=damage)n+=18
      if(fx.fear&&dist(q,source)<=2)n+=18
      if(fx.hook&&attackRange(q)>1&&dist(q,source)>1)n+=20
      if(fx.flank&&q.status.trace)n+=15
    }
    n+=20+Math.min(damage,q.hp)+(isBase(q)?22:0)+(damage>=q.hp+q.shield?40:0)
  }
  return 67+n
}

function heading(view,p) {
  const {s,allies,enemy,docks,enemyBases,hard,easy}=view
  const b=s.beacon
  const mine=t=>t.mine*20-dist(t,p)*8
  if(!easy && b?.carrier===p.id) return maxBy(docks,q=>-dist(q,p))
  if(isBase(p)) {
    if(s.mode==='raid'&&tileAt(s,p).mine===1){
      const rich=neighbors(s,p).find(t=>t.mine>1&&!findAt(s,t))
      if(rich)return rich
    }
    if(!easy && b && b.carrier===null && b.round<=s.round && dist(b,p)<=2) return b
    if(tileAt(s,p).stock && neighbors(s,p).some(t=>!t.rock)) {
      const danger=fieldScore(s,p,p)<0||s.shells.some(z=>z.team!==p.team&&dist(p,z)<=(z.radius||0))
      return !easy&&danger?p:null
    }
    const target=maxBy(s.tiles.filter(t=>t.stock && !findAt(s,t)),mine)
    return target || maxBy(enemyBases,q=>-dist(q,p))
  }
  if(s.mode==='raid')return maxBy(enemy,q=>(isBase(q)?(p.team===0?52:27):0)-
    dist(q,p)*12+(q.id===b?.carrier?20:0))
  if(hard && health(p)<.35 && nearest(p,enemy)<4) return maxBy(docks,q=>-dist(p,q))
  if(!easy && b && !b.carrier) {
    const turns=q=>Math.ceil(dist(q,b)/Math.max(1,spec(q).move))
    const runners=allies.filter(q=>isUnit(q) && q.seat===p.seat)
      .sort((a,c)=>view.master
        ?turns(a)-turns(c)||spec(c).move-spec(a).move||dist(a,b)-dist(c,b)
        :dist(a,b)-dist(c,b)||spec(c).move-spec(a).move)
    if(runners[0]===p && dist(p,b)<=((hard?1.5:1)*8)) return b
  }
  return maxBy(enemy,q=>(q.id===b?.carrier && !easy?70:0)+(isBase(q)?40:0)-
    dist(q,p)*12+(spec(q).kind==='building'?-20:0))
}

function moveValue(view,p,options) {
  const {s,hard,easy,enemy,docks,hazard}=view
  const {goal,cost}=route(view,p)??{}
  if(!goal || !options.length) return null
  const retreat=hard && s.mode!=='raid' && health(p)<.35 && nearest(p,enemy)<4
  const value=t=>{
    const tile=tileAt(s,t)
    let n=-cost(t)*14
    if(t===p) n+=1
    if(goal===s.beacon) n+=(hard?1.5:1)*(dist(goal,t)===0?45:0)
    if(isBase(p) && tile.stock) n+=tile.mine*9
    if(!easy) {
      n+=fieldScore(s,p,t)
      if(hazard.warning && hazard.tiles.includes(tile)) n-=58
      if(tile.hazard && s.map==='polar' && p.cold>=2) n-=42
      if(s.shells.some(shell=>shell.team!==p.team && dist(t,shell)<=(shell.radius||0))) n-=56
      if(retreat) n+=Math.min(4,nearest(t,enemy))*24+(nearest(t,docks)===1?30:0)
      if(p.id===s.beacon?.carrier && nearest(t,docks)===1) n+=100
    }
    if(!p.acted && !retreat && enemy.some(q=>inRange(s,t,q,attackRange(p)))) n+=18
    return n
  }
  const best=maxBy(options,value)
  if(value(best)<=value(p)) return null
  if(hard&&s.mode!=='raid'){
    const danger=s.shells.some(z=>z.team!==p.team&&dist(p,z)<=(z.radius||0))
    if(p.id===s.beacon?.carrier&&nearest(best,docks)<=1)return {a:best,score:225}
    if(goal===s.beacon&&!dist(goal,best)&&goal.round<=s.round+1)return {a:best,score:135}
    if(danger||hazard.warning&&hazard.tiles.includes(tileAt(s,p)))return {a:best,score:125}
  }
  return {a:best,score:retreat?150:p.id===s.beacon?.carrier?145:35}
}

// Vary the composition from round to round while reinforcing threatened
// sectors. Cheaper picks can leave funds in the pool for a leader next turn.
function reinforcement(view,commands){
  const {s,enemy,allies}=view
  const choices=commands.filter(a=>a.type==='brood')
  if(!choices.length)return null
  const primary=s.deployed===0
  const picked=maxBy([...new Set(choices.map(a=>a.index))],i=>{
    const id=BROOD[i],card=SPECS[id]
    const copies=allies.filter(p=>p.spec===id&&!p.fort).length
    const variation=((s.seed%113+37*i+13*s.round+17*s.deployed)%113)/113
    return card.cost*(primary?.71:.4)+variation*48-copies*24+(card.range>1?7:0)
  })
  const card=SPECS[BROOD[picked]]
  if(!primary&&card.cost<40&&s.difficulty<4)return null
  return maxBy(choices.filter(a=>a.index===picked),a=>{
    const d=nearest(a,enemy)
    const danger=enemy.reduce((n,p)=>n+(inRange(s,p,a,attackRange(p))?attackPower(p):0),0)
    return -d*9-Math.min(danger/card.hp*22,30)+(d<=card.range?14:0)-nearest(a,view.enemyBases)*2
  })
}

// One legal command at a time so the client can animate, save and resume AI
// turns without needing a second, hidden list of pending moves.
export function aiAction(s) {
  if(s.winner!==null) return null
  const commands=actions(s)
  const raid=s.mode==='raid'
  const teamId=sideOf(s,s.turn), team=s.teams[playerId(s,s.turn)]
  const allies=s.pieces.filter(p=>p.team===teamId), enemy=s.pieces.filter(p=>p.team!==teamId&&!protectedHeart(s,p))
  const docks=allies.filter(isBase), enemyBases=enemy.filter(isBase)
  const master=!raid&&s.difficulty==='master'
  const hard=master||raid||s.difficulty==='hard',easy=s.difficulty==='easy'
  const tactical=hard&&!raid
  const base=docks.find(p=>p.seat===s.turn)
  const pieces=allies.filter(p=>p.seat===s.turn)
  const view={s,ctx:context(s),team,teamId,allies,enemy,docks,enemyBases,base,master,hard,easy,tactical,hazard:hazardInfo(s),routes:new Map()}
  const funds=view.funds=budget(view)
  const moves=new Map(),strikes=new Map(),rockAttacks=[]
  if(tactical){
    view.counters=counterplay(view)
    view.volley=volley(view)
  }
  let best=commands.find(a=>a.type==='end'), high=0
  const suggest=(a,score)=>{if(score>high) {high=score;best=a}}
  if(raid&&s.turn===SEA){
    const recruit=reinforcement(view,commands)
    if(recruit)suggest(recruit,55)
  }
  for(const a of commands) {
    if(a.type==='brood')continue
    const p=pieces.find(p=>p.id===a.id)
    if(a.type==='move') {
      if(!moves.has(p)) moves.set(p,[])
      moves.get(p).push(a)
    }
    if(tactical&&(a.type==='skill'||a.type==='attack'&&findAt(s,a))){
      if(!strikes.has(p))strikes.set(p,[])
      strikes.get(p).push(a)
      continue
    }
    if(a.type==='attack') {
      const q=findAt(s,a)
      if(!q) {rockAttacks.push(a);continue}
      const bonus=broodBonus(view.ctx,p,q)
      let score=85+(isBase(q)?34:0)+bonus
      if(spec(p).passive?.code==='crusher'&&p.hits%3===2&&isUnit(q)&&!p.status.silence)score+=65
      if(!easy) {
        if(q.id===s.beacon?.carrier) score+=hard?45:30
        if(q.hp+q.shield<=attackPower(p)+bonus) score+=hard?40:28
        if(health(q)<.35) score+=hard?24:12
        if(spec(q).kind==='building') score-=12
      }
      if(q.fort)score+=75
      suggest(a,score)
    }
    if(a.type==='play') {
      const card=SPECS[team.hand[a.index]]
      if(card.kind==='unit' && (!easy || !s.deployed)) {
        let score=easy?76+card.cost*.16+(card.leader?18:0):unitPriority(view,card)
        if(score<=0)continue
        score-=nearest(a,enemyBases)*(funds.rush?2:1.5)
        if(!easy) {
          if(s.beacon && !s.beacon.carrier) score-=dist(a,s.beacon)*(hard?1.5:1)
          if(view.hazard.warning && view.hazard.tiles.includes(tileAt(s,a))) score-=25
          // Recruits must survive a full enemy turn before they can act.
          const recruit={spec:card.id,team:teamId,hp:card.hp,shield:0,status:{},energy:card.initialEnergy||0}
          score+=fieldScore(s,recruit,a)
          if(tactical){
            suggest(a,Math.max(1,score+placement(view,card,a)))
            continue
          }
          if(s.shells.some(z=>z.team!==teamId && dist(a,z)<=(z.radius||0))) score-=40
          const incoming=enemy.reduce((sum,q)=>sum+(!q.status.stun &&
            inRange(s,q,a,attackRange(q))?attackPower(q):0),0)
          score-=Math.min(45,incoming/card.hp*30)
          if(!incoming && nearest(a,enemy)<=card.range) score+=9
        }
        suggest(a,score)
      } else if(!easy && card.kind==='spell') {
        suggest(a,spellPriority(view,card,a,skillValue(view,base,card.skill,a,true)))
      }
    }
    if(easy) continue
    if(a.type==='skill') suggest(a,skillValue(view,p,activeSkill(p),a,false))
    if(a.type==='build') {
      const id=team.buildings[a.index]
      if(tactical){suggest(a,facility(view,id,a));continue}
      const threat=nearest(a,enemy)
      const weight={mine:32,factory:19,turret:threat<4?27:0,mortar:threat<6?30:2,
        roller:18,charger:nearest(a,allies)<2?16:4,furnace:threat<4?22:8,jammer:threat<4?22:6}
      suggest(a,35+weight[id]-threat)
    }
    if(a.type==='mulligan'&&funds.reroll)suggest(a,230)
    if(a.type==='draw'&&funds.draw)suggest(a,15)
  }
  if(raid&&high>35)return best
  // Hard resolves immediate attacks. Master also tests the best follow-up
  // from alternative destinations before committing to an attack in place.
  if(tactical)for(const p of pieces){
    const options=master?moves.get(p):null
    if(!options&&!strikes.has(p))continue
    const choice=commandPiece(view,p,strikes.get(p)||[],options||[],
      options?route(view,p):null,skillValue,fieldScore)
    if(choice)suggest(choice.a,choice.score)
  }
  if(!master)for(const [p,options] of moves) {
    const move=moveValue(view,p,options)
    if(move) suggest(move.a,move.score)
    if(raid&&move)break
  }
  if(!high && rockAttacks.length) {
    const needed=blockers(view)
    for(const a of rockAttacks)if(needed.has(tileAt(s,a)))suggest(a,attackPower(pieces.find(p=>p.id===a.id)))
  }
  return best
}
