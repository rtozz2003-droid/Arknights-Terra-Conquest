import {LANDINGS,HEART,SEA} from '../raid.js'
import {dist,neighbors,tileAt} from './hex.js'
import {rotateTile,spawn} from './maps.js'
import {rand} from './economy.js'

const cell=({c,r})=>({c,r})

// Each berth represents two opposing positions. Keep the same income on
// both banks, and leave space for ships to move and deploy on turn one.
function eligiblePairs(s){
  const sites=[]
  const grade=t=>!t||t.rock||t.river||t.hazard||t.mine!==1||!t.stock?0:
    neighbors(s,t).filter(q=>!q.rock).length
  for(const t of s.tiles){
    if(t.void||t.mine!==1||s.cols-1-2*t.c<4)continue
    const opposite=tileAt(s,t.void==null?{c:s.cols-1-t.c,r:s.rows-1-t.r}:rotateTile(s,t))
    const exits=Math.min(grade(t),grade(opposite))
    if(exits)sites.push({pair:[cell(t),cell(opposite)],exits})
  }
  // Custom terrain may have narrowed some approaches. Prefer open berths
  // and relax the exit count only if there is no complete legal formation.
  for(let n=4;n>0;n--){
    const pairs=sites.filter(site=>site.exits>=n).map(site=>site.pair)
    if(s.mode==='1v1'&&pairs.length)return pairs
    if(pairs.some(a=>pairs.some(b=>separated(a,b))))return pairs
  }
  return []
}
function separated(a,b){
  return dist(a[0],b[0])>=3&&dist(a[1],b[1])>=3
}

// The map preview and the terrain editor share the exact opening filters.
// Mark possible berths without drawing a seed or revealing the actual roll.
export function candidateStarts(s){
  if(s.mode==='raid')return LANDINGS.map(cell)
  const pairs=eligiblePairs(s)
  if(!pairs.length){
    const homes=[0,1,2,3].map(id=>spawn(s,s.mode,id))
    const tiles=homes.flatMap(p=>[p,rotateTile(s,p)])
    return [...new Map(tiles.map(p=>[p.r*s.cols+p.c,p])).values()]
  }
  if(s.mode==='2v2')return pairs.filter(a=>pairs.some(b=>separated(a,b))).flat()
  return pairs.flat()
}

// Use an independent seed stream so deck changes cannot move the players,
// and choosing berths does not consume any of the game’s random draws.
export function rollStarts(s,previous){
  const rng={seed:Math.imul(s.seed,0x9e3779b1)>>>0}
  const choose=list=>list[Math.floor(rand(rng)*list.length)]
  const first=(list,match)=>{
    const fresh=previous?list.filter(p=>!match(p)):list
    return choose(fresh.length?fresh:list)
  }
  if(s.mode==='raid'){
    const free=LANDINGS.slice(),starts={[SEA]:cell(HEART)}
    for(let id=0;id<LANDINGS.length;id++){
      const t=id===0?first(free,p=>!dist(p,previous)):choose(free)
      starts[id]=cell(t)
      free.splice(free.indexOf(t),1)
    }
    return starts
  }
  const pairs=eligiblePairs(s)
  // Even an old custom map with every approach blocked can swap banks.
  if(!pairs.length){
    const turn=first([false,true],flip=>{
      const p=spawn(s,s.mode,0)
      return !dist(flip?rotateTile(s,p):p,previous)
    })
    return Object.fromEntries(s.seats.map(id=>{
      const p=spawn(s,s.mode,id)
      return [id,turn?rotateTile(s,p):p]
    }))
  }
  const duos=pairs.flatMap(a=>pairs.filter(b=>separated(a,b)).map(b=>[a,b]))
  const repeated=p=>p.some(t=>!dist(t,previous))
  const allies=s.mode==='2v2'?first(duos,([a])=>repeated(a)):null
  const lead=allies?allies[0]:first(pairs,repeated)
  let bank=choose([0,1])
  if(previous&&!dist(lead[bank],previous))bank=1-bank
  const starts={0:lead[bank],1:lead[1-bank]}
  if(s.mode==='1v1')return starts

  // Seat numbers still determine command and turn order. Only the tiles move.
  let enemy
  if(allies){
    starts[2]=allies[1][bank]
    enemy=choose([allies,[allies[1],allies[0]]])
  }else{
    // Match the solo ship's distance to the center with the closest rival
    // where possible, keeping the first classic supply drop contested.
    const center={c:s.cols>>1,r:s.rows>>1}
    const d=dist(center,starts[0])
    const fair=duos.filter(([a,b])=>Math.min(dist(center,a[1-bank]),dist(center,b[1-bank]))===d)
    enemy=choose(fair.length?fair:duos)
  }
  starts[1]=enemy[0][1-bank]
  starts[3]=enemy[1][1-bank]
  return starts
}

// Retain the opening camera orientation after movement, a save or a rejoin.
// Legacy matches were always started with side 0 on the west bank.
export function eastStart(s,seat){
  const start=s.starts?.[seat]
  return start?start.c>(s.cols>>1):seat%2===1
}
