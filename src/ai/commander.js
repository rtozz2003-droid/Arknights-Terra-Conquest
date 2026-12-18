// The commander searches a small set of move + combat sequences using
// the game's own targeting and damage resolution. Always return only the
// first command: an interrupt, a kill or a beacon can change the next choice.
import {projectCombat,followUps} from '../rules.js'
import {spec} from '../rules/economy.js'
import {context,attackPower,attackRange,activeSkill,legalMoves,findAt,canTarget} from '../rules/combat.js'
import {dist,inRange,tileAt,neighbors} from '../rules/hex.js'
import {beforeDamage} from '../skills.js'
import {YIELD} from '../rules/maps.js'
import {bloodBonus} from '../rules/blood.js'

const ship=p=>spec(p).kind==='base'
const warrior=p=>spec(p).kind==='unit'
const hp=p=>p.hp+p.shield
const close=(t,group)=>group.reduce((d,p)=>Math.min(d,dist(t,p)),99)
const capacity=q=>q.released?0:spec(q).passive?.code==='warden'?75:0

// A threatened square includes shots after legal movement, not just attacks
// from the current position. Cache all shooters on that square for this step.
export function counterplay(view){
  const {s,enemy}=view
  const next={...s,round:s.round+1}
  const ctx=context(next)
  const weapons=[]
  for(const p of enemy){
    if(p.status.stun)continue
    const skill=activeSkill(p)
    const ability=skill&&!p.status.silence&&p.energy+1>=skill.cost&&skill.fx.hit
    const range=attackRange(p)
    const reach=ability?Math.max(range,skill.range+skill.radius):range
    if(!reach)continue
    const shots=ability?skill.fx.hit*(skill.fx.energyVolley?Math.min(p.energy+1,spec(p).maxEnergy):skill.fx.repeat||1)+(skill.fx.first||0):0
    const raw=attackPower(p)
    const power=Math.max(raw+bloodBonus(p),shots)+(p.status.alarm?8:0)
    weapons.push({p,reach,range,power,spots:[p,...legalMoves(ctx,p)]})
  }
  const cache=new Map()
  return t=>{
    const tile=tileAt(s,t)
    if(cache.has(tile))return cache.get(tile)
    const hits=[]
    let total=0
    for(const {p,reach,range,power,spots} of weapons){
      const near=inRange(s,p,t,range)
      if(!near&&!spots.some(a=>inRange(s,a,t,reach)))continue
      const damage=power*(near?1:.72)
      hits.push({p,damage})
      total+=damage
    }
    const blast=s.shells.reduce((n,z)=>n+(z.team!==view.teamId&&dist(z,t)<=(z.radius||0)?z.damage??60:0),0)
    const danger={hits,total,blast}
    cache.set(tile,danger)
    return danger
  }
}

// Score irreversible changes separately from temporary hit points. The
// estimate also sees knockbacks, stolen energy, resurrections and on-hit
// passives, rather than assuming the number on the card is the actual hit.
function statusValue(q){
  const st=q.status
  const power=attackPower(q)||10
  return (st.veil?25:0)+(st.shell||0)*5+(st.blood||0)*6+(st.molt||0)*10+
    (st.capacitor||0)*6+(st.alarm?14:0)+(st.hope?9:0)+(st.armor?9:0)+
    (st.quick?9:0)+(st.stealth?12:0)+(st.ambushReady?6:0)+(st.vow?14:0)-
    (st.stun?power+14:0)-(st.silence?12:0)-(st.wither?10:0)-(st.blight?15:0)-
    (st.root?7:0)-(st.slow?4:0)-(st.exposed?10:0)-(st.weak?10:0)-
    (st.nerve||0)*8-(st.bounty?9:0)-(st.dread?10:0)-(st.badBlood?23:0)-
    (st.grounded?28:0)+(q.unbound&&spec(q).passive.code==='freed'?12:0)
}

