// Actions with their own preview or contextual feedback bypass button sounds.
const groups={
  open:'help copyright volume gallery deck map raid layout log inspectHand edit',
  back:'home close cancelJoin',confirm:'saveDeck saveEdit confirmMap standard resetEdit create join launch wait',
  tab:'tab fac raidFaction roomMode',map:'field',choice:'ally enemy rival raidLevel diff mode',
  switch:'scale mirror normal contrast glass full',plus:'plus',minus:'minus remove',
  pick:'choose brush',tile:'paint',focus:'center',fold:'fold',pause:'pause',speed:'speed',
  start:'new newRaid restart continue',draw:'draw mulligan',end:'end'
}
const byAction=new Map()
for(const [cue,actions] of Object.entries(groups)){
  for(const action of actions.split(' '))byAction.set(action,cue)
}
for(const key of ['audio','listen','landing','strike','skill','play','facility','build','cancel','start','raidSolo']){
  byAction.set(key,null)
}
export function buttonCue(action){
  return byAction.has(action)?byAction.get(action):'click'
}

export function galleryCue(d){
  if(d.pose==='attack'||d.pose==='skill')return null
  if('galleryClose' in d)return 'back'
  if('galleryPause' in d)return 'pause'
  if('galleryAudio' in d||'form' in d||'fish' in d||'skadi' in d)return 'switch'
  if(d.faction||d.pose)return 'tab'
  if(d.step||d.unit)return 'unit'
  if(d.lens)return d.lens==='plus'?'plus':d.lens==='minus'?'minus':'focus'
  return 'click'
}

// One short glissando per gesture. The parameters are start and end
// frequencies (Hz), duration (ms), and optional waveform and gain.
const gestures={
  click:[660,404,58],open:[420,801,112],back:[765,402,108],
  confirm:[554,1108,149],switch:[784,988,73],tab:[495,659,69],
  choice:[690,844,75],map:[313,475,109],pick:[381,763,88,'triangle'],
  unpick:[725,337,92,'triangle'],plus:[880,1320,83],minus:[830,555,82],
  tile:[429,316,55,'triangle'],focus:[529,831,99],unit:[281,514,108,'triangle'],
  start:[249,747,245,'triangle',.16],pause:[524,350,164],speed:[618,1386,119],
  skill:[740,1175,158,'triangle'],draw:[319,825,97,'triangle'],end:[467,227,183],
  notice:[712,688,144],blocked:[234,138,179,'triangle',.17],fold:[638,374,71],
  mark:[917,1216,106],victory:[391,1173,390,'triangle',.16],
  defeat:[349,117,409,'triangle',.16],result:[391,393,295]
}

export function createInterfacePlayer(ac,output){
  let current
  function stop(){
    if(!current)return
    const {source,volume}=current
    current=null
    const now=ac.currentTime
    volume.gain.cancelAndHoldAtTime?.(now)
    volume.gain.setTargetAtTime(0,now,.005)
    source.stop(now+.025)
  }
  function play(cue){
    if(!Object.hasOwn(gestures,cue)||globalThis.document?.hidden)return
    stop()
    const [from,to,ms,shape='sine',gain=.12]=gestures[cue]
    const source=ac.createOscillator(),volume=ac.createGain()
    const now=ac.currentTime,end=now+ms/1000
    source.type=shape
    source.frequency.setValueAtTime(from,now)
    source.frequency.exponentialRampToValueAtTime(to,now+ms*.00075)
    volume.gain.setValueAtTime(0,now)
    volume.gain.linearRampToValueAtTime(gain,now+.005)
    volume.gain.exponentialRampToValueAtTime(.00005,end)
    source.connect(volume)
    volume.connect(output)
    current={source,volume}
    source.onended=()=>{
      if(current?.source===source)current=null
      source.disconnect()
      volume.disconnect()
    }
    source.start(now)
    source.stop(end+.005)
  }
  return {play,stop}
}
