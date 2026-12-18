// Share a single in-flight load between the optional skin, cloud and XMETA.
let pending
export const isToyHost=hostname=>/(^|\.)(?:bilibili|bilibilitoy)\.com$/i.test(hostname)
export const toySDK='https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js'
export async function loadToy(){
  if(window.toy)return window.toy
  if(!pending)pending=new Promise(resolve=>{
    const tag=document.createElement('script')
    const finish=()=>{
      clearTimeout(timer)
      tag.onload=tag.onerror=null
      if(!window.toy)tag.remove()
      resolve(window.toy)
    }
    const timer=setTimeout(finish,8000)
    tag.src=toySDK
    tag.onload=tag.onerror=finish
    document.head.append(tag)
  }).finally(()=>{pending=null})
  return pending
}
