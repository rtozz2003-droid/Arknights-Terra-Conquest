// Positional cards: the target filter, preview and authoritative play share
// the same hex queries. The data is plain JSON for saves and remote matches.
import {dist,neighbors,tileAt} from './rules/hex.js'
import {NERVE_LIMIT} from './rules/nerve.js'
import {WALL_HP} from './rules/rocks.js'

const cards={
  kazdel_t1:['归营钟声','ally',6,0,'召回己方部队至基地旁最近空格，解除迟缓和束缚，回复18生命并获得16护盾。已相邻时原地生效。','recall'],
  kazdel_t2:['剥离咒印','enemy',4,1,'驱散目标及邻敌的偏转、坚守、连击与誓约。每驱散一种，舰体获得8护盾。中心敌人凋亡并静默1回合。','purge'],
  kazdel_t4:['血晶封路','empty',5,0,`在非矿点空格竖起${WALL_HP}耐久的血晶，阻挡通行与低处射线。可被击碎，3轮后消失。不能覆盖信标。`,'wall'],
  kazdel_t8:['再战血契','ally',5,0,'己方已行动的正规兵献出12生命，恢复一次普攻机会。不能移动或再次施放技能。每兵每轮限一次。','rally'],
  ursus_t1:['冻土高台','tile',4,0,'将一格非高地升为高地3轮，增加防守方的射程优势。格内友军获得24护盾。不能覆盖岩障。','raise'],
  ursus_t2:['铁骑破阵','enemy',4,0,'将敌兵推离基地至多2格，迟缓2回合。退路不足时额外造成20伤害并眩晕1回合。','push'],
  ursus_t3:['预备队令','ally',5,0,'令本轮新部署的己方正规兵立即移动，获得18护盾和1能量。本轮仍不能施法或攻击。','march'],
  ursus_t7:['矿脉封冻','tile',6,0,'封存一处矿点全部余量3轮，期间无法开采。解冻时恢复原有储量。','freeze'],
  ursus_t8:['逆风偏航','tile',6,1,'吹散落点及邻格的敌方持续区域和延迟打击预告。范围内敌兵解除隐匿并被追缉2回合，友军获得16护盾。','dispel'],
  kazimierz_t2:['破障赛道','tile',5,1,'粉碎落点及邻格的岩障，开辟通道。范围内的敌军解除隐匿并破甲2回合。','break'],
  kazimierz_t3:['红牌离场','enemy',4,0,'封锁目标技力，静默并束缚1回合。携带信标时，将其击落到离敌方基地最远的相邻空格。','drop'],
  kazimierz_t5:['替补交接','ally',6,0,'交换己方正规兵与其身边生命最多的另一名己方正规兵，选中的棋子获得20护盾。交换不消耗行动。','swap'],
  kazimierz_t7:['清场决斗','enemy',5,1,'驱散目标身旁的敌方部队，向外推1格，目标被束缚并追缉2回合。','isolate'],
  columbia_t2:['磁场牵引','enemy',5,0,'对敌兵造成28伤害，并向基地拉近至多3格。若与基地相邻，束缚1回合并夺取至多2能量给基地。','pull'],
  columbia_t3:['极性反转','enemy',5,0,'夺取目标至多45护盾，拆除厚壳和偏转，每层额外转为10护盾。舰体总计至少获得20护盾。','invert'],
  columbia_t8:['紧急重载','ally',5,0,'令本轮已施放技能的己方正规兵重启技能并充满能量。只能再施法，不能移动或普攻。每兵每轮限一次。','reset'],
  seaborn_t2:['潮下拖曳','enemy',5,0,'将敌兵拖至2格内最近的活性溟痕空格，叠加1层神经损伤，束缚1回合，附着溟痕并迟缓2回合。','drag'],
  seaborn_t5:['蜕壳代偿','ally',5,0,'清除友军的迟缓、束缚、眩晕、静默和凋亡。每解除一种便回复12生命，并使最近的相邻敌兵迟缓1回合。获得2层厚壳。','shed'],
  seaborn_t6:['潜流转场','empty',6,0,'将距基地最近的一名己方正规兵送往空闲的河道或活性溟痕。落地后隐匿2回合，保留原有行动状态。','dive'],
  seaborn_t7:['涨潮淹没','tile',5,1,'将落点及邻格非岩障地形淹为浅滩3轮，消除高地优势，敌兵迟缓并附着溟痕2回合。','flood']
}
export const terrainNames={wall:'血晶',raise:'冻土高台',freeze:'封冻矿脉',flood:'浅滩'}
export function positionalSkill(id){
  const [name,target,range,radius,desc,tactic]=cards[id]
  return {name,target,range,radius,desc,cost:0,fx:{tactic}}
}

