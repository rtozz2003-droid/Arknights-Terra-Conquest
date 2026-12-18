import {RAID_MAP,raidTiles,LANDINGS,HEART} from '../raid.js'
import { dist,step,tileAt } from './hex.js'
import {ROCK_HP} from './rocks.js'

export const MAPS = [
  {id:'classic',name:'中央河道',cols:11,rows:9,desc:'破岩直取河心信标，或沿两翼浅滩争夺三级矿。无环境伤害。'},
  {id:'volcano',name:'熔火裂谷',cols:9,rows:7,desc:'富矿压在地火带上。地火每四轮喷发，提前一轮预警，区内部队与设施受到 30 点伤害。'},
  {id:'polar',name:'霜寒隘口',cols:13,rows:9,desc:'双矿夹在寒谷中，可绕过冰带占领侧翼。冷区每轮累积寒冷，满三层受到 26 点伤害并冻结一轮。离区逐层消退。'},
  {id:'storm',name:'风暴遗迹',cols:11,rows:11,desc:'岩墙分隔风道。每四轮迎来定向风暴，风道内受到 34 点伤害，可躲在来风方向的岩石后。'},
  {id:'abyss',name:'虚空深渊',cols:9,rows:11,desc:'从两岸高台包抄，或冒险横穿深渊。变异区增伤 30%，每轮流失 6% 最大生命，至少流失 6 点。'},
  {id:'thunder',name:'雷暴高原',cols:15,rows:9,desc:'长岭间分兵争矿。每四轮打击感电区内最密集的落点。预告后下一轮，半径两格内受到 42 点伤害。'}
]

// Resolve the setup choice exactly once, before looking up terrain edits.
export function resolveMap(id,seed){
  if(id==='random')return MAPS[seed==null?Math.floor(Math.random()*MAPS.length):(seed>>>0)%MAPS.length]
  return MAPS.find(m=>m.id===id)||MAPS[0]
}

export const YIELD = [0,14,20,30]
export const MINE_ROUNDS=8
export const STOCK=YIELD.map(n=>n*MINE_ROUNDS)

export function upgradeReserves(s){
  if(s.mineRounds!=null)return
  const prior=[0,64,128,200]
  for(const t of s.tiles)if(t.mine){
    const reserve=t.temporary?.kind==='freeze'?t.temporary.before:t
    if(reserve.stock>0)reserve.stock=Math.min(STOCK[t.mine],Math.round(STOCK[t.mine]*reserve.stock/prior[t.mine]))
  }
  s.mineRounds=MINE_ROUNDS
}

// Fixed reserve berths for terrain generation and editor protection. Actual
// deployments are chosen once, after the complete map has been built.
export function spawn(map,mode,seat) {
  if(mode==='raid')return LANDINGS[seat]||HEART
  const c = seat%2 ? map.cols-2 : 1
  const multi = mode==='2v2' || (mode==='1v2' && seat%2)
  const low = Math.floor(map.rows/4)
  const r = multi ? seat<2 ? low : map.rows-1-low : map.rows>>1
  return {c,r}
}

// Odd-q columns are shifted down by half a cell. The board turns around
// the line through the two opposing docks, rather than the array's midpoint.
export function rotateTile({cols,rows},{c,r}) {
  return {c:cols-1-c,r:rows-1-r+(c%2===0?1:0)}
}

