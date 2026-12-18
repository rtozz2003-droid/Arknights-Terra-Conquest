import {SPECS} from '../roster.js'
import {NERVE_LIMIT} from '../rules/nerve.js'
import {spec,income} from '../rules/economy.js'
import {attackPower,attackRange,findAt,context,legalMoves} from '../rules/combat.js'
import {dist,inRange} from '../rules/hex.js'
import {beforeDamage,chainTargets} from '../skills.js'

const troop=p=>spec(p).kind==='unit'
const ship=p=>spec(p).kind==='base'
const reaches=(s,q,t)=>!q.status.stun&&inRange(s,q,t,attackRange(q))

// Only public positions, our hand and our income. Re-evaluate after every
// command: a delivery, deployment or casualty may change the budget.
export function budget(view) {
  const {s,team,allies,enemy,base}=view
  const hand=team.hand.map(id=>SPECS[id])
  const units=allies.filter(q=>q.seat===s.turn&&troop(q))
  const ready=hand.filter(c=>c.kind==='unit'&&c.cost<=team.gold)
  const leader=hand.find(c=>c.leader)
  const plan=team.plan||'balanced'
  const rush=plan==='rush',siege=plan==='siege'
  const danger=base?enemy.filter(q=>reaches(s,q,base)):[]
  const urgent=base&&(danger.reduce((n,q)=>n+attackPower(q),0)>=Math.min(48,(base.hp+base.shield)*.34)||
    (danger.length>0&&!units.length))
  const gain=base?income(s,s.turn):0
  const eta=balance=>leader?Math.ceil(Math.max(0,leader.cost-balance)/Math.max(1,gain)):Infinity
  const wait=eta(team.gold)
  const covered=units.length>0||(!urgent&&wait===1&&s.round>1&&enemy.every(q=>!base||dist(q,base)>3))
  const horizon=siege?3:rush?1:2
  const saving=!!(leader&&((wait===0)||(covered&&!urgent&&wait<=horizon)))
  const first=units.length===0||(!siege&&units.length===1&&!saving)
  const reserve=saving?leader.cost-wait*gain:0
  const reroll=!ready.length||(!leader&&ready.length===1&&hand.length>=3&&ready[0].cost>team.gold*.6)
  // With a full line, an extra card is less valuable than retaining deployment
  // funds. An unaffordable hand should not be emptied by repeated paid draws.
  const stranded=!units.length&&!hand.some(c=>c.kind==='unit'&&c.cost<=team.gold+gain)
  const draw=!saving&&s.deployed<2&&units.length<7&&(
    !hand.length||(team.gold>=48&&!hand.some(c=>c.kind==='unit'))||
    (stranded&&team.gold>=50&&hand.length<4)||
    (!leader&&team.gold>=72&&hand.length<=3)||(team.gold>=150&&hand.length<5))
  return {units,ready,leader,rush,siege,first,reserve,urgent,draw,reroll,wait,eta}
}

// Match pieces to the board before deciding which affordable pair to field.
function synergy({s,base,enemy,allies,funds,team},card) {
  const trait=card.passive?.code
  const escort=funds.units.some(p=>spec(p).leader)
  switch(trait){
    case 'signal':return escort?8:0
    case 'mimic':case 'bloodArmor':return allies.some(q=>q.seat===s.turn&&q.spec===card.faction+'_spawn')?12:0
    case 'mist':return enemy.some(q=>q.status.dread)||funds.siege?10:0
    case 'crusher':return enemy.some(q=>q.shield>=20)?12:0
    case 'round':return s.deployed?14:funds.ready.some(q=>q!==card&&q.cost+card.cost<=team.gold)?-4:0
    case 'brother':case 'sister':return funds.units.some(q=>spec(q).passive?.code===(trait==='brother'?'sister':'brother'))?18:0
    case 'charge':case 'many':case 'jump':case 'leech':
      return enemy.some(q=>enemy.some(r=>q!==r&&dist(q,r)<=1))?9:0
    case 'warden':return Math.min(10,allies.filter(q=>q.energy<spec(q).maxEnergy).length*4)
    case 'devour':return base?.remains?15:0
    case 'nerve':case 'tail':case 'pulse':return enemy.some(q=>q.status.nerve)?8:0
    default:return 0
  }
}

