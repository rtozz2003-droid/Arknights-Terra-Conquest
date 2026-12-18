// Both the HTTP server and browser practice rooms run this transaction under
// one lock (server event loop or browser transaction). Only the host chooses the map.
import {createGame,applyAction} from './rules.js'
import {aiAction} from './ai.js'
import {raidChoices,raidTeams} from './formations.js'
import {resolveMap,upgradeReserves} from './rules/maps.js'
import {upgradeRocks} from './rules/rocks.js'
import {COALITION,RAID_MAP,tier,SEA} from './raid.js'
import {FACTIONS} from './roster.js'
import {normalizeLoadout,restoreLoadout} from './loadout.js'

const KEEP_SEAT=45000
const OFFLINE_AFTER=3000
const IDLE_AFTER=10000
const MAX_ROOMS=128
const expired={error:'房间已结束或席位已过期',expired:true}

function member(team,loadout,now,key){
  // The public session calls this field "team" for backward compatibility.
  // A waiting seat owns a copy of the same validated loadout as a local game.
  const faction=FACTIONS.find(f=>f.id===loadout?.faction)??FACTIONS[team%2]
  return {team,token:key(32),seen:now,loadout:normalizeLoadout(faction,loadout)}
}

function status(room){
  const active=room.players.filter(p=>p?.token)
  const info={mode:room.mode,count:active.length,capacity:room.mode==='1v1'?2:4}
  if(room.mode==='raid'){
    info.difficulty=room.difficulty
    info.taken=active.map(p=>p.loadout.faction)
  }
  return info
}

function launch(room,seed,now,timed){
  const humans=room.players.map(p=>p?.loadout)
  const teams=room.mode==='raid'?raidTeams(humans,room.choices):humans
  room.game=createGame({mode:room.mode,map:room.map,difficulty:room.difficulty,teams,seed:seed?.()})
  if(room.mode==='raid')room.game.bots=room.game.seats.filter(i=>!room.players[i]?.token)
  if(timed)room.lastActionAt=now
  room.seq++
}

function validAlly(loadout){
  return COALITION.some(f=>f.id===loadout?.faction)
}

function session(room,player){
  return {room:room.id,team:player.team,token:player.token,...status(room)}
}

function depart(rooms,room,player,reason){
  const {team}=player
  const {game}=room
  if(!game){
    // Keep the other guests' seat numbers (and hence sides) stable.
    if(team===0)rooms.delete(room.id)
    else room.players[team]=null
    return
  }
  player.token=null
  if(game.winner===null){
    const faction=FACTIONS.find(f=>f.id===game.teams[team].faction)
    if(room.mode==='raid'){
      game.bots.push(team)
      reason+='，电脑接管'
    }else game.winner=1-team%2
    game.log.push('R'+game.round+' · '+(team+1)+' 号席 '+faction.name+reason)
    game.events=[]
    room.seq++
  }
  if(!room.players.some(p=>p?.token))rooms.delete(room.id)
}

function expireSeats(rooms,room,now){
  for(const player of room.players){
    if(player?.token&&now-player.seen>=KEEP_SEAT)depart(rooms,room,player,'失去连接超过 45 秒')
  }
}

function botTurn(game){
  return game?.winner===null&&game.mode==='raid'&&(game.turn===SEA||game.bots.includes(game.turn))
}

function humanTurn(room){
  return room.lastActionAt!=null&&room.game?.winner===null&&!botTurn(room.game)
}

// The game clock belongs to the server. Only committed commands restart it.
// Practice tabs have no lastActionAt and keep their untimed local rules.
function committed(room,now){
  room.seq++
  if(room.lastActionAt!=null)room.lastActionAt=now
}

function skipIfDue(room,now){
  if(!humanTurn(room))return false
  const {game,lastActionAt}=room
  const {turn,round}=game
  // Even a previously disconnected player gets 3 seconds at the start of
  // their turn. Never chain-skip the next player on the same scheduler tick.
  const disconnectedAt=Math.max(lastActionAt,room.players[turn].seen)+OFFLINE_AFTER
  const idleAt=lastActionAt+IDLE_AFTER
  if(now<Math.min(disconnectedAt,idleAt))return false
  const reason=disconnectedAt<=idleAt?'offline':'idle'
  if(!applyAction(game,{type:'end'}))return false
  committed(room,now)
  const message=(turn+1)+' 号席'+(reason==='offline'?'断线 3 秒':'连续 10 秒无操作')+'，已跳过回合'
  room.lastSkip={seq:room.seq,seat:turn,round,reason,message}
  game.log.push('R'+round+' · '+message)
  if(game.log.length>40)game.log.shift()
  return true
}

function stepBot(room,now){
  const {game}=room
  if(!botTurn(game)||now<(room.botAt??0))return
  // All polling clients and the server timer share this single deadline.
  room.botAt=now+145
  const command=aiAction(game)
  if(!applyAction(game,command))applyAction(game,{type:'end'})
  committed(room,now)
}