// West bank rows, northern half of the central column and ore deposits
// [column, row, tier]. Complete the other half with one physical half-turn.
// _ sea, . plain, ^ ridge, ~ water, # breakable rock. ! + * are hazardous
// variants of plain, ridge and water respectively.
const layouts={
  classic:{
    west:['___^_','__^^~','^.#.~','^^..~','..^#.','...^~','..#^~','_^..#','__^.^'],
    seam:'~~~~.',veins:[[3,3,1],[3,2,2],[3,6,2],[5,2,3]]
  },
  volcano:{
    west:['____','_.^.','..^#','_.^!','^.^!','..!#','__^^'],
    seam:'_~!*',veins:[[2,2,1],[3,1,2],[4,2,3]]
  },
  polar:{
    west:['___^__','__^.~_','..^..~','^^.#~*','_.^..!','..#^!!','^..~#!','_^.^..','___^.~'],
    seam:'__~!*',veins:[[2,4,1],[3,2,2],[3,6,2],[6,4,3]]
  },
  storm:{
    west:['___._','__^#.','...^!','^.#!.','^^!.+','...^!','_.#!!','_.^#^','^..^.','__^!#','_____'],
    seam:'_.!!!!',veins:[[2,5,1],[3,2,2],[3,8,2],[4,4,3]]
  },
  abyss:{
    west:['___~','__^.','^..^','^^#!','_.+!','_.^!','..#!','^^!~','..^.','__..','___~'],
    seam:'_~~~!!',veins:[[2,2,1],[2,4,2],[2,8,2],[4,3,3]]
  },
  thunder:{
    west:['___^___','__^..^.','_.^#!!^','^..^#.!','..^^!#.','_.^!!.!','^..#^.^','_^..#~^','___^^^_'],
    seam:'_.!!+',veins:[[2,3,1],[3,5,2],[4,2,2],[7,2,3]]
  }
}

function terrain(map,c,r) {
  const mid=map.cols>>1
  if(!r&&!(c%2))return '_'
  const {west,seam}=layouts[map.id]
  const src=c>mid||(c===mid&&r>(map.rows>>1))?rotateTile(map,{c,r}):{c,r}
  return src.c===mid?seam[src.r]:west[src.r][src.c]
}

// The first editor stored only changed cells, relative to the rectangular
// boards. Reconstruct their original base layer to keep old edge edits and
// unchanged terrain intact. A reset switches to the new silhouette.
const oldRocks = {
  classic:[[2,2],[4,1]],
  volcano:[[2,1],[3,2]],
  polar:[[2,2],[4,1],[5,3],[6,0]],
  storm:[[1,3],[2,1],[2,4],[3,3],[4,2],[4,5],[5,1]],
  abyss:[[2,1],[2,4],[3,3],[1,0]],
  thunder:[[2,1],[3,3],[5,2],[6,0],[7,3]]
}
function oldDanger(map,dx,dy) {
  switch(map) {
    case 'volcano': return dx<=1 && dy<=2 || dx===2 && !dy
    case 'polar': return dx<=1 || dx<=2 && dy===2
    case 'storm': return dx===0 || dy===0
    case 'abyss': return dx<=1 || dx===2 && dy===2
    case 'thunder': return dx>=1 && dx<=3 && dy<=3
    default: return false
  }
}

function legacyCell(map,mode,spawns,c,r){
  const {id,cols,rows}=map,mid=cols>>1,center=rows>>1
  const dx=Math.abs(mid-c),dy=Math.abs(center-r),x=mid-dx,y=center-dy
  const high=dx>1,river=!high&&!['abyss','thunder','storm'].includes(id)
  let mine=spawns.some(p=>p.r===r)&&(x===1||x===Math.min(3,mid-2))?1:0
  const relay=mode!=='1v1'&&(id==='classic'||id==='storm')||id==='volcano'?1:id==='storm'?3:2
  if(dx===2&&dy===relay&&!mine)mine=2
  if(!dx&&(dy===2||id==='polar'&&!dy))mine=3
  const rock=!mine&&oldRocks[id].some(([a,b])=>x===a&&y===b)?ROCK_HP:0
  return {c,r,high,river,mine,rock,hazard:oldDanger(id,dx,dy)}
}

