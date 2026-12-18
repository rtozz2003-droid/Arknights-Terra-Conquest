import {FACTIONS,SPECS} from './roster.js'
import {cast,onStart,onEnd,pulseFields} from './skills.js'
import {rollStarts} from './rules/starts.js'
import {rockHp} from './rules/rocks.js'
import {MINE_ROUNDS,MAPS,makeTiles,resolveMap,forecast,hazardInfo,applyWeather} from './rules/maps.js'
import {inRange,dist,neighbors,tileAt} from './rules/hex.js'
import {advanceBeacon,checkBeacon,makeTeam,opening,payDay,schedule,spec,income,FIRST_BEACON_ROUND} from './rules/economy.js'
import {BUILDINGS,shellImpact,work} from './rules/structures.js'
import {activeSkill,attackRange,autoAct,canHit,context,hit,legalMoves,spawnPiece,withdraw} from './rules/combat.js'
import {canAimTactic,expireTerrain} from './tactical-cards.js'
import {playerId,sideOf} from './rules/players.js'
import {SEA,RAID_MAP,NESTS,HEART,coalitionSeats,hiveTeam,tier,BROOD} from './raid.js'

export {MAPS,BUILDINGS,makeTiles,dist,neighbors,hazardInfo,income,playerId,sideOf,activeSkill,attackRange}
export {rotateTile} from './rules/maps.js'

export function createGame(options={}) {
  const mode=['2v2','1v2','raid'].includes(options.mode)?options.mode:'1v1'
  const raid=mode==='raid'
  const seed=(options.seed??Math.random()*4294967296)>>>0
  const map=raid?RAID_MAP:resolveMap(options.map,seed)
  const seats=raid?[0,1,2,3,SEA]:mode==='1v1'?[0,1]:mode==='1v2'?[0,1,3]:[0,1,2,3]
  const state={
    map:map.id,mode,cols:map.cols,rows:map.rows,seats,
    mineRounds:MINE_ROUNDS,rockHp:rockHp(map.id),
    difficulty:raid?tier(options.difficulty).level:['easy','hard','master'].includes(options.difficulty)?options.difficulty:'normal',
    seed,turn:0,round:1,deployed:0,tacticsUsed:[],nextId:1,
    tiles:makeTiles(map.id,mode,options.tiles??options.maps?.[map.id+'/'+mode]),pieces:[],shells:[],fields:[],teams:[],
    log:[],events:[],beacon:null,beaconDue:FIRST_BEACON_ROUND,winner:null
  }
  if(!raid&&options.map==='random')state.randomMap=true
  state.starts=rollStarts(state,options.previousStart)
  if(raid)state.bots=seats.slice(1)
  const ctx=context(state)
  if(raid){
    state.teams=coalitionSeats(options.teams).map(t=>makeTeam(state,0,t))
    state.teams.push(hiveTeam())
  }else{
    state.teams=seats.map((seat,index)=>{
      // Accept seat-indexed setups and compact 1v2 rosters. A vacant
      // seat can inherit its side's faction, never a teammate's deck.
      const slot=mode==='1v2'&&options.teams?.length===3?index:seat
      const loadout=options.teams?.[slot]??{faction:options.teams?.[seat%2]?.faction}
      const gold=mode==='1v2'&&seat%2?(seat===1?58:57):undefined
      return makeTeam(state,seat%2,loadout,gold)
    })
  }
  for(const seat of seats) {
    if(raid&&seat===SEA){
      spawnPiece(ctx,seat,'seaborn_base',HEART,0,'heart')
      for(const nest of NESTS)spawnPiece(ctx,seat,'seaborn_12',nest,0,'bishop')
      ctx.log('三座盐风主教分基地维持庇护，全部攻破后主基地才会受到伤害')
      continue
    }
    const f=FACTIONS.find(f=>state.teams[playerId(state,seat)].faction===f.id)
    spawnPiece(ctx,seat,f.base,state.starts[seat])
  }
  forecast(state)
  schedule(ctx)
  ctx.log(map.name+' · 第 '+FIRST_BEACON_ROUND+' 回合空投至纯源石')
  return state
}

function mark(out,action,t) {
  out.push({...action,c:t.c,r:t.r})
}