function combatGain(view,p,a,raw) {
  const {s,base,teamId}=view
  const next=projectCombat(s,a)
  if(next.winner===teamId)return 10000
  if(next.winner!==null)return -10000
  let value=0
  const defenders=view.counters(p).hits
  const threats=base?view.counters(base).hits:[]
  for(const q of s.pieces){
    const after=next.pieces.find(b=>b.id===q.id)
    const foe=q.team!==teamId
    const def=spec(q)
    let loss=hp(q)+capacity(q)-(after?hp(after)+capacity(after):0)
    const carrier=q.id===s.beacon?.carrier
    if(ship(q)){
      if(!after)loss+=520
      else if(foe&&loss>0){
        if(hp(after)<=view.volley(q,p))loss+=205
        loss*=hp(q)<130?2:1.34
      }
    }else if(!after){
      loss+=warrior(q)?28+def.atk+def.cost*.25:12
      if(carrier)loss+=85
    }else if(foe&&loss>0&&warrior(q)){
      // Finishing one dangerous piece beats spreading chip damage.
      loss+=Math.min(14,(1-after.hp/def.hp)*15)
      if(carrier)loss+=22
      if(base&&inRange(s,q,base,attackRange(q)))loss+=12
      if(!after.status.stun&&hp(after)<=view.volley(q,p))loss+=26
    }
    if(after){
      loss+=statusValue(q)-statusValue(after)
      if(q.id===p.id&&def.passive?.code==='recharge')loss+=(q.energy-after.energy)*3
      if(q.id!==p.id){
        loss+=(q.energy-after.energy)*4
        const skill=activeSkill(q)
        if(!foe&&skill&&!q.acted&&q.seat===s.turn&&q.energy<skill.cost&&after.energy>=skill.cost)loss-=14
        if(!foe&&!q.acted&&q.seat===s.turn&&
          (q.status.alarm!==after.status.alarm||q.status.blood!==after.status.blood))loss-=7
      }
    }
    // A killed or stunned shooter will no longer answer the move.
    if(foe&&(!after||(!q.status.stun&&after.status.stun))){
      loss+=(defenders.find(hit=>hit.p.id===q.id)?.damage||0)*.46
      if(base&&p!==base)loss+=(threats.find(hit=>hit.p.id===q.id)?.damage||0)*(hp(base)<120?1:.42)
    }
    if(def.kind==='summon'&&!carrier)loss*=.64
    if(def.kind==='building'&&after)loss*=.52
    value+=foe?loss:-loss
  }
  for(const q of next.pieces)if(q.id>=s.nextId){
    value+=(q.team===teamId?1:-1)*(20+q.hp*.28)
    if(q.id===next.beacon?.carrier)value+=70
  }
  if(a.type==='skill'){
    const fx=activeSkill(p).fx
    if(fx.delay)value+=Math.max(0,raw-67)
    if(fx.field)value+=Math.min(18,Math.max(0,raw-72)*.14)
    if(!ship(p))value-=3
    if(ship(p)&&value>0)value+=fx.alarm||fx.blood||fx.relay?36:14
  }
  return value
}

// Evaluate exact attacks and a bounded choice of ability targets. This keeps
// a large group of summoners on mobile from expanding every empty hex.
function bestStrike(view,p,commands,skillValue){
  const skills=[]
  let best=null
  const consider=(a,raw)=>{
    const value=combatGain(view,p,a,raw)
    if(value>0&&(!best||value>best.value))best={a,value}
  }
  for(const a of commands){
    if(a.type==='attack'){
      if(findAt(view.s,a))consider(a,0)
    }else if(a.type==='skill'){
      const skill=activeSkill(p)
      const raw=skillValue(view,p,skill,a,false)
      if(raw>0)skills.push({a,raw})
    }
  }
  skills.sort((a,b)=>b.raw-a.raw)
  const skill=activeSkill(p)
  const limit=skill.fx.energyVolley?skills.length:skill.target==='ally'?6:3
  for(const {a,raw} of skills.slice(0,limit))consider(a,raw)
  return best
}

// For focus fire, only count unused attacks belonging to this commander.
// Never assume an ally's human player will follow a particular line.
export function volley(view){
  const {ctx,allies,s}=view
  const cache=new Map()
  return (q,p)=>{
    if(!cache.has(q.id)){
      const options=new Map()
      for(const other of allies){
        if(other.acted||other.seat!==s.turn||other.status.stun||other.marchRound===s.round||
          other.resetRound===s.round||(!warrior(other)&&!ship(other))||!canTarget(other,q)||
          !inRange(s,other,q,attackRange(other))||q.status.stealth&&dist(q,other)>1)continue
        options.set(other.id,beforeDamage(ctx,other,q,attackPower(other),'attack'))
      }
      cache.set(q.id,options)
    }
    let n=0
    for(const [id,power] of cache.get(q.id))if(id!==p.id)n+=power
    return n
  }
}

