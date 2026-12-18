import {FACTIONS,recommendedCards} from './roster.js'
import {BUILDINGS} from './rules/structures.js'

export const DECK_SIZE=24
export const MAX_COPIES=3
export const BUILDING_SLOTS=3
const defaults=['turret','factory','mine']
const buildingPool=Object.keys(BUILDINGS)

// Each occurrence represents a physical copy. Keep the order chosen by the
// player, including interleaved duplicates, until the opening shuffle.
function take(ids,pool,size,limit){
  const result=[], counts=new Map()
  for(const id of ids){
    const n=counts.get(id)||0
    if(n>=limit||!pool.includes(id))continue
    result.push(id)
    counts.set(id,n+1)
    if(result.length===size)break
  }
  return result
}

export function isCompleteLoadout(f,selection){
  const {cards,buildings}=selection||{}
  return selection?.faction===f.id &&
    Array.isArray(cards)&&cards.length===DECK_SIZE &&
    Array.isArray(buildings)&&buildings.length===BUILDING_SLOTS &&
    take(cards,[...f.units,...f.spells],DECK_SIZE,MAX_COPIES).length===DECK_SIZE &&
    take(buildings,buildingPool,BUILDING_SLOTS,1).length===BUILDING_SLOTS
}

// A legacy selection listed eight different types. Preserve those exact
// choices by supplying the third copy of each spell as well as each unit.
export function normalizeLoadout(f,selection){
  const list=Array.isArray(selection?.cards)?selection.cards:[]
  const buildings=Array.isArray(selection?.buildings)?selection.buildings:[]
  const legacy=list.length===8&&new Set(list).size===8
  const cards=legacy?list.flatMap(id=>Array(MAX_COPIES).fill(id)):list
  return {
    faction:f.id,
    cards:take([...cards,...recommendedCards(f)],[...f.units,...f.spells],DECK_SIZE,MAX_COPIES),
    buildings:take([...buildings,...defaults],buildingPool,BUILDING_SLOTS,1)
  }
}

// The top of the draw pile is its last element. Add missing copies to the
// bottom without changing the next draw, current hand or discard sequence.
export function restoreLoadout(team){
  if(!team.deck||(team.cards?.length===DECK_SIZE&&team.buildings?.length===BUILDING_SLOTS))return
  const f=FACTIONS.find(f=>f.id===team.faction)
  if(!f)return
  const loadout=normalizeLoadout(f,team)
  const missing=loadout.cards.slice()
  for(const id of [...team.hand,...team.deck,...team.discard]){
    const i=missing.indexOf(id)
    if(i>=0)missing.splice(i,1)
  }
  team.deck.unshift(...missing)
  Object.assign(team,loadout)
}
