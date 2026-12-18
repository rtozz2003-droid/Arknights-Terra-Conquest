import {isToyHost,loadToy} from './toy-sdk.js'

const key='terra_ishar_skin_video_v1'
const validBV=id=>typeof id==='string'&&/^BV[a-zA-Z0-9]{10}$/.test(id)
export function videoId(text){
  return text.trim().match(/^(?:https?:\/\/(?:www\.|m\.)?bilibili\.com\/video\/)?(BV[a-zA-Z0-9]{10})(?:[/?#].*)?$/)?.[1]
}

function reason(err){
  if(Number(err?.code)===307044)return 'limited'
  switch(err?.type||err?.status){
    case 'anonymous':case 'unauthorized':case 'not_logged_in':return 'login'
    case 'denied':case 'user_denied':return 'denied'
    case 'unsupported':return 'unsupported'
    default:return 'unavailable'
  }
}
async function timed(promise){
  let timer
  try{
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Toy timeout')),10000)
    })])
  }finally{clearTimeout(timer)}
}
async function supported(toy,name){
  return typeof toy?.[name]==='function'&&(!toy.isSupport||await timed(toy.isSupport(name)))
}

// Only a successful action on one of the requested author videos counts.
// Author totals, likes, navigation and the saved BV are never proof.
async function actions(toy,ids){
  const result=await timed(toy.getVideoUserActions({videos:ids.map(bvid=>({bvid}))}))
  if(result?.status!=null&&result.status!=='ok')return {status:reason(result)}
  const checked=new Set()
  let problem
  for(const item of result?.items||[]){
    if(!ids.includes(item?.bvid))continue
    if(item.status!=='ok'||!Number.isSafeInteger(item.coinCount)||item.coinCount<0){
      problem=reason(item)
      continue
    }
    if(item.coinCount>0)return {status:'unlocked',bvid:item.bvid}
    checked.add(item.bvid)
  }
  return {status:problem||(checked.size===ids.length?'locked':'unavailable')}
}

// The SDK lists one year at a time in ascending order, with an inclusive
// cursor. Older submissions can be checked directly by BV without scanning
// many years of history on every device.
export async function checkCoin(toy,bvid,stale=()=>false){
  let video
  try{
    if(!await supported(toy,'getVideoUserActions'))return {status:'unsupported'}
    if(stale())return
    if(bvid)return validBV(bvid)?await actions(toy,[bvid]):{status:'invalid'}
    if(!await supported(toy,'getAuthorVideoRange'))return {status:'manual'}
    const end=Math.floor(Date.now()/1000),seen=new Set()
    let start=end-365*86400,problem
    while(!stale()){
      const page=await timed(toy.getAuthorVideoRange({start,end}))
      if(!Array.isArray(page?.items)||page.items.length>50)return {status:reason(page),video}
      const ids=[]
      for(const item of page.items){
        if(!validBV(item?.bvid))return {status:'unavailable',video}
        if(seen.has(item.bvid))continue
        seen.add(item.bvid)
        ids.push(item.bvid)
        video={bvid:item.bvid,title:item.title||item.bvid}
      }
      if(stale())break
      if(ids.length){
        const res=await actions(toy,ids)
        if(['unlocked','login','denied','unsupported','limited'].includes(res.status))return {...res,video}
        if(res.status!=='locked')problem=res.status
      }
      if(!page.hasMore)return {status:problem||(seen.size?'locked':'empty'),video}
      const cursor=page.items.at(-1)?.publishTime
      if(!ids.length||!Number.isSafeInteger(cursor)||cursor<start||cursor>end)return {status:'unavailable',video}
      start=cursor
    }
  }catch(err){return {status:reason(err),video}}
}

// The application stores the player's choice, never an unlocked flag.
// Nothing in the battle save or a remote player's state can equip the skin.
export function createSkin(getSDK,storage){
  const listeners=new Set()
  let requested,verified,sdk,visited,serial=0,retryAt=0
  try{
    const saved=storage.getItem(key)
    if(validBV(saved))requested=saved
  }catch{}
  const publish=()=>{for(const fn of listeners)fn()}
  const skin={
    status:'idle',video:null,direct:false,
    get active(){return !!(verified&&requested)},
    get canVisit(){return !!skin.video&&typeof sdk?.navigate==='function'},
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    equip(on){
      if(on&&(!verified||skin.status!=='unlocked'))return
      requested=on?verified:null
      try{
        if(requested)storage.setItem(key,requested)
        else storage.removeItem(key)
      }catch{}
      publish()
    },
    async check(bvid){
      if(skin.status==='checking')return
      if(Date.now()<retryAt){
        skin.status='limited'
        publish()
        return
      }
      const current=++serial,stale=()=>current!==serial
      visited=null
      verified=null
      skin.direct=!!bvid
      skin.status='checking'
      publish()
      let result
      try{
        const loaded=await getSDK()
        if(stale())return
        sdk=loaded
        result=await checkCoin(sdk,bvid,stale)
      }catch(error){result={status:reason(error)}}
      if(stale())return
      skin.status=result.status
      if(result.status==='limited')retryAt=Date.now()+15000
      if(!bvid)skin.video=result.video
      if(result.status==='unlocked'){
        verified=result.bvid
        if(requested&&bvid!==requested)return skin.equip(false)
      }
      // A definitive negative on the saved video can mean a different user.
      // A later preview must not equip the previous account's choice.
      if(bvid&&bvid===requested&&result.status==='locked')return skin.equip(false)
      publish()
    },
    async visit(){
      if(!skin.canVisit||skin.status==='checking'||verified)return
      visited=skin.video.bvid
      try{
        // navigate must run inside this click, before any asynchronous work.
        await sdk.navigate({type:'video',id:visited})
      }catch{
        if(!visited)return
        visited=null
        skin.status='navigation'
        publish()
      }
    },
    suspend(){
      ++serial
      verified=null
      skin.status='idle'
      publish()
    },
    resume(open=false){
      const target=visited||requested
      visited=null
      if(target||open)return skin.check(target)
    },
    returned(){
      if(visited)return skin.resume()
    }
  }
  return skin
}

let storage
if(typeof window!=='undefined')try{storage=window.localStorage}catch{}
export const ishar=createSkin(()=>{
  if(!window.toy&&!isToyHost(location.hostname))return
  return loadToy()
},storage)
export const skinFor=id=>id==='seaborn_base'&&ishar.active?'skadi':null
