import {ishar,videoId} from './coin-skin.js'
import {icon} from './art.js'

const messages={
  invalid:'请填写有效的 BV 号或 B 站视频链接。',
  idle:'等待核验',checking:'正在核验投币记录…',
  locked:'近一年投稿未查到投币，往期可用 BV 号核验。',
  empty:'近一年没有公开投稿，可用往期视频的 BV 号核验。',
  login:'请登录 B 站后重新核验。',denied:'无法读取互动记录，请检查授权后重试。',
  unavailable:'暂时无法核验，请稍后重试。',limited:'请求频繁，请稍后再试。',
  unsupported:'请在支持投币核验的 B 站 App 或网页中打开此 Toy。',
  manual:'请填写已投币的 UP 主视频 BV 号。',navigation:'视频打开失败，请稍后重试。'
}

export function mountSkinPanel(host,initial,preview){
  let selected=initial
  host.innerHTML=`<div class="skin-heading"><b>外观预览</b><button type="button" data-equip></button></div>
    <div class="skin-options">
      <button type="button" data-fish>默认鱼形</button>
      <button type="button" data-skadi>浊心斯卡蒂</button>
    </div>
    <div class="skin-check">
      <p>给本作 UP 主任一视频投过 <b>1 枚硬币</b> 即可装备。</p>
      <button data-visit hidden>${icon('go')}<span></span></button>
      <p class="skin-status" role="status"></p>
      <div class="skin-actions">
        <button data-recheck>${icon('flip')}重新核验</button>
        <button data-other>输入 BV 号</button>
      </div>
      <form hidden>
        <input aria-label="已投币的视频 BV 号或链接" placeholder="BV 号或视频链接" maxlength="512" autocomplete="off" spellcheck="false">
        <button type="submit">核验</button>
      </form>
    </div>`
  const $=q=>host.querySelector(q)
  const fish=$('[data-fish]'),skadi=$('[data-skadi]'),visit=$('[data-visit]')
  const status=$('.skin-status'),form=$('form'),input=$('input'),equip=$('[data-equip]')
  function render(){
    const {active,video,direct}=ishar,code=ishar.status
    const unlocked=code==='unlocked',busy=code==='checking'
    const human=selected==='skadi',locked=human&&!unlocked,equipped=human===active
    fish.setAttribute('aria-pressed',!human)
    skadi.setAttribute('aria-pressed',human)
    fish.setAttribute('aria-current',!active)
    skadi.setAttribute('aria-current',active)
    equip.disabled=equipped||locked
    equip.textContent=equipped?'已装备':locked?(busy?'核验中…':'投币后装备'):'装备'
    $('.skin-check').hidden=!locked
    if(!locked)return
    status.textContent=direct&&code==='locked'?'该视频尚未查到投币，投币后请重新核验。':messages[code]
    visit.hidden=!ishar.canVisit
    visit.disabled=busy
    $('span').textContent='去看视频 · '+(video?.title||'')
    visit.title=video?.title||''
    $('[data-recheck]').disabled=busy
    $('[data-other]').disabled=busy||code==='unsupported'
    $('form button').disabled=busy
  }
  function verifyIfNeeded(){
    if(selected==='skadi'&&(ishar.status==='idle'||ishar.status==='locked'&&!ishar.video))ishar.check()
  }
  function select(skin){
    if(selected===skin)return
    selected=skin
    preview(selected)
    render()
    verifyIfNeeded()
  }
  fish.onclick=()=>select(null)
  skadi.onclick=()=>select('skadi')
  equip.onclick=()=>ishar.equip(selected==='skadi')
  visit.onclick=()=>ishar.visit()
  $('[data-recheck]').onclick=()=>ishar.check()
  $('[data-other]').onclick=()=>{
    form.hidden=!form.hidden
    if(!form.hidden)input.focus()
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const bv=videoId(input.value)
    if(bv)ishar.check(bv)
    else status.textContent=messages.invalid
  }
  const stop=ishar.subscribe(render)
  render()
  verifyIfNeeded()
  return stop
}