// Value the best pair a commander can actually afford in this turn. A cheap
// screen is useful if it gets a leader out a whole turn earlier.
export function unitPriority(view,card) {
  const {s,team,funds}=view
  const {reserve,ready,leader,urgent,wait,eta,rush,siege,units}=funds
  const left=team.gold-card.cost
  const fit=synergy(view,card)
  if(card.leader)return 151+Number(siege)*8+card.range*2+fit
  if(left<reserve)return -1
  let score=76+card.cost*.14+card.range+fit
  if(rush)score+=card.move*3+Math.max(0,44-card.cost)*.22
  if(siege)score+=card.range*3+card.atk*.24
  if(!s.deployed&&units.length<6){
    const i=ready.indexOf(card)
    const partner=ready.reduce((n,q,j)=>j!==i&&q.cost<=left&&!q.leader?Math.max(n,q.cost):n,0)
    if(partner)score+=(rush?12:6)+partner*.1
  }
  if(leader&&wait&&!urgent)score-=Math.min(3,Math.max(0,eta(left)-wait))*10
  if(units.length<2)score+=16
  if(urgent)score+=12+card.hp*.05
  return Math.max(32,score)
}

// Delayed damage is conditional on enemies still being inside the blast.
// A centre hit on a trapped target differs from grazing a fast unit. Never
// count an already covered mobile target twice when choosing a second salvo.
export function barrage(view,p,skill,t,isSpell) {
  const {s,enemy,ctx}=view,{fx,radius}=skill
  const hits=fx.chain?chainTargets(ctx,findAt(s,t),fx):enemy.filter(q=>dist(q,t)<=radius)
  let value=0
  for(const q of hits) {
    const d=fx.chain?0:dist(t,q)
    const pinned=fx.soloDelay&&hits.length===1&&troop(q)
    const fixed=pinned||!spec(q).move||q.status.root||q.status.stun
    const marked=s.shells.filter(z=>z.team===p.team&&dist(q,z)<=(z.radius||0))
    const prior=marked.reduce((v,z)=>v+(z.damage??60),0)
    const hp=q.hp+q.shield
    const damage=hits.length===1&&fx.soloDelay||fx.delay
    if(marked.length&&(!fixed||prior>=hp||isSpell&&prior+damage<hp))continue
    const blocked=fx.grounded&&ship(q)&&(q.blockedRound??-3)+3<=s.round
    let stay=1
    if(!fixed){
      // A new recruit can move before a delayed shot lands next round.
      view.exits??=new Map()
      if(!view.exits.has(q))view.exits.set(q,legalMoves(context({...s,round:s.round+1}),q))
      const exits=view.exits.get(q)
      const escapes=exits.filter(u=>dist(u,fx.chain?q:t)>radius).length
      if(escapes)stay=Math.max(.12,(ship(q)?.82:.62)-.5*escapes/exits.length-(d===radius?.12:0))
    }
    value+=stay*(Math.min(hp-prior,damage)+(hp-prior<=damage?32:0)+(ship(q)?14:0))
    if(blocked)value+=40
    if(fx.markZone&&d<=1&&!q.status.bounty)value+=7
    if(fx.flare&&q.status.stealth)value+=16
  }
  if(isSpell&&value<34||value<=0)return -1
  return (isSpell?38:67)+value
}

