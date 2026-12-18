import {FACTIONS,SPECS} from './roster.js'
import {coalitionSeats,COALITION} from './raid.js'

export const PLANS={auto:'电脑自选',balanced:'均衡',rush:'快攻',siege:'攻坚'}

// Six regulars, the main leader and two tactics by stable roster slot.
// The second leader is filled in from the roster. Each plan totals 24.
const copies={
  balanced:[3,3,3,3,2,2, 2,2, 2,2],
  rush:    [3,3,3,3,3,2, 3,0, 2,2],
  siege:   [3,3,3,2,2,2, 3,2, 2,2]
}
const formations={
  balanced:{
    buildings:['mine','turret','charger'],
    kazdel:   [1,2,8,3,10,6,14, 3,8],
    ursus:    [1,2,3,7,8,11,15, 5,6],
    kazimierz:[1,2,3,4,10,13,14,1,4],
    columbia: [7,2,3,11,13,10,14, 1,6],
    seaborn:  [1,2,3,4,7,13,12, 1,4]
  },
  rush:{
    buildings:['factory','roller','charger'],
    kazdel:   [1,2,3,8,10, 5,14, 5,8],
    ursus:    [1,2,3,7,10,14,12, 3,6],
    kazimierz:[1,2,3,7,11,10,15, 1,3],
    columbia: [7,2,3,11,13,8,15, 2,5],
    seaborn:  [1,2,3,7,8,  5,15, 1,4]
  },
  siege:{
    buildings:['charger','mortar','jammer'],
    kazdel:   [1,2,3,5,8,11,15, 3,7],
    ursus:    [1,2,7,3,8, 6,12, 4,5],
    kazimierz:[1,2,3,4,7,13,15, 1,6],
    columbia: [7,3,11,5,9,10,14, 4,6],
    seaborn:  [1,2,3,11,13,14,12, 1,3]
  }
}

export function aiLoadout(faction,plan,random=Math.random){
  const pick=list=>list[Math.floor(random()*list.length)]
  const f=FACTIONS.find(item=>item.id===faction)??pick(FACTIONS)
  if(typeof plan!=='string'||!Object.prototype.hasOwnProperty.call(formations,plan))plan=pick(Object.keys(formations))
  const row=formations[plan],slots=row[f.id]
  const ids=slots.slice(0,7).map(n=>f.units[n-1])
  ids.push(f.units.find(id=>SPECS[id].leader&&id!==ids[6]),...slots.slice(7).map(n=>f.spells[n-1]))
  const cards=ids.flatMap((id,i)=>Array(copies[plan][i]).fill(id))
  return {faction:f.id,cards,buildings:row.buildings.slice(),plan}
}

export function soloChoices(p){
  const roles=p.mode==='2v2'?['enemy','ally','rival']:p.mode==='1v2'?['enemy','rival']:['enemy']
  return roles.map(role=>({faction:p[role],plan:p.plans?.[role]??'auto'}))
}

// Only the human seat receives a saved deck. Keep the choices separately
// so a restart can roll random factions and computer-selected plans again.
export function soloTeams(human,choices,random=Math.random){
  return [human,...choices.map(({faction,plan})=>aiLoadout(faction,plan,random))]
}

export function replayChoices(game){
  if(game.botChoices)return game.botChoices
  // Old local matches used copies of the player's customized cards. Keep
  // their factions on restart, but switch to the computer's own cards.
  const opponents=game.mode==='raid'?game.teams.slice(1,4):game.teams.slice(1)
  if(game.mode==='1v2'&&opponents.length===1)opponents.push(opponents[0])
  return opponents.map(({faction})=>({faction,plan:'auto'}))
}

// The host may arrange the three spare seats. Human guests always take
// precedence, including when their faction was assigned to another seat.
export function raidChoices(faction,saved){
  return coalitionSeats([{faction},...COALITION.slice(1).map((_,i)=>saved?.[i])])
    .slice(1).map(({faction},i)=>{
      const plan=saved?.[i]?.plan
      return {faction,plan:Object.keys(PLANS).includes(plan)?plan:'auto'}
    })
}

export function raidTeams(humans,choices,random=Math.random){
  const claimed=new Set(humans.map(t=>t?.faction))
  const preferred=COALITION.map((_,i)=>{
    const bot=choices?.[i-1]
    return humans[i]??(bot&&!claimed.has(bot.faction)?bot:null)
  })
  return coalitionSeats(preferred).map((t,i)=>humans[i]??aiLoadout(t.faction,choices?.[i-1]?.plan,random))
}
