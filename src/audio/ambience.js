// Each map uses wind or water synthesized by sweeping a band of noise.
// The low-frequency oscillator drives only the filter, never the speakers.
// Values are center Hz, bandwidth Q, sweep depth (Hz), sweep rate and gain.
const weather={
  classic:[780,.72,390,.087,.064],
  volcano:[136,.66,65,.13,.21],
  polar:[1125,2.8,550,.071,.064],
  storm:[408,.93,255,.21,.13],
  shoal:[567,.58,352,.121,.089],
  abyss:[92,2.4,33,.051,.23],
  thunder:[2170,.54,1530,.167,.048]
}

export function createAmbiencePlayer(ac,output){
  let noise,active
  function stop(immediate=false){
    if(!active)return
    const {source,volume,sweep}=active
    active=null
    const now=ac.currentTime
    if(immediate)volume.disconnect()
    else volume.gain.setTargetAtTime(0,now,.03)
    const end=immediate?now:now+.18
    source.stop(end)
    sweep.stop(end)
  }
  function play(id){
    if(id===active?.id)return
    stop()
    if(!Object.hasOwn(weather,id)||globalThis.document?.hidden)return
    if(!noise){
      noise=ac.createBuffer(1,3*ac.sampleRate,ac.sampleRate)
      const data=noise.getChannelData(0)
      let seed=123
      for(let i=0;i<data.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        data[i]=seed/2147483648-1
      }
    }
    const [hz,q,depth,rate,gain]=weather[id]
    const source=ac.createBufferSource(),sweep=ac.createOscillator()
    const filter=ac.createBiquadFilter(),modulation=ac.createGain(),volume=ac.createGain()
    filter.type='bandpass'
    filter.frequency.value=hz
    filter.Q.value=q
    sweep.frequency.value=rate
    modulation.gain.value=depth
    sweep.connect(modulation)
    modulation.connect(filter.frequency)
    source.buffer=noise
    source.loop=true
    source.connect(filter)
    filter.connect(volume)
    volume.connect(output)
    const now=ac.currentTime
    volume.gain.value=0
    volume.gain.setTargetAtTime(gain,now,.085)
    source.onended=()=>{
      for(const node of [source,sweep,filter,modulation,volume])node.disconnect()
    }
    active={id,source,volume,sweep}
    sweep.start(now)
    source.start(now)
  }
  return {play,stop}
}
