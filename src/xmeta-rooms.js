// XMETA is the rendezvous service. A room's owner runs the same authoritative
// rules as the dedicated server. Gameplay never enters the public KV or logs.
import {handleRoom,removeExpired} from './rooms.js'
import {MAPS} from './rules.js'
import {RAID_MAP,COALITION} from './raid.js'
import {zlibSync,unzlibSync,strToU8,strFromU8} from 'fflate'

const lobby='tc_lobby1',offers='tc_offers1',announce={isPublic:true,ttl:90}
const sleep=ms=>new Promise(done=>setTimeout(done,ms))
const random=()=>crypto.randomUUID()
const unavailable={expired:true,error:'已和房主断开，请返回大厅重新加入'}
const badLink={error:'直连失败，请确认双方在可互通的网络中，且房主仍在等待'}
const identity=value=>typeof value==='string'&&/^[\w-]{1,80}$/.test(value)
const validKey=value=>typeof value==='string'&&/^[A-Za-z0-9+/]{87}=$/.test(value)
const b64=data=>btoa(String.fromCharCode(...new Uint8Array(data)))
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const scheme={name:'ECDH',namedCurve:'P-256'}

async function keys(){
  const pair=await crypto.subtle.generateKey(scheme,false,['deriveKey'])
  return {secret:pair.privateKey,pub:b64(await crypto.subtle.exportKey('raw',pair.publicKey))}
}
async function shared(mine,pub){
  const other=await crypto.subtle.importKey('raw',bytes(pub),scheme,false,[])
  return crypto.subtle.deriveKey({name:'ECDH',public:other},mine.secret,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}

// Encrypt even the ICE candidates. Bind the sender and both nonces to the
// signaling envelopes so another user cannot replay them under a different UID.
const cipher=(iv,binding)=>({name:'AES-GCM',iv,additionalData:strToU8(binding)})
async function seal(key,binding,sdp){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data=zlibSync(strToU8(sdp))
  return b64(iv)+b64(await crypto.subtle.encrypt(cipher(iv,binding),key,data))
}
async function open(key,binding,data){
  if(typeof data!=='string'||data.length>20000)throw Error('无效连接描述')
  const zip=await crypto.subtle.decrypt(cipher(bytes(data.slice(0,16)),binding),key,bytes(data.slice(16)))
  const plain=unzlibSync(new Uint8Array(zip),{out:new Uint8Array(65536)})
  if(plain.length>=65536)throw Error('无效连接描述')
  return strFromU8(plain)
}

// Most non-trickle descriptions fit a single KV row. Publish overflow first,
// then the manifest, with a fixed number of short-lived scopes per handshake.
async function writeSignal(client,scope,nonce,info,data){
  const parts=data.match(/.{1,1600}/g)
  if(parts.length>5)throw Error('网络适配器过多，连接信息超出限制')
  for(let i=1;i<parts.length;i++)await client.put(scope+'_'+i,{nonce,data:parts[i]},announce)
  await client.put(scope,{...info,nonce,n:parts.length,data:parts[0]},announce)
}
async function readSignal(client,scope,row){
  const {nonce,n,data}=row.extra
  if(!Number.isInteger(n)||n<1||n>5||typeof data!=='string')throw Error('连接信息无效')
  let result=data
  for(let i=1;i<n;i++){
    const part=await client.read(scope+'_'+i,row.uid)
    if(part?.extra?.nonce!==nonce)throw Error('连接已更新')
    result+=part.extra.data
  }
  return result
}
async function describe(pc,offer){
  await pc.setLocalDescription(offer?await pc.createOffer():await pc.createAnswer())
  if(pc.iceGatheringState!=='complete'){
    await new Promise(done=>{
      const finish=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;done()}
      const timer=setTimeout(finish,3200)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()}
    })
  }
  return pc.localDescription.sdp
}

function roomInfo(row){
  const item=row?.extra
  if(!identity(row?.uid)||!item||!identity(item.id)||!validKey(item.pub))return
  const {id,mode,map,count,difficulty,taken}=item,capacity=mode==='1v1'?2:4
  if(!['1v1','2v2','raid'].includes(mode)||!Number.isInteger(count)||count<1||count>=capacity)return
  if(mode==='raid'){
    if(map!==RAID_MAP.id||![1,2,3,4].includes(difficulty)||!Array.isArray(taken)||
      taken.length!==count||!taken.every(f=>COALITION.some(c=>c.id===f)))return
    return {id,map,count,mode,capacity,difficulty,taken}
  }
  if(MAPS.some(m=>m.id===map))return {id,map,count,mode,capacity}
}