function aim(out,ctx,p,skill,action) {
  const s=ctx.state
  if(skill.fx.burrow&&p.status.root)return
  if(skill.target==='self') {
    if(canAimTactic(ctx,p,skill,p))mark(out,action,p)
    return
  }
  if(skill.target==='ally' || skill.target==='enemy') {
    for(const q of s.pieces) {
      if(ctx.canAimPiece(p,skill,q)&&canAimTactic(ctx,p,skill,q))mark(out,action,q)
    }
  } else {
    for(const t of s.tiles) {
      if(t.void || !inRange(s,p,t,skill.range,!!skill.fx.burrow) || (skill.target==='empty' && !ctx.empty(t))) continue
      if(canAimTactic(ctx,p,skill,t))mark(out,action,t)
    }
  }
}

function forPiece(out,ctx,p) {
  const s=ctx.state
  const {id,status}=p
  const def=spec(p)
  if(p.bornRound===s.round || status.stun || !['base','unit'].includes(def.kind)) return
  if(!p.moved && !p.acted) {
    for(const t of legalMoves(ctx,p)) mark(out,{type:'move',id},t)
  }
  if(p.marchRound===s.round)return
  if(!p.acted && p.resetRound!==s.round) {
    for(const target of s.pieces) if(canHit(s,p,target)) mark(out,{type:'attack',id},target)
    for(const t of s.tiles) if(!t.void && t.rock && inRange(s,p,t,attackRange(p))) mark(out,{type:'attack',id},t)
    out.push({type:'wait',id})
  }
  const skill=activeSkill(p)
  if(skill && !status.silence && !p.usedSkill &&
     (def.kind==='base' || !p.acted) && p.energy>=skill.cost) {
    aim(out,ctx,p,skill,{type:'skill',id})
  }
}

// The two opponents in 1v2 still share the placement cooldown.
const buildOwner=(s,seat)=>s.teams[s.mode==='1v2'?seat%2:playerId(s,seat)]

// The first placement unlocks on round ten. Only placing a building
// starts another cooldown, so waiting never forfeits the opportunity.
export function buildWait(s,seat) {
  const last=buildOwner(s,seat).lastBuildRound??0
  return Math.max(0,last+10-s.round)
}

function forBase(out,ctx,base,team,pop) {
  const s=ctx.state
  if(s.round===1 && !team.mulligan && !team.played && !s.deployed &&
     !base.moved && !base.acted && !base.usedSkill) out.push({type:'mulligan'})
  if(team.gold>=30 && team.hand.length<6 && team.deck.length+team.discard.length>0)
    out.push({type:'draw'})
  const spots=ctx.neighbors(base).filter(ctx.empty)
  team.hand.forEach((id,index)=>{
    const card=SPECS[id]
    if(card.cost>team.gold) return
    if(card.kind==='spell') aim(out,ctx,base,card.skill,{type:'play',index})
    else if(!base.status.grounded && pop<7 && s.deployed<2) for(const t of spots) mark(out,{type:'play',index},t)
  })
  if(!buildWait(s,base.seat)) team.buildings.forEach((id,index)=>{
    for(const t of s.tiles) if(inRange(s,base,t,2,true) && ctx.empty(t) && (id!=='mine' || t.stock>0)) {
      mark(out,{type:'build',index},t)
    }
  })
}

// All surviving outposts and the heart share the same treasury and roster.
function forHive(out,ctx,pop){
  const s=ctx.state,d=tier(s.difficulty)
  if(s.deployed>=d.wave||pop>=d.limit)return
  const spots=new Set()
  for(const p of s.pieces)if(p.fort&&!p.status.grounded){
    for(const t of ctx.neighbors(p))if(ctx.empty(t))spots.add(t)
  }
  BROOD.forEach((id,index)=>{
    if(SPECS[id].cost<=s.teams[SEA].gold)for(const t of spots)mark(out,{type:'brood',index},t)
  })
}

// The board highlights, bots and authoritative server all consume this list.
// Only the current seat can direct its pieces.
export function actions(s) {
  if(s.winner!==null) return []
  const ctx=context(s), out=[]
  let base, pop=0
  for(const p of s.pieces) if(p.seat===s.turn) {
    if(spec(p).kind==='base') base=p
    if(spec(p).kind==='unit') pop++
    forPiece(out,ctx,p)
  }
  if(s.mode==='raid'&&s.turn===SEA)forHive(out,ctx,pop)
  else if(base) forBase(out,ctx,base,s.teams[playerId(s,s.turn)],pop)
  out.push({type:'end'})
  return out
}

