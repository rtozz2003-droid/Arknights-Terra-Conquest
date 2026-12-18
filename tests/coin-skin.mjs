import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {videoId,checkCoin,createSkin} from '../src/coin-skin.js'
import {makeModel,animateModel,releaseModel} from '../src/models.js'
import {SPECS} from '../src/roster.js'

const one='BVdemo000001',two='BVdemo000002'
const ok=(bvid,coinCount)=>({status:'ok',bvid,coinCount,liked:true,favorited:true})
const mock=response=>({getVideoUserActions:async()=>response})
const author=()=>({
  getAuthorVideoRange:async({end})=>({items:[{bvid:one,publishTime:end-1,title:'海嗣',stat:{coin:888}}],hasMore:false}),
  getVideoUserActions:async()=>({items:[ok(one,0)]})
})
test('投币只认当前用户对应稿件的成功回执，点赞、收藏或稿件累计投币均无效',async()=>{
  const result=await checkCoin(author())
  assert.equal(result.status,'locked')
  assert.equal(result.video.bvid,one)
  for(const n of [1,2]){
    const result=await checkCoin(mock({items:[ok(one,n)]}),one)
    assert.deepEqual(result,{status:'unlocked',bvid:one})
  }
  for(const items of [[ok(two,1)],[{...ok(one,2),status:'unavailable'}],[],[{}],
    ...[null,undefined,true,'1',-1,0.3,Infinity,NaN].map(n=>[ok(one,n)])]){
    assert.equal((await checkCoin(mock({items}),one)).status,'unavailable')
  }
})
test('支持往期稿件 BV 和完整视频链接，仅把 BV 交给 Toy 作者互动接口',async()=>{
  for(const input of [one,' https://www.bilibili.com/video/'+one+'/?spm_id_from=test ', 'https://m.bilibili.com/video/'+one])assert.equal(videoId(input),one)
  for(const input of [one+'1','https://example.com/'+one,'','无效','BV'])assert.equal(videoId(input),undefined)
  const sdk={getVideoUserActions:async req=>{
    assert.deepEqual(req,{videos:[{bvid:one}]})
    return {items:[ok(one,1)]}
  }}
  assert.equal((await checkCoin(sdk,one)).status,'unlocked')
  assert.equal((await checkCoin(sdk)).status,'manual')
})
test('取稿件固定结束时间，每次不超过 50 条，衔接去重，首个投币命中即结束',async()=>{
  const videos=Array.from({length:50},(_,i)=>'BV'+String(i).padStart(10,'0'))
  let last,calls=0
  const result=await checkCoin({
    getAuthorVideoRange:async({start,end})=>{
      if(!last){
        last=end
        assert.equal(end-start,365*86400)
        return {items:videos.map((bvid,i)=>({bvid,publishTime:end-60+i})),hasMore:true}
      }
      assert.equal(end,last)
      assert.equal(start,end-11)
      return {items:[{bvid:videos.at(-1),publishTime:start},{bvid:two,publishTime:end-10}],hasMore:true}
    },
    getVideoUserActions:async({videos:batch})=>{
      assert.deepEqual(batch.map(v=>v.bvid),calls++?[two]:videos)
      return {items:batch.map(({bvid})=>ok(bvid,Number(bvid===two)))}
    }
  })
  assert.equal(calls,2)
  assert.equal(result.status,'unlocked')
  assert.equal(result.bvid,two)
})
test('异常分页不循环，没有稿件时不调用互动接口',async()=>{
  let pages=0
  const broken={...author(),getAuthorVideoRange:async({end})=>{pages++;return {items:[{bvid:one,publishTime:end}],hasMore:true}}}
  assert.equal((await checkCoin(broken)).status,'unavailable')
  assert.equal(pages,2)
  assert.equal((await checkCoin({getAuthorVideoRange:async()=>({items:[],hasMore:false}),
    getVideoUserActions:()=>{throw Error()}})).status,'empty')
})
test('未登录、拒绝、限流、离线和不支持均保持锁定并区分原因',async()=>{
  for(const [error,status] of [[{type:'not_logged_in'},'login'],[{type:'user_denied'},'denied'],
    [{type:'http_error',code:307044},'limited'],[{type:'unsupported'},'unsupported'],[Error(),'unavailable']]){
    assert.equal((await checkCoin({getVideoUserActions:async()=>{throw error}},one)).status,status)
  }
  for(const [value,expected] of [['unauthorized','login'],['denied','denied'],['unavailable','unavailable']]){
    assert.equal((await checkCoin(mock({items:[{...ok(one,1),status:value}]}),one)).status,expected)
    assert.equal((await checkCoin(mock({status:value,items:[ok(one,1)]}),one)).status,expected)
  }
  assert.equal((await checkCoin()).status,'unsupported')
  assert.equal((await checkCoin({...author(),isSupport:async()=>false})).status,'unsupported')
})
test('查看视频须由点击触发，回到游戏再查；本地只记选择，重新登录或伪造偏好不能绕过',async()=>{
  let saved,opened
  const local={getItem:()=>saved,setItem:(k,v)=>saved=v,removeItem:()=>saved=null}
  const toy={...author(),navigate:req=>{opened=req}}
  const make=()=>createSkin(()=>toy,local)
  const skin=make()
  skin.equip(true)
  assert.equal(skin.active,false)
  await skin.check()
  assert.equal(opened,undefined)
  const pending=skin.visit()
  assert.deepEqual(opened,{type:'video',id:one})
  await pending
  assert.equal(skin.status,'locked')
  toy.getVideoUserActions=async()=>({items:[ok(one,1)]})
  skin.suspend()
  await skin.resume(true)
  assert.equal(skin.status,'unlocked')
  assert.equal(skin.active,false)
  skin.equip(true)
  assert.equal(saved,one)
  assert.equal(skin.active,true)
  const restore=make()
  assert.equal(restore.active,false)
  await restore.resume()
  assert.equal(restore.active,true)
  toy.getVideoUserActions=async()=>({items:[ok(one,0)]})
  restore.suspend()
  await restore.resume()
  assert.equal(restore.active,false)
  assert.equal(saved,null)
  saved=one
  const tampered=make()
  await tampered.resume()
  tampered.equip(true)
  assert.equal(tampered.active,false)
  restore.equip(false)
  assert.equal(saved,null)
})
test('换账号后可预览，核验成功仍需手动装备，不继承上个账号的选择',async()=>{
  let saved=one,coins=0
  const local={getItem:()=>saved,setItem:(k,v)=>saved=v,removeItem:()=>saved=null}
  const toy={...author(),getVideoUserActions:async()=>({items:[ok(one,coins)]})}
  const skin=createSkin(()=>toy,local)
  await skin.resume()
  assert.equal(skin.status,'locked')
  assert.equal(saved,null)
  coins=1
  await skin.check()
  assert.equal(skin.status,'unlocked')
  assert.equal(skin.active,false)
  assert.equal(saved,null)
  skin.equip(true)
  assert.equal(skin.active,true)
  assert.equal(saved,one)
})
test('重复点击合并，切换账号后过期的投币回执作废',async()=>{
  let complete,calls=0
  const toy={getVideoUserActions:()=>{calls++;return new Promise(resolve=>{complete=resolve})}}
  const skin=createSkin(()=>toy)
  const slow=skin.check(one)
  await skin.check(one)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(calls,1)
  skin.suspend()
  toy.getVideoUserActions=async()=>({items:[ok(one,0)]})
  await skin.check(one)
  complete({items:[ok(one,1)]})
  await slow
  assert.equal(skin.status,'locked')
  skin.equip(true)
  assert.equal(skin.active,false)
})
test('触发限流后返回页面与重复点击均不会马上重发',async()=>{
  let calls=0
  const skin=createSkin(()=>({getVideoUserActions:async()=>{calls++;throw {code:307044}}}))
  await skin.check(one)
  skin.suspend()
  await skin.resume(true)
  await skin.check(one)
  assert.equal(calls,1)
  assert.equal(skin.status,'limited')
  assert.equal(skin.active,false)
})
test('换装只替换伊莎玛拉的几何和动作，五种图鉴动作与受击姿势各自独立，模型可释放',()=>{
  const base=SPECS.seaborn_base,snapshot=JSON.stringify(base)
  const fish=makeModel(base),singer=makeModel(base,0,'skadi'),bishop=makeModel(SPECS.seaborn_12,1,'skadi')
  assert.equal(bishop.userData.skin,null)
  assert.equal(fish.userData.skin,null)
  assert.equal(singer.userData.skin,'skadi')
  assert.notEqual(fish.userData.parts,singer.userData.parts)
  let disposed=0
  singer.traverse(o=>{
    if(!o.isMesh)return
    const attr=o.geometry.attributes
    if(o.name==='wake')assert.ok(o.material.isMeshBasicMaterial&&attr.color.itemSize===4)
    else assert.ok(attr.normal.array.every(Number.isFinite))
    o.geometry.addEventListener('dispose',()=>disposed++)
  })
  const poses=new Set()
  for(const type of ['entrance','idle','move','attack','skill','hurt']){
    animateModel(singer,.4,Number(type==='move'),{type,progress:.48})
    const size=new Box3().setFromObject(singer,true).getSize(new Vector3())
    assert.ok(size.toArray().every(n=>n>.1&&n<3))
    poses.add(size.toArray().join(','))
  }
  assert.equal(poses.size,6)
  assert.equal(JSON.stringify(base),snapshot)
  for(const m of [fish,singer,bishop])releaseModel(m)
  assert.equal(disposed,singer.userData.parts)
})
test('人形悬浮时睁眼，吟唱时合眼，来回拖动动作进度不会残留表情',()=>{
  const model=makeModel(SPECS.seaborn_base,0,'skadi')
  const head=model.getObjectByName('head')
  const face=['eyes','lashes','resting','singing'].map(name=>head.getObjectByName(name))
  const visible=()=>face.filter(part=>part.visible).map(part=>part.name)
  animateModel(model,0)
  const initial=head.rotation.toArray()
  assert.deepEqual(visible(),['eyes','singing'])
  animateModel(model,2.32)
  assert.deepEqual(visible(),['eyes','singing'])
  animateModel(model,0,0,{type:'entrance',progress:0})
  assert.deepEqual(visible(),['eyes','resting'])
  animateModel(model,.73,0,{type:'skill',progress:.5})
  assert.deepEqual(visible(),['lashes','singing'])
  assert.notDeepEqual(head.rotation.toArray(),initial)
  animateModel(model,0)
  assert.deepEqual(head.rotation.toArray(),initial)
  assert.deepEqual(visible(),['eyes','singing'])
  releaseModel(model)
})
