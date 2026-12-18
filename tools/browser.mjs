import {existsSync} from 'node:fs'
import {join} from 'node:path'

// Only browser smoke tests require a local Chrome or Chromium.
const candidates=[
  process.env.CHROME,
  ...[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
    .filter(Boolean).map(base=>join(base,'Google','Chrome','Application','chrome.exe')),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'
]
export function browserPath(){
  const path=candidates.find(file=>file&&existsSync(file))
  if(!path)throw Error('请设置 CHROME 环境变量，指向 Chrome 或 Chromium 可执行文件。')
  return path
}
