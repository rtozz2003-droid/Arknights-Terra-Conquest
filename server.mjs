// Authoritative room service for the static TOY client. Every accepted move
// is checked against the server's current rules and sequence number.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {handleRoom,removeExpired} from './src/rooms.js'

const MAX_REQUEST=16384
const newKey=n=>randomBytes(n).toString('base64url')
const newSeed=()=>randomBytes(4).readUInt32LE()

function respond(res,data,status=200) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
}

function originAllowed(req,res,accepted) {
  const origin=req.headers.origin
  if(!origin) return true
  let same=false
  try {
    const url=new URL(origin)
    same=['http:','https:'].includes(url.protocol) && url.host===req.headers.host
  } catch {}
  if(!same && !accepted.has(origin)) return false
  res.setHeader('Vary','Origin')
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Content-Type')
  return true
}

const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'}
async function serveStatic(req,res,pathname,dir) {
  const name=pathname==='/'?'index.html':pathname.slice(1)
  if(!['GET','HEAD'].includes(req.method) ||
    !/^(?:index\.html|drift-[a-f0-9]+\.(?:css|js))$/.test(name)) {
    return respond(res,{error:'资源不存在'},404)
  }
  try {
    const data=await readFile(new URL(name,dir))
    res.writeHead(200,{'Content-Type':mime[extname(name)]+'; charset=utf-8',
      'Content-Length':data.length,'Cache-Control':name==='index.html'?'no-cache':'public, max-age=31536000, immutable'})
    res.end(req.method==='HEAD'?undefined:data)
  } catch { respond(res,{error:'前端尚未构建，请在项目目录执行 npm run build'},404) }
}

export function makeServer({now=()=>Math.floor(performance.now()),dir=new URL('./dist/',import.meta.url),
  origin=process.env.ALLOWED_ORIGIN||''}={}) {
  const rooms=new Map()
  const accepted=new Set(origin.split(',').map(x=>x.trim()).filter(Boolean))
  const server=createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    try {
      const path=req.url.split('?')[0]
      if(path==='/healthz'&&(req.method==='GET'||req.method==='HEAD'))return respond(res,{ok:true})
      if(path!=='/drift-api') return await serveStatic(req,res,path,dir)
      if(!originAllowed(req,res,accepted)) return respond(res,{error:'此来源未获准连接'},403)
      if(req.method==='OPTIONS') {
        res.writeHead(204,{'Access-Control-Max-Age':'600'})
        return res.end()
      }
      if(req.method!=='POST') return respond(res,{error:'请使用 POST'},405)
      const parts=[]
      let size=0
      for await (const b of req) {
        size+=b.length
        if(size>MAX_REQUEST) return respond(res,{error:'请求内容过长'},413)
        parts.push(b)
      }
      let input
      try {input=JSON.parse(Buffer.concat(parts).toString('utf8'))}
      catch {return respond(res,{error:'请求内容必须是 JSON'},400)}
      respond(res,handleRoom(rooms,input,now(),newKey,newSeed))
    } catch (error) {
      console.error('联机请求处理失败',error)
      if(!res.headersSent) respond(res,{error:'无法完成本次操作'},500)
      else res.end()
    }
  })
  const timer=setInterval(()=>{
    try{removeExpired(rooms,now())}
    catch(error){console.error('联机房间计时失败',error)}
  },100)
  timer.unref()
  server.once('close',()=>clearInterval(timer))
  return server
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const host=process.env.HOST||'localhost'
  const port=Number(process.env.PORT||4173)
  const server=makeServer()
  server.listen(port,host,()=>console.log('联机服务已启动 http://'+host+':'+server.address().port))
}
