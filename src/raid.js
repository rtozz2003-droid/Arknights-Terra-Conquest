import {FACTIONS,SPECS} from './roster.js'
import {REEF_ROCK_HP} from './rules/rocks.js'

export const RAID_MAP={id:'shoal',name:'溟痕环礁',cols:15,rows:11,
  desc:'四支舰队从环礁外围登陆。摧毁三座盐风主教分基地，解除庇护，击败伊莎玛拉。'}
export const COALITION=FACTIONS.filter(f=>f.id!=='seaborn')
export const SEA=4
export const BROOD=FACTIONS.find(f=>f.id==='seaborn').units
export const LANDINGS=[{c:1,r:1},{c:13,r:1},{c:1,r:9},{c:13,r:9}]
export const NESTS=[{c:7,r:2},{c:5,r:7},{c:9,r:7}]
export const HEART={c:7,r:5}
export const LEVELS=[
  {level:1,name:'浅滩',income:30,limit:8,wave:2,bishop:270,heart:400,attack:36},
  {level:2,name:'涨潮',income:60,limit:12,wave:3,bishop:330,heart:520,attack:40},
  {level:3,name:'深潜',income:76,limit:16,wave:4,bishop:380,heart:610,attack:44},
  {level:4,name:'灭顶',income:420,limit:24,wave:6,bishop:680,heart:1100,attack:64}
]
export const tier=n=>LEVELS.find(d=>d.level===Number(n))||LEVELS[1]
export const bishops=s=>s.pieces.filter(p=>p.fort==='bishop'&&p.hp>0)
export const protectedHeart=(s,p)=>p?.fort==='heart'&&s.pieces.some(q=>q.fort==='bishop'&&q.hp>0)

// Keep the original art and abilities. Only the fixed strongholds get these
// stats, even when a mobile copy of the bishop is deployed beside its nest.
const forts=LEVELS.map(d=>({
  bishop:{...SPECS.seaborn_12,role:'盐风主教 · 分基地',kind:'base',cost:0,
    hp:d.bishop,atk:d.attack,move:0},
  heart:{...SPECS.seaborn_base,role:'伊莎玛拉 · 主基地',
    hp:d.heart,atk:d.attack,range:3,move:0}
}))
export const fortSpec=p=>forts[p.level-1][p.fort]

// Reserve chosen seats first so an AI filling a vacancy will never take a
// faction already claimed by a human further down the list.
export function coalitionSeats(teams=[]) {
  const available=new Set(COALITION.map(f=>f.id))
  const seats=LANDINGS.map((_,i)=>available.delete(teams[i]?.faction)?teams[i]:null)
  const spare=available.values()
  return seats.map(t=>t??{faction:spare.next().value})
}
export function hiveTeam(){
  return {faction:'seaborn',hive:true,gold:0,hand:[],deck:[],discard:[],cards:[],buildings:[],
    lastBuildRound:0,stats:{income:0,kills:0,beacons:0}}
}

// The central basin is broken by reefs. Elevated lateral ridges and exposed
// forward mines offer a choice of staging areas for each landing party.
const reef=[
  '___^^...','^1..#..~','^.2^.~~.','..#.3~..','_~..~~.~','__~~.~..',
  '_~#..~.~','...3~..~','^...^~..','^12#..~~','__^^..._'
]
export function raidTiles(stock){
  const {cols,rows}=RAID_MAP
  return Array.from({length:cols*rows},(_,i)=>{
    const c=i%cols,r=Math.floor(i/cols),ch=reef[r][Math.min(c,cols-1-c)]
    const mine=Number(ch)||0
    return {c,r,void:ch==='_',high:ch==='^'||ch==='2'||ch==='1',river:ch==='~',
      mine,stock:stock[mine],rock:ch==='#'?REEF_ROCK_HP:0,hazard:false}
  })
}
