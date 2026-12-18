// A self-contained Node entry point built from the same rules as the TOY client.
// No frontend assets, credentials, node_modules or install step on the host.
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {zipSync,unzipSync} from 'fflate'

const {outputFiles}=await build({
  entryPoints:['server.mjs'],bundle:true,platform:'node',format:'esm',
  target:'node22',charset:'utf8',write:false,legalComments:'inline'
})
const files={
  'server.mjs':outputFiles[0].contents,
  'LICENSE':await readFile('LICENSE'),
  'Dockerfile':await readFile('deploy/Dockerfile'),
  'README.md':await readFile('docs/联机服务部署.md')
}
const zip=zipSync(files,{level:9})
const check=unzipSync(zip)
for(const [name,data] of Object.entries(files)){
  if(!Buffer.from(check[name]).equals(data))throw Error('ZIP 校验失败 '+name)
}
await writeFile('terra-server.zip',zip)
console.log('联机服务 ZIP',zip.length,'bytes',Object.keys(files))