// Run even when no client is polling. Handling a late request also checks
// its own room synchronously before accepting a heartbeat or action.
export function removeExpired(rooms,now){
  for(const room of rooms.values()){
    expireSeats(rooms,room,now)
    if(rooms.has(room.id)&&!skipIfDue(room,now))stepBot(room,now)
  }
}

function view(game,seat){
  if(!game)return null
  // Keep the cards and economy of every other seat, even allies, private.
  const teams=game.teams.map((p,i)=>i===seat?p:{faction:p.faction,stats:p.stats})
  return {...game,teams}
}

function snapshot(room,actor,now,unchanged=false){
  const {game,players,seq}=room
  const offline=game?.winner===null&&players.some(p=>p?.token&&p!==actor&&now-p.seen>=OFFLINE_AFTER)
  const result={game:unchanged?null:view(game,actor.team),seq,offline,...status(room)}
  if(humanTurn(room))result.remainingMs=Math.max(0,room.lastActionAt+IDLE_AFTER-now)
  if(room.lastSkip)result.lastSkip=room.lastSkip
  return result
}

export function handleRoom(rooms,input,now,key,seed,timed=true){
  if(!input||typeof input!=='object')return {error:'请求格式无效'}
  const {op,loadout}=input
  if(op==='list'||op==='create'){
    for(const room of rooms.values())expireSeats(rooms,room,now)
  }
  if(op==='list'){
    const visible=[]
    for(const room of rooms.values())if(!room.game&&now-room.players[0].seen<OFFLINE_AFTER){
      visible.push({id:room.id,map:room.map,...status(room)})
    }
    return {rooms:visible}
  }
  if(op==='create'){
    if(rooms.size>=MAX_ROOMS)return {error:'房间已满，请稍后重试'}
    const mode=['raid','2v2'].includes(input.mode)?input.mode:'1v1'
    if(mode==='raid'&&!validAlly(loadout))return {error:'海嗣由电脑指挥，请选择联军阵营'}
    const host=member(0,loadout,now,key)
    const map=mode==='raid'?RAID_MAP.id:resolveMap(input.map).id
    const room={id:key(12),map,mode,players:[host],game:null,seq:0}
    if(mode==='raid'){
      room.difficulty=tier(input.difficulty).level
      room.choices=raidChoices(host.loadout.faction,input.choices)
    }
    rooms.set(room.id,room)
    return session(room,host)
  }
  const room=rooms.get(input.room)
  if(!room)return expired
  expireSeats(rooms,room,now)
  if(!rooms.has(room.id))return expired
  const {players,game}=room
  if(op==='join'){
    if(game)return {error:'该房间已经开始对战'}
    if(now-players[0].seen>=OFFLINE_AFTER)return {error:'房主暂时离线'}
    if(room.mode==='raid'){
      if(!validAlly(loadout))return {error:'请选择联军阵营'}
      if(status(room).taken.includes(loadout.faction))return {error:'该阵营已有人出战，请选择其他阵营'}
    }
    const empty=players.indexOf(null)
    const seat=empty<0?players.length:empty
    const guest=member(seat,loadout,now,key)
    players[seat]=guest
    const {count,capacity}=status(room)
    if(count===capacity)launch(room,seed,now,timed)
    return session(room,guest)
  }
  const actor=players.find(p=>p?.token&&p.token===input.token)
  if(!actor)return expired
  const skipped=skipIfDue(room,now)
  if(op==='ping'){
    actor.seen=now
    return {ok:true}
  }
  if(op==='leave'){
    depart(rooms,room,actor,'撤离战场')
    return {ok:true}
  }
  if(op==='launch'){
    if(room.mode!=='raid'||actor.team!==0||game)return {error:'只能由等待中的合作房主发起'}
    actor.seen=now
    launch(room,seed,now,timed)
    return snapshot(room,actor,now)
  }
  if(op!=='act'&&op!=='sync')return {error:'未知操作'}
  actor.seen=now
  // Browser practice rooms persist across upgrades, even mid-match.
  if(game&&!timed){
    delete game.nextBeacon
    upgradeReserves(game)
    upgradeRocks(game)
    for(const team of game.teams)if(!team.hive)restoreLoadout(team)
  }
  if(op==='act'){
    if(!game||game.winner!==null)return {error:'当前没有进行中的对局'}
    if(input.seq!==room.seq)return {error:'局面已更新，请同步后重试'}
    if(game.turn!==actor.team)return {error:'请等待你的回合'}
    if(!applyAction(game,input.action))return {error:'此操作在当前局面不可用'}
    committed(room,now)
  }
  if(op==='sync'&&!skipped)stepBot(room,now)
  const unchanged=op==='sync'&&input.delta===true&&input.seq===room.seq
  return snapshot(room,actor,now,unchanged)
}
