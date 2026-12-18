// Protocol references and deployment steps in docs/XMETA接入.md.
// No side effects on import. Never import this from the solo entry.
export const toySlug=import.meta.toySlug??'exampleToy'
const origin='https://www.oxth.com:8443'
const requestKey='xmeta:req',codeKey='xmeta:code'
const utf8=new TextEncoder()
const failure=(code,delay=0)=>Object.assign(new Error('XMETA '+code),{code,retryAfter:delay})

function read(env,key){
  try{return JSON.parse(env.localStorage.getItem(key))}catch{return null}
}
function remove(env,key,match){
  try{if(match(read(env,key)))env.localStorage.removeItem(key)}catch{}
}
function subject(token){
  // Display/row lookup only. The XMETA service authenticates the bearer.
  try{
    const encoded=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')
    const id=JSON.parse(atob(encoded)).sub
    if(typeof id==='string'&&/^[\w-]{1,80}$/.test(id))return id
  }catch{}
  throw failure('invalid_subject')
}
function pathFor(scope,uid){
  if(!/^[a-z][a-z0-9_]{0,15}$/.test(scope)||typeof scope!=='string'||scope.startsWith('admin'))throw failure('invalid_scope')
  if(uid!==undefined&&(typeof uid!=='string'||!/^[\w-]{1,80}$/.test(uid)))throw failure('invalid_uid')
  return '/api/kv/'+scope+(uid===undefined?'':'?uid='+encodeURIComponent(uid))
}

