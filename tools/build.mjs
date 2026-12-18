import {build} from 'esbuild'
import {resolve} from 'node:path'
import {readFile,writeFile,mkdir,readdir,unlink} from 'node:fs/promises'
import {zipSync,unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
import {creditLines,usageNotice} from '../src/credits.js'
import {toySDK} from '../src/toy-sdk.js'

const solo=process.argv.includes('--solo')
const xmeta=process.argv.includes('--xmeta')
if(solo&&xmeta)throw Error('Choose a single build target')
const fixture=xmeta&&process.argv.includes('--fixture')
const destination=fixture?'.test-build/xmeta':xmeta?'dist-xmeta':solo?'dist-solo':'dist'
const archive=xmeta?'terra-xmeta.zip':solo?'terra-solo.zip':'terra-web.zip'
const clientId=fixture?'xmeta_test_only':xmeta?(process.env.XMETA_CLIENT_ID||'').trim():''
const toySlug=fixture?'exampleToy':xmeta?(process.env.TOY_SLUG||'').trim():''
if(xmeta){
  if(!clientId&&!toySlug)console.warn('未配置 XMETA_CLIENT_ID、TOY_SLUG，联机入口将显示配置说明。')
  else if(!/^xmeta_[\w-]+$/.test(clientId)||!/^[\w-]+$/.test(toySlug))
    throw Error('请同时提供本作品公开的 XMETA_CLIENT_ID 和 TOY_SLUG，后者只填路径标识。')
}
const files={}
const compiled=await build({
  entryPoints:['src/main.js',solo?'src/game.css':'src/online.css'],
  plugins:xmeta?[{name:'xmeta-transport',setup(api){
    api.onResolve({filter:/^\.\/client\.js$/},()=>({path:resolve('src/xmeta-client.js')}))
  }}]:[],
  define:{
    'import.meta.xmetaBuild':JSON.stringify(xmeta),
    'import.meta.xmetaClientId':JSON.stringify(clientId),
    'import.meta.toySlug':JSON.stringify(toySlug),
    'import.meta.soloBuild':JSON.stringify(solo),
    DUEL_URL:JSON.stringify(solo||xmeta?'':(process.env.DUEL_URL||'').replace(/\/$/,''))
  },
  bundle:true,minify:true,format:'iife',legalComments:'none',target:['es2020'],
  charset:'utf8',write:false,outdir:destination,metafile:solo
})
if(solo){
  for(const output of Object.values(compiled.metafile.outputs)){
    for(const [file,info] of Object.entries(output.inputs)){
      if(/(^|\/)src\/(client(?:-sync)?\.js|rooms\.js|xmeta[^/]*\.js|online\.css)$/.test(file)&&info.bytesInOutput){
        throw Error('单机包误引入联机模块 '+file+' ('+info.bytesInOutput+' bytes)')
      }
    }
  }
}
const read=path=>readFile(path,'utf8')
let doc=await read('src/template.html')
for(const out of compiled.outputFiles){
  if(/data:audio\/|decodeAudioData|createMediaElementSource|<audio\b/i.test(out.text)){
    throw Error('前端构建包含录音或媒体播放代码 '+out.path)
  }
  const ext=out.path.split('.').pop(),name='drift-'+createHash('sha256').update(out.contents).digest('hex').slice(0,10)+'.'+ext
  doc=doc.replace('drift.'+ext,name)
  files[name]=out.contents
}
const licenses=await Promise.all(['three','fflate'].map(async name=>name+'\n'+await read('node_modules/'+name+'/LICENSE')))
licenses.unshift(await read('LICENSE'))
licenses.push(...creditLines,usageNotice)
files['index.html']=Buffer.from(doc.replace('</head>','<!--\n'+licenses.join('\n')+'\n-->\n</head>'))
if(files['index.html'].length>1000000||/ (src|href)="\//.test(doc))throw Error('Invalid Toy entry')
if(solo){
  const forbidden=/\/drift-api|toy-sdk\.js|\bxmeta\b|drift-(?:practice|current-room)|getCloudStorage|setCloudStorage|\bfetch\s*\(|XMLHttpRequest|sendBeacon|\bWebSocket\b|new Worker\b|heartbeat|turnClock|\bonline:|联机|联网对战|建房|房主|断线|退出并认输|raidHost|raidJoin/g
  for(const [file,data] of Object.entries(files))if(/\.(js|css|html)$/.test(file)){
    // Only the optional skin check can load the platform SDK in solo play.
    const hits=Buffer.from(data).toString('utf8').replace(toySDK,'').match(forbidden)
    if(hits)throw Error('单机包存在联机依赖 '+file+' '+[...new Set(hits)].join(', '))
  }
}
if(xmeta){
  const js=compiled.outputFiles.find(f=>f.path.endsWith('.js')).text
  if(/\/drift-api|drift-(?:practice|current-room)|[gs]etCloudStorage|new Worker\b/.test(js)
    ||(clientId&&(!js.includes(clientId)||!js.includes(toySlug))))throw Error('XMETA build contains incorrect client')
}
await mkdir(destination,{recursive:true})
for(const [name,data] of Object.entries(files))await writeFile(destination+'/'+name,data)
// Only retire this builder's own obsolete, content-addressed assets.
for(const name of await readdir(destination))if(/^drift-[0-9a-f]{10}\.(js|css|ogg)$/.test(name)&&!files[name]){
  const digest=createHash('sha256').update(await readFile(destination+'/'+name)).digest('hex').slice(0,10)
  if(name.startsWith('drift-'+digest+'.'))await unlink(destination+'/'+name)
}
const zip=zipSync(files,{level:9})
const checked=unzipSync(zip)
if(zip.length>=50000000||!Object.keys(files).every(k=>Buffer.from(checked[k]).equals(files[k])))throw Error('ZIP failed check')
if(!fixture)await writeFile(archive,zip)
console.log(fixture?destination:archive,zip.length,'bytes',Object.keys(files))
