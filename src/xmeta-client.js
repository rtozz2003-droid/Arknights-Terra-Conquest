import {createXmeta} from './xmeta.js'
import {createRoomTransport} from './xmeta-rooms.js'
import {syncRoom} from './client-sync.js'
import {loadToy} from './toy-sdk.js'

const client=import.meta.xmetaClientId?createXmeta(import.meta.xmetaClientId):null
export const localOnly=false
export const net={session:null,seq:-1,offline:false,sending:false,deadline:null}
let transport

// Prepare the SDK on opening the lobby. Navigation must remain synchronous
// with a separate, explicit click on the authorization button.
async function prepare(){
  return !!client&&typeof (await loadToy())?.navigate==='function'
}
function message(e){
  switch(e.code){
    case 'busy':return '正在授权，请稍候。'
    case 'storage_unavailable':return '请允许本地存储后重试。'
    case 'navigation_failed':case 'toy_unavailable':return '请从 B 站 Toy 页面打开后再试。'
    case 'rate_limited':return '请求频繁，请在 '+e.retryAfter+' 秒后重试。'
    case 'unreachable':case 'timeout':return '暂时无法连接 XMETA，请稍后重试。'
    case 'unauthorized':case 'code_used':case 'code_expired':return '授权已失效，请重新授权。'
    default:return 'XMETA 请求失败，请重新打开联机大厅。'
  }
}
export const xmeta={
  configured:!!client,prepare,message,begin:client?.begin,complete:()=>client?.complete(),
  get uid(){return client?.uid},
  logout(){leaveRoom();client?.logout()}
}

function remember(session){
  Object.assign(net,{session,seq:-1,offline:false,sending:false,deadline:null})
}
async function request(op,fields){
  const current=transport??=createRoomTransport(client)
  let result
  try{result=await current.request(op,fields)}
  catch(e){throw Error(message(e))}
  if(transport!==current)throw Error('已取消连接')
  if(result.expired&&fields?.token===net.session?.token)remember(null)
  if(result.error)throw Error(result.error)
  return result
}
export async function listRooms(){return (await request('list')).rooms}
export async function joinRoom(room,map,loadout,mode='1v1',difficulty,choices){
  const o=await request(room?'join':'create',{room,map,loadout,mode,difficulty,choices})
  remember({room:o.room,token:o.token,team:o.team,mode:o.mode})
}
export function leaveRoom(){
  const current=transport
  transport=null
  if(net.session&&current)current.request('leave',net.session).catch(()=>{}).finally(()=>current.close())
  else current?.close()
  remember(null)
}
export function receive(update,action){
  return syncRoom(net,request,null,update,action)
}
