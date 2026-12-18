import {handleRoom} from './rooms.js'
import {syncRoom} from './client-sync.js'
import {isToyHost} from './toy-sdk.js'
export const xmeta=null
const server=typeof DUEL_URL==='string'?DUEL_URL:''
export const localOnly=import.meta.soloBuild||!server&&(location.protocol==='file:'||isToyHost(location.hostname))
const storage='drift-current-room-v1'
function recall(){
  try{return JSON.parse(sessionStorage.getItem(storage))}catch{return null}
}
export const net={session:import.meta.soloBuild?null:recall(),seq:-1,offline:false,sending:false,deadline:null}
// GPU uploads and shader compilation can block the main event loop. Leave
// ordinary heartbeats to sync, using this worker only when polling stalls.
function heartbeatWorker(){
  let endpoint,body,timer
  async function ping(){
    timer=setTimeout(ping,950)
    const control=new AbortController()
    const timeout=setTimeout(()=>control.abort(),1400)
    try{
      const result=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:control.signal})
      if((await result.json()).expired)self.close()
    }catch{}finally{clearTimeout(timeout)}
  }
  self.onmessage=({data})=>{
    clearTimeout(timer)
    if(data){
      endpoint=data.endpoint
      body=JSON.stringify({op:'ping',room:data.room,token:data.token})
      ping()
    }else timer=setTimeout(ping,1050)
  }
}
let heartbeat
function monitor(session){
  heartbeat?.terminate()
  heartbeat=null
  if(localOnly||!session||typeof Worker==='undefined')return
  // Hosts with restrictive worker-src policies still use regular sync.
  let blob
  try{
    blob=URL.createObjectURL(new Blob(['(',heartbeatWorker.toString(),')()'],{type:'text/javascript'}))
    const worker=new Worker(blob)
    worker.onerror=e=>{e.preventDefault();if(heartbeat===worker)monitor(null)}
    worker.postMessage({...session,endpoint:new URL(server+'/drift-api',location.href).href})
    heartbeat=worker
  }catch{}finally{if(blob)URL.revokeObjectURL(blob)}
}
if(!import.meta.soloBuild)monitor(net.session)
function remember(session){
  monitor(session)
  net.session=session;net.seq=-1;net.offline=false;net.deadline=null
  try{sessionStorage.setItem(storage,JSON.stringify(session))}catch{}
}
const err=message=>{throw new Error(message)}
// Different renderer processes can briefly see different localStorage
// snapshots even after acquiring a Web Lock. Keep the read, AI decision,
// player command and write inside a single shared read-write transaction.
const legacyRooms='drift-practice-v2'
const readLegacy=()=>new Map(Object.entries(JSON.parse(localStorage.getItem(legacyRooms)||'{}')))
let database
function practiceDB(){
  if(typeof indexedDB==='undefined')return null
  return database??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('drift-practice-v3',1)
    req.onupgradeneeded=()=>{
      const store=req.result.createObjectStore('lobby')
      store.put(readLegacy(),'rooms')
    }
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(new Error('无法打开本机对战存储，请检查浏览器权限。'))
  })
}
async function practice(req){
  if(!crypto.randomUUID)return err('当前浏览器不支持本机多页对战。')
  const transact=rooms=>handleRoom(rooms,req,Date.now(),()=>crypto.randomUUID(),undefined,false)
  const db=await practiceDB()
  if(!db){
    if(!navigator.locks)return err('当前浏览器不支持本机多页对战。')
    return navigator.locks.request('drift-room-lock',()=>{
      const rooms=readLegacy(),result=transact(rooms)
      localStorage.setItem(legacyRooms,JSON.stringify(Object.fromEntries(rooms)))
      return result
    })
  }
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('lobby','readwrite'),store=tx.objectStore('lobby')
    const read=store.get('rooms')
    let result
    read.onsuccess=()=>{
      const rooms=read.result||new Map()
      result=transact(rooms)
      store.put(rooms,'rooms')
    }
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(new Error('本机房间未能同步，请重新连接。'))
  })
}
async function request(op,fields={}){
  const payload={op,...fields}
  let r
  if(localOnly)r=await practice(payload)
  else{
    const control=new AbortController(),timeout=setTimeout(()=>control.abort(),op==='sync'?1500:4000)
    try{
      const res=await fetch(server+'/drift-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:control.signal})
      r=await res.json()
    }catch{err('对战服务连接失败，请检查服务端。')}finally{clearTimeout(timeout)}
  }
  if(r.expired&&fields.token===net.session?.token)remember(null)
  if(r.error)err(r.error)
  return r
}
export async function listRooms(){return (await request('list')).rooms}
export async function joinRoom(room,map,loadout,mode='1v1',difficulty,choices){
  const o=await request(room?'join':'create',{room,map,loadout,mode,difficulty,choices})
  remember({room:o.room,token:o.token,team:o.team,mode:o.mode})
}
export function leaveRoom(){
  if(net.session)request('leave',net.session).catch(()=>{})
  remember(null)
}
export function receive(update,action){
  return syncRoom(net,request,r=>{
    if(r.game?.winner!=null)monitor(null)
    else heartbeat?.postMessage(null)
  },update,action)
}