// Separate paying for a tactic from using a free skill. A safe board should
// not spend its next recruitment on an empty summon or a redundant buff.
export function spellPriority(view,card,t,raw) {
  if(raw<=0)return -1
  const {s,team,base,enemy,allies,funds,ctx}=view
  const {fx,radius}=card.skill
  const onTile=findAt(s,t)
  const targets=fx.chain?chainTargets(ctx,onTile,fx):enemy.filter(q=>dist(q,t)<=radius)
  const damage=fx.hit||fx.burst||(fx.tactic==='pull'?28:0)
  const kills=damage?targets.filter((q,i)=>{
    const n=damage+(i===0?fx.first||0:0)+(q.status.trace?fx.tidal||0:0)
    return q.hp+q.shield<=Math.round(beforeDamage(ctx,base,q,n,'skill'))
  }):[]
  const kill=kills.length>0,lethal=kills.some(ship)
  const rescue=funds.urgent&&targets.some(q=>reaches(s,q,base)&&(kills.includes(q)||fx.tactic==='push'))
  const beacon=fx.spawn&&s.beacon&&s.beacon.carrier==null&&s.beacon.round<=s.round&&dist(t,s.beacon)===0
  const urgent=lethal||rescue||beacon||kills.some(q=>s.beacon?.carrier===q.id)
  const spent=s.tacticsUsed||[]
  if(!urgent){
    if(spent.length||team.gold-card.cost<funds.reserve)return -1
    if(funds.first&&funds.ready.length&&s.deployed<2&&funds.units.length<2&&!kill)return -1
    if(!funds.units.length&&s.round===1&&!kill&&fx.tactic!=='break'&&!fx.draw)return -1
    if(funds.leader&&!kill&&!funds.urgent&&funds.eta(team.gold-card.cost)>funds.wait&&funds.wait<=3)return -1
  }
  if(beacon)return 190
  if(lethal)return 320
  if(fx.spawn&&!targets.length){
    const heals=fx.arrivalHeal&&allies.some(q=>dist(q,t)<=1&&spec(q).hp-q.hp>=15)
    const charge=fx.relay&&allies.filter(q=>dist(q,t)<=1&&spec(q).maxEnergy>q.energy).length>=2
    if(!heals&&!charge)return -1
  }
  if(fx.tactic==='rally'&&!enemy.some(q=>reaches(s,onTile,q)))return -1
  if(fx.tactic==='march'&&!funds.rush&&!s.beacon)return -1
  if(fx.centerEnergy){
    const receivers=allies.filter(q=>dist(q,t)<=radius&&spec(q).maxEnergy>q.energy&&!q.status.wither)
    if(!receivers.length)return -1
    if(receivers.length===1&&!targets.length&&receivers[0].unbound!==false&&!spec(receivers[0]).leader)return -1
    return raw-card.cost*.65
  }
  if(fx.tactic==='pull'&&!kill&&!rescue&&!allies.some(q=>troop(q)&&!q.acted&&dist(q,base)<=3))return -1
  if(fx.delay)return raw
  if(fx.tactic)return raw+(urgent?95:0)
  if(fx.entrant){
    const unlocks=troop(onTile)&&onTile.energy+1===spec(onTile).skill.cost&&!onTile.acted
    return 52+(s.deployed?18:0)+(spec(onTile).leader?16:0)+(unlocks?28:0)+attackPower(onTile)*.4
  }
  const follow=fx.field==='fog'&&allies.some(p=>p.spec==='ursus_12'&&p.seat===s.turn&&
    !p.acted&&!p.status.stun&&!p.status.silence&&p.energy>=4&&targets.some(q=>!q.status.dread&&reaches(s,p,q)))
  if(follow)return 210
  if(!kill&&targets.length===1&&!funds.urgent&&!fx.spawn&&!fx.draw){
    const q=targets[0]
    const combo=fx.nerve&&q.status.nerve>=NERVE_LIMIT-1
    if(!combo&&team.gold<card.cost+45&&q.id!==s.beacon?.carrier)return -1
  }
  return raw-card.cost*.65-(kill?0:28)+(urgent?100:0)
}