function protection(view,p,t){
  const {s,counters,hazard,docks}=view
  const terrain=tileAt(s,t),base=ship(p)
  const {total,blast}=counters(t)
  const damage=(p.status.stealth?total*.38:total)+blast
  let risk=Math.min(damage,hp(p))*(base?.84:.42)
  if(damage>=hp(p))risk+=base?400:32
  if(!base){
    if(hazard.warning&&hazard.tiles.includes(terrain))risk+=45
    if(s.map==='polar'&&terrain.hazard&&p.cold>=2)risk+=60
    if(s.map==='abyss'&&terrain.hazard)risk+=Math.max(6,spec(p).hp*.06)
    if(close(t,docks)===1&&!p.status.sealHeal)risk-=Math.min(spec(p).hp*.15,spec(p).hp-p.hp)*.9
  }
  return (terrain.high?5:0)-risk
}

// Move bases towards mines and deliveries rather than idling on an empty
// deposit. A carrier can deliver by meeting a moving ship halfway.
function position(view,p,t,path,fieldScore){
  const {s,allies,enemy,docks,enemyBases,funds}=view
  const b=s.beacon,base=ship(p),tile=tileAt(s,t)
  let score=protection(view,p,t)+fieldScore(s,p,t)
  if(base){
    const rich=tile.stock?Math.min(tile.stock,YIELD[tile.mine]):0
    score+=rich*2.2
    if(!rich&&path)score-=Math.min(20,path.cost(t))*6
    // Cross one empty cell for a richer deposit only if the route is safe
    // and there are still several harvests worth of ore at the destination.
    if(!rich&&tileAt(s,p).stock&&view.counters(t).total<=20){
      const adjacent=neighbors(s,t).filter(u=>u.stock&&!findAt(s,u))
      score+=Math.max(0,...adjacent.map(u=>Math.min(u.stock/5,YIELD[u.mine])))*1.65
    }
    if(b&&b.round<=s.round+1&&(!b.carrier||allies.some(q=>q.id===b.carrier))){
      if(dist(b,t)<=1)score+=b.round<=s.round?155:72
      else if(dist(b,t)<=3)score+=(4-dist(b,t))*10
    }
    if(b&&!b.carrier&&b.round<=s.round+2&&dist(t,b)<=4)score+=Math.max(0,26-6*dist(t,b))
    if(b?.carrier){
      const carrier=allies.find(q=>q.id===b.carrier)
      if(carrier&&dist(t,b)<=spec(carrier).move+1)score+=24
    }
    // Avoid giving up dock repairs and preserve at least one deployment tile.
    score+=allies.filter(q=>warrior(q)&&dist(q,t)===1&&q.hp<spec(q).hp).length*5
    if(!neighbors(s,t).some(u=>!u.rock&&(!findAt(s,u)||!dist(u,p))))score-=50
    return score
  }
  const trait=spec(p).passive?.code
  if(['shade','stalk','dark'].includes(trait)&&neighbors(s,t).some(u=>u.rock))score+=trait==='shade'?14:8
  if(trait==='swim'&&tile.river)score+=14
  if(trait==='bloodArmor'&&!p.revived&&allies.some(q=>q.seat===p.seat&&q.spec==='kazimierz_spawn'&&dist(q,t)<=2))score+=12
  if(trait==='formation'&&view.base&&dist(view.base,t)===1&&close(t,enemy)<=3)score+=6
  if(trait==='sponsor'&&allies.some(q=>warrior(q)&&q!==p&&dist(q,t)===1))score+=4
  if(path)score-=Math.min(28,path.cost(t))*(path.goal===b?15:funds.rush?8:6)
  if(b?.carrier===p.id) {
    if(close(t,docks)<=1)score+=290
    score-=close(t,docks)*24
  }else if(b&&!b.carrier&&b.round<=s.round+1&&dist(t,b)===0){
    score+=b.round<=s.round?156:110
    if(close(t,docks)<=1)score+=50
  }
  if(p.hp<spec(p).hp*.34&&close(t,docks)===1)score+=14
  if(s.map==='abyss'&&tile.hazard&&enemy.some(q=>inRange(s,t,q,attackRange(p))))score+=12
  if(funds.siege&&spec(p).range>1&&close(t,enemy)>1)score+=6
  if(close(t,enemyBases)<=attackRange(p))score+=3
  if(view.base&&view.counters(view.base).total>=40&&dist(t,view.base)<=2)score+=14
  if(enemy.some(q=>q.id===b?.carrier&&inRange(s,t,q,attackRange(p))))score+=12
  return score
}

