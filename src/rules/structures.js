import { dist,inRange } from './hex.js'
import {protectedHeart} from '../raid.js'
import { effectSeat, owner, playerId, sideOf } from './players.js'

function building(id,name,hp,atk,range,desc) {
  return {id,name,kind:'building',model:id,role:'设施',cost:0,hp,atk,range,move:0,maxEnergy:0,desc}
}
export const BUILDINGS={
  mine:building('mine','源石钻场',150,0,0,'仅可部署在仍有储量的矿点。每轮以一半效率开采，环礁矿脉不会枯竭。'),
  factory:building('factory','前线工厂',180,0,0,'每两轮派出一名本阵营增援。下轮起自动行动三轮，不占人口。'),
  turret:building('turret','聚能塔',160,24,2,'自动打击两格内的敌人。连续命中每次提高 25% 基础伤害，最高 2.5 倍。丢失目标后重置。'),
  mortar:building('mortar','远程火力站',170,60,4,'标记四格内的目标，下轮开始时对标记格内的敌人造成 60 点伤害。'),
  roller:building('roller','履带堡垒',340,70,1,'每轮向敌方基地推进一格。撞到单位双方各受 70 点固定伤害，撞岩石仅自身受损。'),
  charger:building('charger','技力中继站',150,0,2,'每轮为两格内的友方部队和基地补充 3 点能量。'),
  furnace:building('furnace','残骸熔炉',160,0,2,'两格内任意阵营的部队阵亡时，回收其造价的 40% 作为源石。'),
  jammer:building('jammer','静默装置',150,0,3,'封锁三格内所有敌人从任何来源获得的能量。')
}

export function shellImpact(ctx,team) {
  const s=ctx.state
  const due=s.shells.filter(shell=>shell.team===team && shell.round<=s.round)
  s.shells=s.shells.filter(shell=>!due.includes(shell))
  for(const shell of due) {
    const amount=shell.damage??60
    const cue=ctx.event('attack',shell,amount,'远程落点',{c:shell.fromC,r:shell.fromR})
    Object.assign(cue,{impact:true,source:shell.spec||'mortar',team})
    if(shell.effect)cue.effect=shell.effect
    const source=s.pieces.find(p=>p.id===shell.id) || {
      id:shell.id,spec:shell.spec??'mortar',team,seat:effectSeat(s,shell),c:shell.fromC,r:shell.fromR,hp:0,status:{}
    }
    for(const victim of [...s.pieces]) if(victim.team!==team && dist(victim,shell)<=(shell.radius??0))
      ctx.damage(source,victim,amount,shell.spec?'skill':'building')
  }
}

function push(ctx,p) {
  const bases=ctx.state.pieces.filter(q=>q.team!==p.team && !protectedHeart(ctx.state,q) && ctx.spec(q).kind==='base')
  const nearest=bases.sort((a,b)=>dist(p,a)-dist(p,b))[0]
  if(!nearest) return
  const terrain=ctx.neighbors(p).sort((a,b)=>dist(a,nearest)-dist(b,nearest))[0]
  if(ctx.empty(terrain)) ctx.move(p,terrain)
  else {
    const other=ctx.at(terrain)
    ctx.event('attack',terrain,70,ctx.spec(p).name,p)
    if(other) ctx.damage(p,other,70,'collision')
    ctx.damage(null,p,70,'collision')
  }
}

function targetFor(ctx,p,range) {
  return ctx.state.pieces.filter(q=>q.team!==p.team && q.hp>0 && !protectedHeart(ctx.state,q) &&
    (!q.status.stealth || dist(p,q)<=1) &&
    inRange(ctx.state,p,q,range,p.spec==='mortar'))
    .sort((a,b)=>a.hp-b.hp || dist(p,a)-dist(p,b))[0]
}

export function work(ctx,seat) {
  const s=ctx.state,team=sideOf(s,seat),player=s.teams[playerId(s,seat)]
  for(const p of [...s.pieces]) {
    if(owner(s,p)!==player || ctx.spec(p).kind!=='building' || p.hp<=0) continue
    p.age=(p.age||0)+1
    if(p.status.upkeep)delete p.status.upkeep
    else ctx.damage(null,p,Math.round(ctx.spec(p).hp*.15),'decay')
    if(p.hp<=0 || p.status.stun) continue
    switch(p.spec) {
      case 'factory': {
        if(p.age%2) break
        const enemies=s.pieces.filter(q=>q.team!==team)
        const rank=t=>Math.min(...enemies.map(e=>dist(t,e)))
        const t=ctx.neighbors(p).filter(ctx.empty).sort((a,b)=>rank(a)-rank(b))[0]
        if(t) ctx.summon(p,t,player.faction+'_spawn')
        break
      }
      case 'turret': {
        const target=targetFor(ctx,p,2)
        if(target) {
          const damage=24+6*(p.chain||0)
          ctx.event('attack',target,damage,ctx.spec(p).name,p)
          ctx.damage(p,target,damage,'building')
          p.chain=Math.min(6,(p.chain||0)+1)
        } else p.chain=0
        break
      }
      case 'mortar': {
        const t=targetFor(ctx,p,4)
        if(t) {
          s.shells.push({id:p.id,c:t.c,r:t.r,team,seat:p.seat,round:s.round+1,fromC:p.c,fromR:p.r})
          ctx.event('skill',t,0,'火力预告',p)
        }
        break
      }
      case 'roller': push(ctx,p); break
      case 'charger':
        for(const q of s.pieces) if(q.team===team && dist(q,p)<=2) ctx.addEnergy(q,3)
        break
    }
  }
}