const at=(s,t)=>s.pieces.find(q=>!dist(q,t))
const spot=({c,r})=>({c,r})
const fieldAt=(s,p,t)=>s.fields?.some(z=>z.team===p.team&&z.kind==='tide'&&dist(z,t)<=z.radius)
const closest=(options,t)=>options.sort((a,b)=>dist(a,t)-dist(b,t)||a.c-b.c||a.r-b.r)[0]
const troops=(ctx,q)=>q&&['unit','summon'].includes(ctx.spec(q).kind)
const ownUnit=(ctx,p,q)=>q&&q.seat===p.seat&&ctx.spec(q).kind==='unit'
const adjacent=(ctx,p)=>ctx.neighbors(p).map(ctx.at).filter(Boolean)
const partner=(ctx,p,q)=>adjacent(ctx,q).filter(b=>ownUnit(ctx,p,b)).sort((a,b)=>b.hp-a.hp||a.id-b.id)[0]
const carrier=(ctx,p)=>ctx.state.pieces.filter(q=>ownUnit(ctx,p,q)).sort((a,b)=>dist(p,a)-dist(p,b)||a.id-b.id)[0]
const freeShore=(ctx,p,q)=>closest(ctx.state.tiles.filter(t=>!t.void&&dist(t,q)<=2&&ctx.empty(t)&&fieldAt(ctx.state,p,t)),q)
const purged=['veil','armor','quick','vow']
const cured=['slow','root','stun','silence','wither']
const until=(q,key,n)=>q.status[key]=Math.max(n,q.status[key]||0)
const zoneTargets=(s,p,t)=>[...s.fields,...s.shells].filter(z=>z.team!==p.team&&dist(z,t)<=1)

export function canAimTactic(ctx,p,skill,t){
  const a=skill.fx?.tactic
  if(!a)return true
  const s=ctx.state,q=ctx.at(t),tile=tileAt(s,t)
  if(!tile)return false
  switch(a){
    case 'recall':return troops(ctx,q)&&q.seat===p.seat&&(dist(q,p)===1||ctx.neighbors(p).some(ctx.empty))
    case 'rally':return ownUnit(ctx,p,q)&&q.acted&&q.bornRound!==s.round&&q.hp>12&&!q.status.stun&&q.rallyRound!==s.round
    case 'wall':return ctx.empty(t)&&!tile.mine&&!tile.temporary&&!(s.beacon&&!dist(s.beacon,t))
    case 'raise':return !tile.rock&&!tile.high&&!tile.temporary
    case 'drop':case 'push':case 'isolate':case 'pull':return troops(ctx,q)
    case 'dispel':return zoneTargets(s,p,t).length>0||s.pieces.some(b=>dist(b,t)<=1&&(b.team===p.team||troops(ctx,b)))
    case 'break':return [tile,...ctx.neighbors(t)].some(b=>b.rock)||s.pieces.some(b=>b.team!==p.team&&dist(b,t)<=1)
    case 'march':return ownUnit(ctx,p,q)&&q.bornRound===s.round
    case 'freeze':return tile.stock>0&&!tile.temporary
    case 'swap':return ownUnit(ctx,p,q)&&!!partner(ctx,p,q)
    case 'reset':return ownUnit(ctx,p,q)&&q.usedSkill&&q.bornRound!==s.round&&!q.status.stun&&!q.status.silence&&!q.status.wither&&q.resetRound!==s.round&&q.marchRound!==s.round&&q.rallyRound!==s.round
    case 'invert':return !!(q?.shield||q?.status.shell||q?.status.veil)
    case 'drag':return troops(ctx,q)&&!!freeShore(ctx,p,q)
    case 'dive':return (tile.river||fieldAt(s,p,t))&&ctx.empty(tile)&&!!carrier(ctx,p)
    case 'flood':return [tile,...ctx.neighbors(tile)].some(x=>!x.temporary&&!x.rock&&!x.river)
    default:return true
  }
}

