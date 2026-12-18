// Offline packaging only. Keep short-lived verification material out of the
// main build, source template and version control. Never accept a bare token.
import {readFile,writeFile} from 'node:fs/promises'
import {createInterface} from 'node:readline/promises'
import {pathToFileURL} from 'node:url'
import {strFromU8,strToU8,unzipSync,zipSync} from 'fflate'

const output=new URL('../terra-verify.zip',import.meta.url)

export function claimPackage(original,line){
  const match=/^<meta\s+name\s*=\s*(['"])xmeta-verify\1\s+content\s*=\s*(['"])([A-Za-z0-9_.:+/=-]{1,512})\2\s*\/?>$/i.exec(line.trim())
  if(!match)throw Error('请粘贴认领页给出的整行 xmeta-verify 标签。请勿输入账号、令牌或授权码。')
  const files=unzipSync(original)
  if(!files['index.html'])throw Error('前端包根目录缺少 index.html。')
  const html=strFromU8(files['index.html'])
  if(!/<head\b[^>]*>[^]*?<\/head>/i.test(html))throw Error('入口页缺少 head。')
  if(/<meta\b[^>]*\bxmeta-verify\b/i.test(html))throw Error('原包已有认领标签，请使用未加标签的原包。')
  const tag='<meta name="xmeta-verify" content="'+match[3]+'">'
  const updated=html.replace(/<\/head>/i,tag+'\n</head>')
  const result=zipSync({...files,'index.html':strToU8(updated)},{level:9})
  const check=unzipSync(result)
  if(result.length>=50000000||check['index.html'].length>1000000||
     strFromU8(check['index.html'])!==updated||
     Object.keys(files).some(k=>k!=='index.html'&&!Buffer.from(files[k]).equals(check[k]))){
    throw Error('认领包完整性或大小检查失败。')
  }
  return result
}

async function run(){
  const input=process.argv[2]||'terra-solo.zip'
  if(pathToFileURL(input).href===output.href)throw Error('请选择另外的输入文件。')
  const zip=await readFile(input)
  const io=createInterface({input:process.stdin,output:process.stdout})
  let line
  try{
    line=await io.question('粘贴 XMETA 认领页给出的 <meta name="xmeta-verify" ...> 整行后按回车\n')
  }finally{io.close()}
  await writeFile(output,claimPackage(zip,line))
  console.log('已生成 terra-verify.zip。原包未改变，未上传。')
  console.log('请在验证码有效期内更新同一个 Toy，发布生效后回 XMETA 验证。')
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  run().catch(error=>{console.error(error.message);process.exitCode=1})
}
