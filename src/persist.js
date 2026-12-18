import {upgradeReserves} from './rules/maps.js'
import {upgradeRocks} from './rules/rocks.js'
import {strToU8,strFromU8,zlibSync,unzlibSync} from 'fflate'
import {FACTIONS as factions,SPECS} from './roster.js'
import {normalizeLoadout,restoreLoadout} from './loadout.js'
import {isToyHost,loadToy} from './toy-sdk.js'
const storageKey='originium_drift_v1'
export const standard=f=>normalizeLoadout(f)
const defaultData=()=>({
  version:1,time:0,save:null,prefs:{map:'classic',faction:'kazdel',enemy:'ursus',ally:'kazimierz',rival:'columbia',mode:'1v1',difficulty:'normal',maps:{},decks:Object.fromEntries(factions.map(f=>[f.id,standard(f)])),ui:1}
})
let cloudReady=false,saved=0,working=false
const valid=o=>o&&o.version===1&&o.prefs?.decks&&factions.some(f=>f.id===o.prefs.faction)&&(!o.save||Array.isArray(o.save.tiles))

// Local and cloud v1 saves can predate deployment rest or personal decks.
function restore(value) {
  value.prefs.ally ??= 'kazimierz'
  value.prefs.rival ??= 'columbia'
  for(const f of factions)value.prefs.decks[f.id]=normalizeLoadout(f,value.prefs.decks[f.id])
  const s=value.save
  if(!s) return value
  upgradeReserves(s)
  upgradeRocks(s)
  delete s.nextBeacon
  s.fields ||= []
  for(const p of s.pieces){
    const def=SPECS[p.spec]
    if(p.fort||!['unit','summon'].includes(def?.kind))continue
    p.hp=Math.min(p.hp,p.maxHp??def.hp)
    p.energy=Math.min(p.energy??0,def.maxEnergy)
    // Pre-energy saves recorded a prisoner's release only through hit count.
    if(['freed','liberate'].includes(def.passive?.code))p.unbound??=p.hits>=2||p.energy>=2
  }
  const legacyRest=s.teams.some(team=>team.lastBuildRound==null)
  for(const [id,team] of s.teams.entries()) {
    if(!team.hive)restoreLoadout(team)
    // Old cooldowns advanced at the first seat of the team, not globally.
    const lastTurn=s.round-(s.turn<id?1:0)
    team.lastBuildRound ??= team.buildCooldown?Math.max(0,lastTurn+team.buildCooldown-10):0
    delete team.buildCooldown
  }
  // Resume the cards, resources and cooldown that were visible before the
  // split. Each seat owns its copy from here on, even in a mid-round save.
  if(s.mode==='2v2'&&s.teams.length===2)s.teams.push(...structuredClone(s.teams))
  if(!legacyRest)return value
  // Piece IDs are assigned monotonically. Never infer beyond a missing ID:
  // a casualty could have been a recruit, and the next soldier a veteran.
  let remaining=s.deployed
  for(let id=s.nextId-1;remaining>0 && id>0;id--) {
    const p=s.pieces.find(q=>q.id===id)
    if(!p) break
    if(p.seat===s.turn && SPECS[p.spec]?.kind==='unit') {
      p.bornRound=s.round
      p.moved=p.acted=p.usedSkill=true
      remaining--
    }
  }
  return value
}
export const data=(()=>{
  if(typeof window==='undefined')return defaultData()
  try{const value=JSON.parse(localStorage.getItem(storageKey));if(valid(value))return restore(value)}catch{}
  return defaultData()
})()
export function store(){
  data.time=Date.now()
  try{localStorage.setItem(storageKey,JSON.stringify(data));return true}catch{return false}
}
export function pack(value){
  const blob=btoa(Array.from(zlibSync(strToU8(JSON.stringify(value))),c=>String.fromCharCode(c)).join(''))
  const segments=blob.match(/.{1,1000}/g)
  if(segments.length>126)throw Error('存档过大')
  return Object.fromEntries([['drift_size',String(segments.length)],...segments.map((s,i)=>['drift_'+i,s])])
}
export function unpack(obj){
  const n=Number(obj?.drift_size)||0
  if(n<1||n>126)return
  const str=Array.from({length:n},(_,i)=>obj['drift_'+i]).join('')
  const value=JSON.parse(strFromU8(unzlibSync(Uint8Array.from(atob(str),x=>x.charCodeAt(0)))))
  if(valid(value))return restore(value)
}
export async function flush(){
  if(import.meta.soloBuild||import.meta.xmetaBuild||!cloudReady||saved>=data.time||working)return
  const stamp=data.time
  working=true
  try{await window.toy.setCloudStorage(pack(data));saved=stamp}catch{}finally{working=false}
}
export async function syncCloud(canReplace,restored){
  if(import.meta.soloBuild||import.meta.xmetaBuild)return
  if(!window.toy&&isToyHost(location.hostname))await loadToy()
  if(!window.toy?.getCloudStorage)return
  try{
    const remote=unpack(await window.toy.getCloudStorage())
    if(remote&&remote.time>data.time){
      if(!canReplace())return
      Object.assign(data,remote)
      try{localStorage.setItem(storageKey,JSON.stringify(data))}catch{}
      saved=data.time
      restored()
    }
    cloudReady=true
    window.toy.onPageClose?.(flush)
  }catch{}
}