function terraform(ctx,p,t,kind){
  if(t.temporary||t.rock)return
  const before=kind==='wall'?{rock:0}:kind==='freeze'?{stock:t.stock}:{high:t.high,river:t.river}
  t.temporary={kind,until:ctx.state.round+3,before,seat:p.seat}
  if(kind==='wall')t.rock=WALL_HP
  else if(kind==='freeze')t.stock=0
  else {t.high=kind==='raise';t.river=kind==='flood'}
  ctx.event('terrain',t,0,terrainNames[kind])
}
export function expireTerrain(s){
  for(const t of s.tiles){
    const temp=t.temporary
    if(!temp||temp.until>s.round)continue
    Object.assign(t,temp.before)
    delete t.temporary
  }
}

// Forced movement never takes a voluntary step or spends an action. With
// several equally valid hexes prefer the straight line over a sideways drift.
function displace(ctx,q,origin,dir,n){
  let moved=0,last=spot(q)
  while(moved<n){
    const next=ctx.neighbors(q).filter(t=>ctx.empty(t)&&dist(origin,t)===dist(origin,q)+dir)
      .sort((a,b)=>dist(b,last)-dist(a,last)||a.c-b.c||a.r-b.r)[0]
    last=spot(q)
    if(!next||!ctx.shift(q,next))break
    moved++
  }
  return moved
}
function shield(ctx,q,n){
  if(!n)return
  q.shield+=n
  ctx.event('shield',q,Math.abs(n),n<0?'抵挡':'护盾')
}