// Rank candidate locations before resolving their follow-ups. Keep enough
// alternatives to compare taking cover, reaching a kill and staying put.
function potential(view,p,t) {
  if(p.marchRound===view.s.round)return 0
  const skill=activeSkill(p)
  const ready=!p.status.silence&&!p.usedSkill&&p.energy>=skill.cost
  const range=attackRange(p)
  let best=0
  for(const q of view.enemy){
    const hit=canTarget(p,q)&&(!q.status.stealth||dist(t,q)<=1)&&inRange(view.s,t,q,range)
    const special=ready&&(!['ally','self'].includes(skill.target)||skill.fx.enemies)&&dist(t,q)<=skill.range+skill.radius
    if(!hit&&!special)continue
    const force=Math.max(hit?attackPower(p):0,special?(skill.fx.hit||skill.fx.ambush||skill.fx.burst||0)*(skill.fx.energyVolley?p.energy:skill.fx.repeat||1):0)
    if(!force&&!special)continue
    let value=force+12+(ship(q)?10:0)+(q.id===view.s.beacon?.carrier?35:0)
    if(force>=hp(q))value+=ship(q)?1500:60
    best=Math.max(best,value)
  }
  return best
}

export function commandPiece(view,p,attacks,options,path,skillValue,fieldScore) {
  const direct=bestStrike(view,p,attacks,skillValue)
  let best=direct&&{a:direct.a,score:60+direct.value}
  if(!options.length||best?.score>9000)return best
  const from=position(view,p,p,path,fieldScore)
  const moves=options.map(a=>{
    const gain=position(view,p,a,path,fieldScore)-from
    const shot=potential(view,p,a)
    return {a,gain,shot,rank:gain+shot}
  }).sort((a,b)=>b.rank-a.rank)
  // No simulated commands are retained between calls, even on save/resume.
  let probes=0
  for(const {a,gain,shot} of moves){
    let score=gain>1?35+gain:0
    if(shot>0&&probes<3){
      probes++
      const s=projectCombat(view.s,a)
      const moved=s.pieces.find(q=>q.id===p.id)
      if(moved&&s.winner===null){
        const allies=s.pieces.filter(q=>q.team===p.team)
        const after={...view,s,allies,ctx:context(s),enemy:s.pieces.filter(q=>q.team!==p.team)}
        after.volley=volley(after)
        const follow=bestStrike(after,moved,followUps(s,p.id),skillValue)
        if(follow)score=Math.max(score,60+follow.value+gain-1.5)
      }
    }
    if(score>0&&(!best||score>best.score))best={a,score}
  }
  return best
}

export function placement(view,card,a) {
  const {total,blast}=view.counters(a)
  const {s,allies,enemy}=view
  const trait=card.passive?.code
  const shield=trait==='round'?20:trait==='siphon'?24:trait==='security'?30:0
  const exposure=total+blast
  const protection=card.hp+shield
  let score=(tileAt(s,a).high?7:0)-Math.min(60,exposure/protection*38)
  if(exposure>=protection)score-=35
  const b=s.beacon
  if(b&&!b.carrier){
    if(b.round<=s.round&&!dist(b,a))score+=150
    // A fast recruit can stand on a forecast drop before the next upkeep.
    else if(b.round>s.round){
      const reach=card.move*Math.max(1,b.round-s.round-1)
      score+=Math.min(reach,6)*1.5
      if(dist(b,a)<=reach)score+=view.funds.units.length===0?22:10
    }
  }
  if(enemy.some(q=>inRange(s,a,q,card.range)))score+=7
  if(trait==='air'&&close(a,enemy)<=2)score+=10
  if((trait==='shade'||trait==='dark')&&neighbors(s,a).some(t=>t.rock))score+=10
  if(trait==='swim'&&tileAt(s,a).river)score+=10
  return score
}

export function facility(view,id,t){
  const {s,allies,enemy}=view
  const tile=tileAt(s,t)
  const d=close(t,enemy)
  const friends=allies.filter(q=>dist(t,q)<=2&&spec(q).maxEnergy)
  const avoid=tile.stock&&id!=='mine'?8:0
  const value={
    mine:Math.min(tile.stock,YIELD[tile.mine]*3)*.68,
    factory:22+Math.min(8,d),
    turret:enemy.some(q=>inRange(s,t,q,2))?64:d===3?35:10,
    mortar:d<=4?30:9,
    roller:d<=2?20:5,
    charger:friends.reduce((n,p)=>n+(spec(p).leader?34:14),0),
    furnace:enemy.filter(q=>warrior(q)&&dist(q,t)<=2).length*10,
    jammer:enemy.filter(q=>dist(q,t)<=3&&spec(q).maxEnergy).reduce((n,p)=>n+(spec(p).leader?24:12),0)
  }
  return 30+value[id]-avoid-Math.min(20,view.counters(t).total*.16)
}