export function createXmeta(clientId,env=globalThis,now=Date.now){
  if(typeof clientId!=='string'||!/^xmeta_[\w-]+$/.test(clientId))throw failure('invalid_client_id')
  const marker='terra:'+toySlug+':login'
  const quotas=new Map()
  let session=null,exchange=null,epoch=0
  function current(){
    if(session&&session.until<=now()+5000)session=null
    return session
  }
  function logout(){
    epoch++
    session=null
    exchange=null
    remove(env,marker,p=>p?.clientId===clientId)
    remove(env,requestKey,p=>p?.cid===clientId)
    remove(env,codeKey,p=>p?.clientId===clientId)
  }
  function begin(){
    // This must run in the same event as the player's click.
    if(typeof env.toy?.navigate!=='function')throw failure('toy_unavailable')
    if(exchange)throw failure('busy')
    const ts=now()
    const pending=read(env,marker)
    if(pending?.clientId===clientId&&ts-pending.ts<2000)throw failure('busy')
    function cancel(){
      remove(env,marker,p=>p?.clientId===clientId&&p.ts===ts)
      remove(env,requestKey,p=>p?.cid===clientId&&p.ts===ts)
    }
    try{
      env.localStorage.setItem(marker,JSON.stringify({ts,clientId}))
      env.localStorage.setItem(requestKey,JSON.stringify({cid:clientId,ts,claimed:false}))
    }catch{cancel();throw failure('storage_unavailable')}
    try{
      const next=env.toy.navigate({type:'toy',id:'xmeta',extra:{cid:clientId}})
      return Promise.resolve(next).catch(()=>{cancel();throw failure('navigation_failed')})
    }catch{cancel();throw failure('navigation_failed')}
  }

  // Separate budgets for single reads, listing, writes and token exchange.
  // Fail fast on bursts instead of queuing stale moves or retrying a mutation.
  async function send(bucket,path,method='GET',body){
    const active=bucket==='auth'?null:current()
    if(bucket!=='auth'&&!active)throw failure('unauthorized')
    const start=now(),budget=quotas.get(bucket)||{times:[],until:0}
    const limit={read:60,list:30,write:60,auth:10}[bucket]
    budget.times=budget.times.filter(t=>start-t<60000)
    const until=Math.max(budget.until,budget.times.length>=limit?budget.times[0]+60000:0)
    if(until>start)throw failure('rate_limited',Math.ceil((until-start)/1000))
    budget.times.push(start)
    quotas.set(bucket,budget)
    const headers={}
    if(active)headers.Authorization='Bearer '+active.token
    if(body!==undefined)headers['Content-Type']='application/json'
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000)
    let res,json
    try{
      res=await env.fetch(origin+path,{
        method,headers,body,signal:controller.signal,credentials:'omit',
        referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'
      })
      json=await res.json().catch(()=>null)
    }catch{throw failure(controller.signal.aborted?'timeout':'unreachable')}
    finally{clearTimeout(timeout)}
    if(active&&active!==session)throw failure('session_changed')
    if(!res.ok){
      if(res.status===401&&active)session=null
      if(res.status===429){
        const wait=Math.ceil(Number(json?.error?.detail?.retryAfter))
        const seconds=Number.isFinite(wait)&&wait>0?wait:60
        budget.until=now()+seconds*1000
        throw failure('rate_limited',seconds)
      }
      const code=json?.error?.code
      throw failure(/^[a-z][a-z0-9_]{0,63}$/.test(code||'')?code:'http_'+res.status)
    }
    if(!json||typeof json!=='object')throw failure('invalid_response')
    return json
  }

  function complete(){
    if(exchange)return exchange
    const request=read(env,marker)
    if(request?.clientId!==clientId||!Number.isFinite(request.ts)||now()-request.ts>600000)return Promise.resolve(null)
    const url=new URL(env.location.href)
    if(!url.pathname.startsWith('/toy/'+toySlug+'/'))return Promise.resolve(null)
    const slot=read(env,codeKey)
    const app=slot?.clientId===clientId&&(!slot.returnSlug||slot.returnSlug===toySlug)&&
      Number.isFinite(slot.expiresAt)&&slot.expiresAt>now()&&(!slot.ts||slot.ts>=request.ts)
    const code=app?slot.code:url.searchParams.get('code')
    if(!code||typeof code!=='string'||code.length>1024)return Promise.resolve(null)
    const id=++epoch
    function clear(){
      remove(env,marker,p=>p?.clientId===clientId&&p.ts===request.ts)
      remove(env,requestKey,p=>p?.cid===clientId&&p.ts===request.ts)
      remove(env,codeKey,p=>p?.clientId===clientId&&p.code===code)
      if(url.searchParams.get('code')===code){
        url.searchParams.delete('code')
        try{env.history.replaceState(env.history.state,'',url.href)}catch{}
      }
    }
    const body=JSON.stringify({grant_type:'authorization_code',client_id:clientId,code})
    exchange=send('auth','/api/oauth/token','POST',body).then(result=>{
      if(id!==epoch)throw failure('session_changed')
      const token=result.access_token,ttl=Number(result.expires_in)
      if(!Number.isFinite(ttl)||ttl<=5)throw failure('invalid_expiry')
      session={uid:subject(token),until:now()+ttl*1000,token}
      clear()
      return session.uid
    }).catch(error=>{
      if(id===epoch&&['code_used','code_expired'].includes(error.code))clear()
      throw error
    }).finally(()=>{if(id===epoch)exchange=null})
    return exchange
  }

  return {
    begin,complete,logout,
    get uid(){return current()?.uid??null},
    async read(scope,uid){
      return (await send('read',pathFor(scope,uid))).data
    },
    async list(scope,page=1){
      if(!Number.isSafeInteger(page)||page<1)throw failure('invalid_page')
      return (await send('list',pathFor(scope)+'/list?size=100&page='+page)).items
    },
    // Only the current player's own row is writable. Public visibility is opt-in.
    async put(scope,extra,{isPublic=false,ttl=900}={}){
      const path=pathFor(scope)
      if(!extra||typeof extra!=='object'||typeof isPublic!=='boolean'||!Number.isInteger(ttl)||ttl<1||ttl>2592000)throw failure('invalid_row')
      const payload=JSON.stringify(extra)
      if(utf8.encode(payload).length>2048)throw failure('row_too_large')
      const body=JSON.stringify({ttl,isPublic,openEdit:[],extra:JSON.parse(payload)})
      return (await send('write',path,'PUT',body)).data
    }
  }
}