// Bind each DataChannel to a single seat. Ignore any caller-supplied token,
// seat number or room ID. The host accepts only public gameplay commands.
function serve(channel,room,call){
  let seat
  channel.onmessage=event=>{
    try{
      if(typeof event.data!=='string'||event.data.length>8192)return channel.close()
      const {id,op,loadout,seq,delta,action}=JSON.parse(event.data)
      if(!Number.isSafeInteger(id))return channel.close()
      let result
      if(op==='join'&&!seat){
        result=call({op,room,loadout})
        if(!result.error)seat=result
      }else if(seat&&['act','sync','leave','ping'].includes(op)){
        result=call({op,room,token:seat.token,seq,delta:delta===true,action})
      }else result={error:'当前席位不可执行此操作'}
      channel.send(JSON.stringify({id,result}))
      if(op==='leave')channel.close()
    }catch{channel.close()}
  }
  channel.onclose=()=>{
    // During a running match the standard 3 s skip and 45 s expiry apply.
    if(seat)call({op:'disconnect',room,token:seat.token})
  }
}

function remote(channel){
  let sequence=0
  const pending=new Map()
  channel.onmessage=event=>{
    try{
      if(typeof event.data!=='string'||event.data.length>500000)return channel.close()
      // The UI uses HTML templates. The remote peer is not a trusted server.
      const {id,result}=JSON.parse(event.data,(k,v)=>{
        if(['__proto__','constructor','prototype'].includes(k)||/[<>"'&]/.test(k)||
          (typeof v==='string'&&/[<>"'&]/.test(v)))throw Error()
        return v
      })
      pending.get(id)?.(result)
    }catch{channel.close()}
  }
  channel.onclose=()=>{for(const done of pending.values())done(unavailable)}
  return (op,fields)=>new Promise(resolve=>{
    if(channel.readyState!=='open')return resolve(unavailable)
    const id=++sequence
    const finish=result=>{clearTimeout(timer);pending.delete(id);resolve(result)}
    const timer=setTimeout(()=>finish(unavailable),8000)
    pending.set(id,finish)
    const {seq,action,delta,loadout}=fields
    try{channel.send(JSON.stringify({id,op,loadout,seq,delta,action}))}catch{finish(unavailable)}
  })
}

export function createRoomTransport(client){
  const hosts=new Map()
  let active=null

  function close(){
    const state=active
    active=null
    if(!state)return
    clearInterval(state.timer)
    for(const pc of state.peers.values())pc.close()
    if(state.visible)client.put(lobby,{closed:true},announce).catch(()=>{})
  }

  function peer(state,uid){
    const pc=new RTCPeerConnection({iceServers:[]})
    state.peers.set(uid,pc)
    const drop=()=>{
      if(state.peers.get(uid)===pc)state.peers.delete(uid)
      clearTimeout(deadline)
      pc.close()
    }
    const deadline=setTimeout(()=>{if(pc.connectionState!=='connected')drop()},55000)
    pc.onconnectionstatechange=()=>{
      if(['closed','failed'].includes(pc.connectionState))drop()
      if(pc.connectionState==='connected')clearTimeout(deadline)
    }
    return pc
  }

  async function host(state,fields){
    const rooms=new Map(),mine=await keys(),seen=new Set()
    if(active!==state)return unavailable
    const call=state.call=req=>{
      if(req.op==='disconnect'){
        if(!rooms.get(req.room)?.game)handleRoom(rooms,{...req,op:'leave'},Date.now(),random)
        return
      }
      // Avoid sharing mutable board references between the host and its UI.
      return structuredClone(handleRoom(rooms,req,Date.now(),random))
    }
    const seat=call({...fields,op:'create'})
    if(seat.error)return seat
    const room=rooms.get(seat.room)
    let last='',announced=0,scan=0,retryAt=0,busy=false
    async function update(){
      const info=call({op:'list'}).rooms[0]
      const record=info?{...info,pub:mine.pub}:{closed:true}
      const tag=JSON.stringify(record)
      if(tag===last&&(!info||Date.now()-announced<24000))return
      await client.put(lobby,record,announce)
      if(active!==state){
        // A cancelled creation may finish publishing after the lobby closes.
        if(info&&!active)await client.put(lobby,{closed:true},announce)
        return
      }
      state.visible=!!info
      last=tag
      announced=Date.now()
    }
    async function accept(row){
      const {uid,extra}=row
      if(!identity(uid)||uid===client.uid||extra?.room!==seat.room||!validKey(extra.pub)||
        typeof extra.nonce!=='string'||!/^[a-f0-9]{11}$/.test(extra.nonce)||seen.has(extra.nonce))return
      if(state.peers.size>=4||state.peers.has(uid))return
      seen.add(extra.nonce)
      const bind=[seat.room,uid,extra.nonce].join('/')
      const key=await shared(mine,extra.pub)
      const sdp=await open(key,'offer/'+bind,await readSignal(client,offers,row))
      if(active!==state||room.game)return
      const pc=peer(state,uid)
      try{
        pc.ondatachannel=({channel})=>{
          if(pc.accepted)return channel.close()
          pc.accepted=true
          serve(channel,seat.room,call)
          channel.addEventListener('close',()=>{state.peers.delete(uid);pc.close()})
        }
        await pc.setRemoteDescription({type:'offer',sdp})
        const answer=await seal(key,'answer/'+bind,await describe(pc,false))
        if(active===state)await writeSignal(client,'ta_'+extra.nonce,extra.nonce,{},answer)
      }catch(e){pc.close();state.peers.delete(uid);throw e}
    }
    await update()
    if(active!==state)return unavailable
    state.timer=setInterval(async()=>{
      // Hosting this in-process room is proof of presence, not an action.
      // The normal idle deadline still applies after the lobby closes.
      room.players[0].seen=Date.now()
      removeExpired(rooms,Date.now())
      if(busy||!rooms.size||room.game&&!state.visible||Date.now()<retryAt)return
      busy=true
      try{
        await update()
        if(room.game||Date.now()<scan||active!==state)return
        scan=Date.now()+2300
        const rows=await client.list(offers)
        for(const row of rows){
          if(active!==state||room.game)return
          await accept(row).catch(()=>{})
        }
      }catch(e){retryAt=Date.now()+(e.retryAfter||3)*1000}
      finally{busy=false}
    },175)
    return seat
  }

  async function join(state,fields){
    const uid=hosts.get(fields.room)
    if(!uid)return {error:'请先刷新房间列表'}
    const row=await client.read(lobby,uid)
    if(roomInfo(row)?.id!==fields.room||row.uid!==uid)return {error:'房间已开战或关闭，请刷新列表'}
    const mine=await keys(),key=await shared(mine,row.extra.pub)
    if(active!==state)return unavailable
    const pc=peer(state,uid),channel=pc.createDataChannel('terra')
    state.call=remote(channel)
    const nonce=random().replaceAll('-','').slice(0,11)
    const bind=[fields.room,client.uid,nonce].join('/')
    const data=await seal(key,'offer/'+bind,await describe(pc,true))
    if(active!==state)return unavailable
    await writeSignal(client,offers,nonce,{room:fields.room,pub:mine.pub},data)
    const scope='ta_'+nonce,end=Date.now()+46500
    while(active===state&&Date.now()<end){
      const response=await client.read(scope,uid)
      if(response?.uid===uid&&response.extra?.nonce===nonce){
        const sdp=await open(key,'answer/'+bind,await readSignal(client,scope,response))
        await pc.setRemoteDescription({type:'answer',sdp})
        for(let i=0;i<140&&active===state&&channel.readyState==='connecting';i++)await sleep(100)
        if(channel.readyState==='open'&&active===state)return state.call('join',fields)
        break
      }
      await sleep(1200)
    }
    return badLink
  }

  async function request(op,fields={}){
    if(op==='list'){
      const rows=await client.list(lobby),rooms=[]
      hosts.clear()
      for(const row of rows){
        const info=roomInfo(row)
        if(!info||row.uid===client.uid||hosts.has(info.id))continue
        hosts.set(info.id,row.uid)
        rooms.push(info)
      }
      return {rooms}
    }
    if(op==='create'||op==='join'){
      if(typeof RTCPeerConnection!=='function'||!globalThis.crypto?.subtle||!crypto.randomUUID)
        return {error:'当前环境不支持安全直连，请换用新版浏览器'}
      close()
      const state=active={peers:new Map()}
      try{
        const result=await (op==='create'?host:join)(state,fields)
        if(result.error&&active===state)close()
        return result
      }catch(e){
        if(active===state)close()
        if(typeof e.code==='string')throw e
        return badLink
      }
    }
    const state=active
    if(!state?.call)return unavailable
    const result=state.timer?state.call({...fields,op}):await state.call(op,fields)
    if((op==='leave'||result.expired)&&active===state)close()
    return result
  }
  return {request,close}
}