function victory(s) {
  const alive=[false,false]
  for(const p of s.pieces) if(spec(p).kind==='base' && p.hp>0) alive[p.team]=true
  if(!alive[0] || !alive[1]) s.winner=alive[0]?0:alive[1]?1:-1
  return s.winner!==null
}

function advance(ctx) {
  const s=ctx.state
  for(const p of [...s.pieces]) if(p.seat===s.turn && p.hp>0) onEnd(ctx,p)
  if(victory(s)) return
  const next=(s.seats.indexOf(s.turn)+1)%s.seats.length
  s.turn=s.seats[next]
  s.deployed=0
  s.tacticsUsed=[]
  if(!next) {
    // Weather is computed on the outgoing forecast. Any death-triggered
    // reinforcements arrive on the board shown to the next commander.
    const firstArrival=s.nextId
    applyWeather(ctx)
    if(victory(s)) return
    s.round++
    expireTerrain(s)
    for(const p of s.pieces) if(p.id>=firstArrival && p.bornRound!=null) p.bornRound=s.round
    forecast(s)
    advanceBeacon(ctx)
  }
  const teamId=sideOf(s,s.turn)
  const hive=s.mode==='raid'&&s.turn===SEA
  if(hive)payDay(ctx,s.turn)
  if(s.round>1) {
    // Remove expiring reinforcements before energy, aura and automation.
    for(const p of [...s.pieces]) if(p.seat===s.turn && p.ttl===0 && p.autoRound<s.round) withdraw(ctx,p)
    for(const p of [...s.pieces]) if(p.seat===s.turn && p.hp>0 &&
      p.bornRound!==s.round && p.autoRound!==s.round) {
      p.acted=p.moved=p.usedSkill=false
      ctx.addEnergy(p,1)
      onStart(ctx,p)
    }
    // Resolve overlapping fields and allied healing once for the whole side.
    if(s.turn===s.seats.find(seat=>sideOf(s,seat)===teamId)) {
      pulseFields(ctx,teamId)
      if(victory(s)) return
      shellImpact(ctx,teamId)
      if(victory(s)) return
      for(const p of s.pieces) if(p.team===teamId && ['unit','summon'].includes(spec(p).kind) &&
         s.pieces.some(b=>b.team===teamId && spec(b).kind==='base' && dist(b,p)===1)) {
        ctx.heal(p,Math.max(1,Math.round(spec(p).hp*.15)))
      }
    }
    if(!hive&&!(s.mode==='1v2'&&s.teams.length===2&&s.turn===3)) {
      if(s.round%2===0) ctx.draw(s.turn,1)
      payDay(ctx,s.turn)
      work(ctx,s.turn)
    }
  }
  for(const p of [...s.pieces]) if(p.seat===s.turn && spec(p).kind==='summon') autoAct(ctx,p)
  checkBeacon(ctx)
  const base=s.pieces.find(p=>p.seat===s.turn && spec(p).kind==='base')
  if(base) ctx.event('turn',base,s.round,'回合开始')
  if(!victory(s) && !base && !s.pieces.some(p=>p.seat===s.turn && spec(p).kind==='unit')) advance(ctx)
}

function sameAction(a,b) {
  return a.type===b.type && a.id===b.id && a.c===b.c && a.r===b.r && a.index===b.index
}

export function applyAction(s,requested) {
  if(!requested || typeof requested!=='object' || s.winner!==null) return false
  const a=actions(s).find(candidate=>sameAction(candidate,requested))
  if(!a) return false
  return resolve(s,a)
}

// Forecast an already enumerated combat command without touching the match.
// No hands, draw order or enemy balances are copied. A predicted delivery
// awards its visible beacon, but cannot reveal the next card.
export function projectCombat(s,a) {
  if(!['move','attack','skill'].includes(a.type))return null
  const trial={...s,seed:0,events:[],log:[],beacon:s.beacon&&{...s.beacon},
    pieces:s.pieces.map(p=>({...p,status:{...p.status}})),
    teams:s.teams.map(t=>({faction:t.faction,stats:{...t.stats}})),
    fields:(s.fields||[]).map(z=>({...z})),shells:s.shells.slice()}
  // Only a basic attack on rock can change terrain in this command subset.
  if(a.type==='attack'&&tileAt(s,a)?.rock) {
    trial.tiles=s.tiles.slice()
    const i=a.r*s.cols+a.c
    trial.tiles[i]={...s.tiles[i]}
  }
  resolve(trial,a)
  return trial
}

