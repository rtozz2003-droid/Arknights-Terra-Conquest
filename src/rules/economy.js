import {fortSpec,SEA,tier} from '../raid.js'
import { FACTIONS, SPECS } from '../roster.js'
import { normalizeLoadout } from '../loadout.js'
import { dist, tileAt } from './hex.js'
import { YIELD } from './maps.js'
import { BUILDINGS } from './structures.js'
import { owner, playerId } from './players.js'

export function spec(p) {
  if(p.fort)return fortSpec(p)
  return SPECS[p.spec] ?? BUILDINGS[p.spec]
}

export function rand(s) {
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0
  return s.seed/4294967296
}

function shuffle(s,cards) {
  for(let i=cards.length-1;i>0;i--) {
    const j=Math.floor(rand(s)*(i+1))
    ;[cards[i],cards[j]]=[cards[j],cards[i]]
  }
  return cards
}

export function makeTeam(s,i,loadout,gold=90+i*25) {
  const f=FACTIONS.find(f=>f.id===loadout?.faction) ?? FACTIONS[i]
  const {cards,buildings}=normalizeLoadout(f,loadout)
  const deck=cards.slice()
  const team={faction:f.id,gold,cards,buildings,hand:[],deck,discard:[],lastBuildRound:0,
    mulligan:false,played:false,stats:{income:gold,kills:0,beacons:0}}
  // Keep an auto-selected bot's actual plan across saves and mid-turn reloads.
  if(loadout?.plan)team.plan=loadout.plan
  opening(s,team,4)
  return team
}

export function opening(s,team,count) {
  team.deck.push(...team.hand.splice(0))
  shuffle(s,team.deck)
  const targeted=team.deck.findIndex(id=>SPECS[id].kind==='spell' && SPECS[id].skill.target!=='self')
  if(targeted>=0) team.hand.push(...team.deck.splice(targeted,1))
  while(team.hand.length<count && team.deck.length) team.hand.push(team.deck.pop())
}

export function draw(s,seat,count=1) {
  const team=s.teams[playerId(s,seat)]
  // Both skill and attack previews may trigger a remote player's passive.
  // Their hand and balance only exist in the authoritative simulation.
  if(!team.hand) return 0
  let n=0
  while(team.hand.length<6 && n<count) {
    if(!team.deck.length) team.deck=shuffle(s,team.discard.splice(0))
    if(!team.deck.length) break
    team.hand.push(team.deck.pop())
    n++
  }
  return n
}

export function earn(team,amount) {
  if(team.gold!=null) team.gold+=amount
  team.stats.income+=amount
}

// Prediction never consumes reserves. The actual transaction runs just once
// per commander and round, using only that commander's own mines and bases.
function collect(s,seat,ctx) {
  const player=s.teams[playerId(s,seat)]
  if(s.mode==='raid'&&seat===SEA){
    const grant=tier(s.difficulty).income
    if(ctx)earn(player,grant)
    return grant
  }
  // Keep the original 12 income for the two opponents combined. Once a
  // ship falls the surviving commander receives the full allowance.
  let gain=12
  if(s.mode==='1v2'&&s.teams.length===3&&seat%2){
    const ships=s.pieces.filter(p=>p.team===1&&spec(p).kind==='base')
    gain=ships.some(p=>p.seat===seat)?12/ships.length:0
  }
  for(const p of s.pieces) {
    if(owner(s,p)!==player || (spec(p).kind!=='base' && p.spec!=='mine')) continue
    if(p.spec==='mine' && (p.status.stun || (!p.status.upkeep&&p.hp<=Math.round(spec(p).hp*.15)))) continue
    const t=tileAt(s,p)
    if(!t?.stock) continue
    const n=Math.min(t.stock,YIELD[t.mine]*(p.spec==='mine'? 0.5 : 1))
    gain+=n
    if(ctx) {
      if(s.mode!=='raid')t.stock-=n
      ctx.event('mine',t,n,t.stock?'源石':'矿已枯竭')
    }
  }
  if(ctx) earn(player,gain)
  return gain
}
export function income(s,seat){return collect(s,seat,null)}
export function payDay(ctx,seat){return collect(ctx.state,seat,ctx)}

export const FIRST_BEACON_ROUND=5

// One objective at a time. Forecast the landing two rounds in advance, even
// when the previous delivery was made by the last seat in a four-player game.
export function schedule(ctx) {
  const s=ctx.state
  if(s.beacon) return
  const due=s.beaconDue??s.round+2
  if(due-s.round>2) return
  const bases=s.pieces.filter(p=>spec(p).kind==='base')
  let candidates=[], best=Infinity
  for(const tile of s.tiles) {
    if(tile.void||!ctx.empty(tile)) continue
    const d=[Infinity,Infinity]
    for(const p of bases) d[p.team]=Math.min(d[p.team],dist(tile,p))
    if(Math.min(...d)<2 || !Number.isFinite(d[0]+d[1])) continue
    const diff=Math.abs(d[0]-d[1])
    if(diff<best) {best=diff; candidates=[]}
    if(diff===best) candidates.push(tile)
  }
  // A crowded board may have no free landing spot. Keep the original due
  // round while retrying, instead of adding two more rounds on each retry.
  if(!candidates.length) return
  const center=due===FIRST_BEACON_ROUND && s.round===due-2 && s.map==='classic' && candidates.find(t=>t.c===5 && t.r===4)
  const {c,r}=center || candidates[Math.floor(ctx.rand()*candidates.length)]
  const round=Math.max(due,s.round)
  s.beacon={c,r,round,carrier:null}
  s.beaconDue=null
  if(round>s.round)ctx.event('beacon',s.beacon,round-s.round,'至纯源石预告')
}

export function advanceBeacon(ctx) {
  const s=ctx.state
  if(!s.beacon) schedule(ctx)
  if(s.beacon?.round===s.round) ctx.event('beacon',s.beacon,0,'补给已空投')
  checkBeacon(ctx)
}

// Resolve pickup, death drop and allied delivery from the current positions.
export function checkBeacon(ctx) {
  const s=ctx.state, b=s.beacon
  if(!b || s.round<b.round) return
  const bases=s.pieces.filter(p=>!p.fort && p.hp>0 && spec(p).kind==='base')
  let carrier=s.pieces.find(p=>p.id===b.carrier && p.hp>0)
  let recipient
  if(!carrier) {
    b.carrier=null
    recipient=bases.find(p=>dist(b,p)<=1)
    const p=ctx.at(b)
    if(!recipient && p && (s.mode!=='raid'||p.team===0) && p.hp>0 && ['unit','summon'].includes(spec(p).kind)) {
      carrier=p
      b.carrier=p.id
      ctx.event('beacon',p,0,'携带信标')
      ctx.log(spec(p).name+'拾取了信标')
    }
  }
  if(carrier) {
    b.c=carrier.c
    b.r=carrier.r
    recipient=bases.find(p=>p.team===carrier.team && dist(p,carrier)<=1)
  }
  if(recipient) {
    const team=owner(s,recipient)
    team.stats.beacons++
    earn(team,50)
    const n=ctx.draw(recipient.seat,1)
    ctx.event('beacon',recipient,50,'信标交付')
    s.beacon=null
    s.beaconDue=s.round+3
    ctx.log(spec(recipient).name+'接收至纯源石，获得 50 源石'+(n?'和 1 张牌':'（手牌已满）')+'，第 '+s.beaconDue+' 回合再次空投')
  }
}
