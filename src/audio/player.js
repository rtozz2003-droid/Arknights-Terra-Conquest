import {actionScore,eventScore} from './cues.js'
import {RATE,renderVoice} from './synth.js'

export function createPlayer(ac,output){
  const buffers=new Map(),match=new Set(),preview=new Set()
  function voiceBuffer(name){
    if(!buffers.has(name)){
      const data=renderVoice(name),b=ac.createBuffer(1,data.length,RATE)
      b.getChannelData(0).set(data)
      buffers.set(name,b)
    }
    return buffers.get(name)
  }
  function stop(group){
    const t=ac.currentTime
    for(const {source,volume} of group){
      volume.gain.cancelScheduledValues(t)
      volume.gain.setTargetAtTime(0,t,.005)
      source.stop(t+.026)
    }
    group.clear()
  }
  function play(group,plan,time,level,from=0,to=0,contact=0){
    for(const {at,voice,gain,pitch} of plan){
      if(group.size>=72)break
      const buffer=voiceBuffer(voice)
      const when=time+at/1000,now=ac.currentTime
      const seek=Math.max(0,now-when)*pitch
      if(seek>=buffer.duration)continue
      const source=ac.createBufferSource(),volume=ac.createGain()
      const pan=at<contact?from:to
      const stereo=pan&&ac.createStereoPanner?ac.createStereoPanner():null
      if(stereo){
        stereo.pan.value=pan
        volume.connect(stereo)
        stereo.connect(output)
      }else volume.connect(output)
      source.buffer=buffer
      source.playbackRate.value=pitch
      source.connect(volume)
      // A scrub into a transient needs a short fade to avoid a hard click.
      if(seek>.025){
        volume.gain.setValueAtTime(0,now)
        volume.gain.linearRampToValueAtTime(gain*level,now+.004)
      }else volume.gain.value=gain*level
      const entry={source,volume}
      group.add(entry)
      source.onended=()=>{
        source.disconnect()
        volume.disconnect()
        stereo?.disconnect()
        group.delete(entry)
      }
      source.start(Math.max(when,now),seek>.025?seek:0)
    }
  }
  return {
    clearBattle:()=>stop(match),
    stopDemo:()=>stop(preview),
    demo(options){
      stop(preview)
      const plan=actionScore(options)
      const offset=options.offset||0
      play(preview,plan,ac.currentTime+.008-offset/1000,options.repeat?.7:1)
    },
    battle(bursts,details,cam){
      // Convert the renderer's performance timestamps once. A unit may have
      // to finish its previous walk before either its cast or its sound starts.
      const zero=ac.currentTime+.008-performance.now()/1000
      const pan=p=>cam&&p?Math.max(-.54,Math.min(.54,p.clone().project(cam).x*.62)):0
      const seen=new Set()
      let voices=0
      for(const b of bursts){
        const id=b.spec?.id
        const key=[id,b.type,b.impact,!!b.released,Math.round(b.start)].join(':')
        // Simultaneous identical shells already share the same waveform.
        if(seen.has(key))continue
        seen.add(key)
        const arrivals=[...b.arrivals.values()].slice(1).map(t=>t-b.start)
        const plan=actionScore({...b,id,arrivals})
        play(match,plan,zero+b.start/1000,1/Math.sqrt(1+voices++*.72+match.size*.022),
          pan(b.from),pan(b.to),b.hit-b.start)
      }
      for(const {e,at,to} of details){
        const plan=eventScore(e)
        if(!plan.length)continue
        const key=plan[0].key+':'+Math.round(at/120)
        if(seen.has(key))continue
        seen.add(key)
        const volume=(bursts.length&&e.type!=='skill'?.76:1)/Math.sqrt(1+match.size*.06)
        play(match,plan,zero+at/1000,volume,0,pan(to))
      }
    }
  }
}
