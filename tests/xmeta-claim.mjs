import test from 'node:test'
import assert from 'node:assert/strict'
import {strFromU8,strToU8,unzipSync,zipSync} from 'fflate'
import {claimPackage} from '../tools/xmeta-claim.mjs'

const html='<!doctype html><html><head><meta charset="utf-8"></head><body>泰拉争霸</body></html>'
const tag='<meta name="xmeta-verify" content="verify_0123456-abc">'
const source=zipSync({'index.html':strToU8(html),'drift-01234.js':strToU8('void 0')})

test('XMETA 认领包只在根目录入口 head 内插入一行，普通包和资源不变',()=>{
  const first=unzipSync(source)
  const result=unzipSync(claimPackage(source,'  '+tag+'  '))
  assert.equal(strFromU8(result['index.html']),html.replace('</head>',tag+'\n</head>'))
  assert.deepEqual(Object.keys(first),Object.keys(result))
  assert.deepEqual(first['drift-01234.js'],result['drift-01234.js'])
  assert.equal(strFromU8(unzipSync(source)['index.html']),html)
})

test('XMETA 工具拒绝其他脚本、任意令牌、重复验证或错误入口',()=>{
  for(const line of ['abc.def.ghi','xmeta_client_id',tag+'<script></script>',tag.replace('content','onload'),tag.replace('abc','abc" onload="x')]){
    assert.throws(()=>claimPackage(source,line),/整行/)
  }
  assert.throws(()=>claimPackage(claimPackage(source,tag),tag),/已有/)
  assert.throws(()=>claimPackage(zipSync({}),tag),/根目录/)
  assert.throws(()=>claimPackage(zipSync({'index.html':strToU8('<p>no head</p>')}),tag),/head/)
})