// Restrict the second ply to the mover. Do not generate purchases or inspect
// hands when planning a move followed by an attack or ability.
export function followUps(s,id) {
  const p=s.pieces.find(q=>q.id===id)
  const out=[]
  if(s.winner===null&&p?.seat===s.turn)forPiece(out,context(s),p)
  return out.filter(a=>a.type==='attack'||a.type==='skill')
}

function resolve(s,a) {
  s.events=[]
  const ctx=context(s)
  const seat=s.turn,team=s.teams[playerId(s,seat)]
  const p=s.pieces.find(q=>q.id===a.id)
  const base=s.pieces.find(q=>q.seat===seat && spec(q).kind==='base')
  const t=tileAt(s,a)
  switch(a.type) {
    case 'end': advance(ctx); break
    case 'move': {
      const parents=new Map()
      legalMoves(ctx,p,parents)
      p.moved=ctx.move(p,t,parents)
      break
    }
    case 'attack': hit(ctx,p,t); break
    case 'wait':
      p.acted=p.moved=p.usedSkill=true
      break
    case 'skill': {
      const skill=activeSkill(p)
      p.usedSkill=true
      // An energy volley snapshots and spends the entire pool inside cast.
      if(!skill.fx.energyVolley)p.energy-=skill.cost
      if(spec(p).kind!=='base') p.acted=p.moved=true
      const cue=ctx.event('skill',t,0,skill.name,p)
      ctx.log(spec(p).name+'发动「'+skill.name+'」')
      cast(ctx,p,skill,t,cue)
      break
    }
    case 'brood': {
      const id=BROOD[a.index]
      team.gold-=SPECS[id].cost
      s.deployed++
      spawnPiece(ctx,seat,id,t)
      ctx.log('海嗣增援 · '+SPECS[id].name)
      break
    }
    case 'play': {
      const id=team.hand.splice(a.index,1)[0], card=SPECS[id]
      team.played=true
      team.gold-=card.cost
      team.discard.push(id)
      ctx.log(spec(base).name+'使用「'+card.name+'」')
      if(card.kind==='spell') {
        s.tacticsUsed??=[]
        s.tacticsUsed.push(id)
        const cue=ctx.event('skill',t,0,card.name,base)
        cue.effect=id
        cast(ctx,base,card.skill,t,cue)
      } else {
        s.deployed++
        spawnPiece(ctx,seat,id,t)
      }
      break
    }
    case 'build': {
      const id=team.buildings[a.index]
      spawnPiece(ctx,seat,id,t)
      buildOwner(s,seat).lastBuildRound=s.round
      ctx.log(spec(base).name+'投放「'+BUILDINGS[id].name+'」')
      break
    }
    case 'draw':
      team.gold-=30
      ctx.draw(seat,1)
      ctx.event('draw',base,1,'补牌')
      break
    case 'mulligan':
      opening(s,team,team.hand.length)
      team.mulligan=true
      ctx.event('draw',base,team.hand.length,'重抽')
      break
  }
  if(!victory(s)) checkBeacon(ctx)
  return true
}

// The aiming overlay and the HP bars share one simulation. Compare final
// HP by identity, since a hit can move, heal, revive or replace its target.
export function previewImpact(state,a) {
  if(!['attack','skill','play'].includes(a?.type))return null
  const projected=JSON.parse(JSON.stringify(state))
  if(!applyAction(projected,a))return null
  const losses=[]
  const remaining=new Map(projected.pieces.map(p=>[p.id,p]))
  const struck=new Set(projected.events.filter(e=>e.type==='damage'||
    e.type==='shield'&&(e.text==='抵挡'||e.text==='主教庇护')).map(e=>e.piece))
  for(const target of state.pieces){
    if(!struck.has(target.id))continue
    const after=remaining.get(target.id)
    const hp=after?.hp??0
    losses.push({target,hp,damage:Math.max(0,target.hp-hp),
      shield:Math.max(0,target.shield-(after?.shield??0)),
      revived:!!((after?.revived&&!target.revived)||(after?.released&&!target.released))})
  }
  for(const [i,target] of state.tiles.entries()){
    if(!target.rock)continue
    const hp=projected.tiles[i].rock
    if(hp<target.rock)losses.push({target,hp,damage:target.rock-hp})
  }
  return {projected,losses}
}

export function preview(state,a) {
  const hit=a?.type==='attack'&&previewImpact(state,a)?.losses.find(({target})=>!dist(target,a))
  return {damage:hit?.damage??0}
}
