export async function syncRoom(net,request,onReply,update,action){
  const id=net.session
  // Keep sending heartbeats even if the response to a move was delayed.
  if(!id||(action&&net.sending))return
  const sent=performance.now()
  if(action)net.sending=true
  try{
    const r=await request(action?.type==='launch'?'launch':action?'act':'sync',{...id,seq:net.seq,delta:!action,action})
    if(net.session!==id||r.seq<net.seq)return
    onReply?.(r)
    const changed=r.seq!==net.seq,notice=r.offline!==net.offline
    // The server sends a duration, so client and server clocks need not
    // agree. Approximate transit time and ignore older same-sequence clocks.
    const now=performance.now()
    const deadline=Number.isFinite(r.remainingMs)?now+r.remainingMs-(now-sent)/2:null
    net.deadline=deadline!=null&&!changed&&net.deadline!=null?Math.min(net.deadline,deadline):deadline
    const skip=r.lastSkip
    const showSkip=skip&&(net.seq<0?skip.seq===r.seq:skip.seq>net.seq)
    net.seq=r.seq;net.offline=r.offline
    const info={mode:r.mode,count:r.count,capacity:r.capacity}
    if(r.mode==='raid')Object.assign(info,{taken:r.taken,difficulty:r.difficulty})
    update(changed?r.game:null,notice,info,showSkip?skip:null)
  }finally{if(action)net.sending=false}
}