export function makeTiles(mapId,mode='1v1',edited) {
  if(mapId===RAID_MAP.id||mode==='raid')return raidTiles(STOCK)
  const map=MAPS.find(m=>m.id===mapId)||MAPS[0]
  const {cols,rows,id}=map
  const spawns=[0,1,2,3].map(seat=>spawn(map,mode,seat))
  const changes=Array.isArray(edited)?edited.filter(Boolean):[]
  const legacy=changes.length>0&&changes.every(t=>t.void==null&&t.stock!=null&&t.rock!=null&&t.high!=null&&t.river!=null&&t.hazard!=null)
  const input=new Map(changes.map(t=>[t.c+','+t.r,t]))
  const index=({c,r})=>r*cols+c
  const tiles=Array.from({length:cols*rows},(_,i)=>{
    const c=i%cols,r=Math.floor(i/cols)
    if(legacy)return legacyCell(map,mode,spawns,c,r)
    const code=terrain(map,c,r)
    return {c,r,void:code==='_',high:'^+'.includes(code),river:'~*'.includes(code),
      hazard:'!+*'.includes(code),mine:0,rock:code==='#'?ROCK_HP:0}
  })
  const homes=new Set()
  if(!legacy){
    for(const [c,r,tier] of layouts[id].veins) {
      for(const pos of [{c,r},rotateTile(map,{c,r})])tiles[index(pos)].mine=tier
    }
    // In 1v2 a vacant berth retains its ore even on the solo bank.
    for(const p of spawns)for(const pos of [p,rotateTile(map,p)]){
      homes.add(index(pos))
      Object.assign(tiles[index(pos)],{mine:1,rock:0,high:false,river:false,hazard:false})
    }
  }
  for(const t of tiles){
    const e=input.get(t.c+','+t.r)
    if(e&&!t.void&&!homes.has(index(t))){
      for(const flag of ['high','river','hazard'])if(typeof e[flag]==='boolean')t[flag]=e[flag]
      if([0,1,2,3].includes(e.mine))t.mine=e.mine
      if(e.rock!=null)t.rock=e.rock?ROCK_HP:0
      if(t.river)t.high=false
      if(t.mine||spawns.some(p=>p.r===t.r&&p.c===t.c))t.rock=0
    }
    t.stock=STOCK[t.mine]
  }
  return tiles
}

const wind = ['北','东北','东南','南','西南','西北']
const stormDir = state => (Math.floor(state.round/4)+2)%6

// Save the thunder target once the warning appears. Evacuating the marked
// cells must not make the telegraph chase the player's units.
export function forecast(state) {
  state.strike = null
  if(state.map!=='thunder' || state.round%4!==3) return
  let max = -1
  for(const t of state.tiles) if(!t.void&&t.hazard) {
    const count = state.pieces.filter(p=>dist(p,t)<=2).length
    if(count>max) {
      state.strike = {c:t.c,r:t.r}
      max=count
    }
  }
}

export function hazardInfo(state) {
  const {map,round,strike} = state
  let tiles = state.tiles.filter(t=>!t.void&&t.hazard)
  if(map===RAID_MAP.id)return {warning:false,text:'环礁 · 矿脉永久',tiles:[]}
  if(map==='classic') return {warning:false,text:'无环境危害',tiles:[]}
  if(map==='polar') return {warning:false,text:'极寒 · 三层冻结',tiles}
  if(map==='abyss') return {warning:false,text:'变异 · 增伤 30% / 失血 6%',tiles}
  const warning = round%4===3
  const name = map==='volcano'?'地火':map==='storm'?wind[stormDir(state)]+'风':'落雷'
  if(warning && map==='storm') tiles=tiles.filter(t=>!step(state,t,stormDir(state))?.rock)
  if(warning && map==='thunder') tiles=strike?state.tiles.filter(t=>!t.void&&dist(t,strike)<=2):[]
  const text = name+(warning?'预警 · 下轮爆发':' · '+(4-round%4)+' 轮后爆发')
  return {warning,text,tiles}
}

// Resolve a full cycle once, after the last seat, before anyone can act again.
export function applyWeather(ctx) {
  const s = ctx.state
  const {tiles,warning} = hazardInfo(s)
  if(!warning && !['abyss','polar'].includes(s.map)) return
  const affected = new Set(tiles)
  for(const p of [...s.pieces]) {
    if(p.hp<=0 || ctx.spec(p).kind==='base') continue
    const inside = affected.has(tileAt(s,p))
    if(s.map==='polar') {
      p.cold = inside ? (p.cold||0)+1 : Math.max(0,(p.cold||0)-1)
      if(p.cold<3) continue
      p.cold=0
      ctx.stun(p)
    } else if(!inside) continue
    const amount = s.map==='abyss'?Math.max(6,Math.round(ctx.spec(p).hp*.06)):
      ({volcano:30,polar:26,storm:34,thunder:42})[s.map]
    ctx.event('hazard',p,amount,MAPS.find(m=>m.id===s.map).name)
    ctx.damage(null,p,amount,'hazard')
  }
}