export function castTactic(ctx,p,skill,cell,cue,nerve){
  const a=skill.fx.tactic
  if(!a)return false
  const s=ctx.state,t=tileAt(s,cell),q=ctx.at(t)
  if(!canAimTactic(ctx,p,skill,t))return true
  const nearby=s.pieces.filter(b=>dist(b,t)<=1)
  const enemies=nearby.filter(b=>b.team!==p.team)
  const cells=[t,...ctx.neighbors(t)]
  const targets=[spot(t)]
  const hit=(b,note)=>{targets.push(spot(b));ctx.event('status',b,0,note)}
  switch(a){
    case 'recall':{
      const dest=closest(ctx.neighbors(p).filter(ctx.empty),q)
      if(dist(p,q)>1&&dest)ctx.shift(q,dest)
      delete q.status.slow;delete q.status.root
      ctx.heal(q,18)
      shield(ctx,q,16)
      hit(q,'归营')
      break
    }
    case 'purge':{
      let removed=0
      for(const b of enemies){
        for(const k of purged)if(b.status[k]){delete b.status[k];removed++}
        hit(b,'剥离')
      }
      until(q,'wither',1);until(q,'silence',1)
      shield(ctx,p,8*removed)
      break
    }
    case 'wall':case 'raise':case 'freeze':
      terraform(ctx,p,t,a)
      if(a==='raise'&&q?.team===p.team)shield(ctx,q,24)
      break
    case 'rally':
      q.hp-=12;ctx.event('damage',q,12,'消耗')
      q.rallyRound=s.round;q.acted=false;q.moved=true;q.usedSkill=true
      delete q.resetRound
      hit(q,'再战')
      break
    case 'push':
      until(q,'slow',2)
      if(displace(ctx,q,p,1,2)<2){
        ctx.stun(q)
        ctx.damage(p,q,20)
      }
      hit(q,q.status.stun?'撞晕':'击退')
      break
    case 'march':
      q.marchRound=s.round;q.bornRound=s.round-1
      q.moved=q.acted=false;q.usedSkill=true
      shield(ctx,q,18);ctx.addEnergy(q,1)
      hit(q,'仅移动')
      break
    case 'dispel':{
      const zones=new Set(zoneTargets(s,p,t))
      for(const z of zones)targets.push(spot(z))
      s.fields=s.fields.filter(z=>!zones.has(z))
      s.shells=s.shells.filter(z=>!zones.has(z))
      for(const b of enemies)if(troops(ctx,b)){
        delete b.status.stealth;until(b,'bounty',2);hit(b,'追缉')
      }
      for(const b of nearby)if(b.team===p.team){shield(ctx,b,16);targets.push(spot(b))}
      ctx.event('status',t,0,'驱散 '+zones.size)
      break
    }
    case 'break':
      for(const b of cells)if(b.rock){
        b.rock=0
        if(b.temporary?.kind==='wall')delete b.temporary
        hit(b,'开路')
      }
      for(const b of enemies){delete b.status.stealth;until(b,'exposed',2);hit(b,'破甲')}
      break
    case 'drop':{
      ctx.addEnergy(q,-q.energy);until(q,'silence',1);until(q,'root',1)
      if(s.beacon?.carrier===q.id){
        const home=s.pieces.find(b=>b.seat===q.seat&&ctx.spec(b).kind==='base')
        const dest=ctx.neighbors(q).filter(ctx.empty).sort((a,b)=>home?dist(b,home)-dist(a,home):dist(a,p)-dist(b,p))[0]
        if(dest){
          Object.assign(s.beacon,spot(dest),{carrier:null})
          hit(dest,'信标脱落')
        }
      }
      hit(q,'红牌')
      break
    }
    case 'swap':{
      const b=partner(ctx,p,q),source=spot(q),dest=spot(b)
      Object.assign(b,source);Object.assign(q,dest)
      ctx.event('move',q,0,'替补',source).forced=true
      ctx.event('move',b,0,'换位',dest).forced=true
      shield(ctx,q,20)
      hit(b,'交接')
      break
    }
    case 'isolate':
      for(const b of enemies)if(b!==q&&troops(ctx,b)){
        displace(ctx,b,q,1,1);hit(b,'清场')
      }
      until(q,'root',2);until(q,'bounty',2);hit(q,'决斗')
      break
    case 'pull':
      ctx.damage(p,q,28)
      if(q.hp<=0)break
      displace(ctx,q,p,-1,3)
      if(dist(p,q)===1){
        until(q,'root',1)
        const taken=-ctx.addEnergy(q,-2)
        if(taken)ctx.addEnergy(p,taken)
      }
      hit(q,'磁吸')
      break
    case 'invert':{
      const n=Math.min(45,q.shield)
      const converted=10*((q.status.shell||0)+(q.status.veil||0))
      shield(ctx,q,-n)
      shield(ctx,p,Math.max(20,n+converted))
      delete q.status.shell;delete q.status.veil
      hit(q,'反转')
      break
    }
    case 'reset':
      q.resetRound=s.round;q.acted=q.usedSkill=false;q.moved=true
      ctx.addEnergy(q,ctx.spec(q).maxEnergy)
      hit(q,'重载')
      break
    case 'drag':
      ctx.shift(q,freeShore(ctx,p,q))
      until(q,'trace',2);until(q,'slow',2);until(q,'root',1);hit(q,'拖曳')
      nerve(ctx,p,q,1)
      break
    case 'shed':{
      const ailments=cured.filter(k=>q.status[k])
      for(const k of ailments)delete q.status[k]
      until(q,'shell',2);ctx.heal(q,12*ailments.length)
      const b=enemies.find(b=>troops(ctx,b))
      if(b&&ailments.length){until(b,'slow',1);hit(b,'迟缓')}
      hit(q,'蜕壳')
      break
    }
    case 'dive':{
      const b=carrier(ctx,p)
      targets.push(spot(b))
      ctx.shift(b,t)
      if(!b.status.illuminated)until(b,'stealth',2)
      hit(b,'潜流')
      break
    }
    case 'flood':
      for(const b of cells)if(!b.river&&!b.rock&&!b.temporary){terraform(ctx,p,b,a);targets.push(spot(b))}
      for(const b of enemies)if(troops(ctx,b)){until(b,'slow',2);until(b,'trace',2);hit(b,'迟缓')}
      break
  }
  if(cue)cue.targets=targets.filter((v,i)=>i===targets.findIndex(b=>!dist(v,b)))
  return true
}

export function scoreTactic(s,p,skill,t,blockers){
  const a=skill.fx?.tactic
  if(!a)return null
  const q=at(s,t),tile=tileAt(s,t),by=s.pieces.filter(b=>dist(b,t)<=1)
  const allies=by.filter(b=>b.team===p.team),foes=by.filter(b=>b.team!==p.team)
  const urgent=q&&s.beacon?.carrier===q.id
  switch(a){
    case 'recall':return q.hp<45||urgent?97:0
    case 'purge':return 20+foes.reduce((sum,b)=>sum+purged.filter(k=>b.status[k]).length*27,0)
    case 'rally':return foes.length&&q.hp>34?100:0
    case 'wall':return foes.length&&!allies.length&&dist(p,t)===2?47:0
    case 'raise':return q?.team===p.team&&foes.length?66:0
    case 'push':return dist(p,t)===1?95:urgent?65:neighbors(s,q).some(u=>dist(p,u)>dist(p,q)&&!u.rock&&!at(s,u))?0:68
    case 'march':return 32
    case 'freeze':return q&&q.team!==p.team?88:0
    case 'dispel':return zoneTargets(s,p,t).length*80+foes.length*(6+allies.length*12)
    case 'break':return foes.length*19+[tile,...neighbors(s,t)].filter(b=>blockers?.has(b)).length*17
    case 'drop':return urgent?135:q.energy*13
    case 'swap':return q.hp<38&&foes.length?79:0
    case 'isolate':return foes.length*25
    case 'pull':{
      // Finishing blows and intercepting the carrier trump positioning.
      // A damaged, isolated base should avoid inviting a healthy attacker.
      const d=dist(t,p)
      if(q.hp+q.shield<=28&&!q.status.veil)return 142
      if(urgent)return 138
      const guard=s.pieces.some(b=>b.team===p.team&&b!==p&&dist(p,b)<=2&&!b.status.stun)
      if(p.hp+p.shield<90&&d>1&&!guard)return 0
      return 40+(guard?35:0)+(d<=4?Math.min(2,q.energy)*14:0)
    }
    case 'invert':return Math.min(100,Math.max(20,q.shield*2+(q.status.shell||0)*18+(q.status.veil||0)*26))
    case 'reset':return 88
    case 'drag':return urgent?110:q.status.nerve>=NERVE_LIMIT-1?115:58
    case 'shed':return cured.filter(k=>q.status[k]).length*41
    case 'dive':return s.beacon&&!s.beacon.carrier&&dist(s.beacon,t)<2?92:0
    case 'flood':return foes.length*17+foes.filter(b=>tileAt(s,b).high).length*35
    default:return null
  }
}
